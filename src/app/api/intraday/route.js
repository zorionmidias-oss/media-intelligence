'use strict';
const supabase = require('../../../lib/supabase');

// en-CA locale gives ISO "YYYY-MM-DD" directly — no re-parsing ambiguity
function spDateHoje() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

function spHoraAtual() {
  const s = new Date().toLocaleTimeString('en-US', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false });
  return parseInt(s.split(':')[0], 10) % 24;
}

function dateMinusDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

// Soma as linhas da mesma hora (uma por domínio). eCPM: média ponderada por impressões.
function porHora(rows, campos) {
  const m = {};
  for (const r of rows || []) {
    const h = m[r.hora];
    if (!h) { m[r.hora] = { ...r }; continue; }
    const imp = Number(h.impressoes || 0) + Number(r.impressoes || 0);
    if (imp > 0) h.ecpm = (Number(h.ecpm || 0) * Number(h.impressoes || 0) + Number(r.ecpm || 0) * Number(r.impressoes || 0)) / imp;
    for (const c of campos) h[c] = Number(h[c] || 0) + Number(r[c] || 0);
  }
  return m;
}

async function handler(req, res) {
  try {
    const dataHoje  = spDateHoje();
    const horaAtual = spHoraAtual();
    const dataOntem = dateMinusDays(dataHoje, 1);

    const domain = req.query.domain;
    const useDomain = domain && domain !== 'all';

    // dids = domínios a somar; null = agregado global (só para quem vê tudo).
    let dids = null;
    if (useDomain) {
      let dq = supabase.from('dominios').select('id');
      if (/^\d+$/.test(String(domain))) dq = dq.eq('id', Number(domain));
      else dq = dq.eq('nome', domain);
      const { data: dom } = await dq.maybeSingle();
      dids = dom?.id ? [dom.id] : [];
    }
    // Usuário limitado por domínio: "todos" = soma dos domínios dele
    if (Array.isArray(req.allowedDominios)) {
      dids = dids ? dids.filter(d => req.allowedDominios.includes(d)) : req.allowedDominios;
    }

    if (dids) {
      if (!dids.length) {
        return res.json({
          hoje: [], ontem: [], hora_atual: horaAtual,
          data_hoje: dataHoje, data_ontem: dataOntem, sem_dados: true,
        });
      }

      // GAM: receita/ecpm/impressoes por domínio (report_hora)
      const buildGamQ = (data) =>
        supabase.from('report_hora')
          .select('hora,receita,ecpm,impressoes')
          .eq('data', data)
          .in('dominio_id', dids)
          .order('hora', { ascending: true });

      // Meta: investimento + actions por hora por domínio (dados_hora do fetchAndSaveHourly)
      const buildMetaQ = (data) =>
        supabase.from('dados_hora')
          .select('hora,investimento_brl,resultado,conversas,sessoes')
          .eq('data', data)
          .in('dominio_id', dids)
          .order('hora', { ascending: true });

      const [hojeGamRes, ontemGamRes, hojeMetaRes, ontemMetaRes] = await Promise.all([
        buildGamQ(dataHoje), buildGamQ(dataOntem),
        buildMetaQ(dataHoje), buildMetaQ(dataOntem),
      ]);

      const mapDom = (gamRows, metaRows) => {
        const gamByHora = porHora(gamRows, ['receita', 'impressoes']);
        const metaByHora = porHora(metaRows, ['investimento_brl', 'resultado', 'conversas', 'sessoes']);
        // União das horas: GAM (receita) ∪ Meta (investimento). Sem isso, horas
        // com gasto Meta mas sem receita GAM não apareceriam.
        const horas = [...new Set([
          ...Object.keys(gamByHora).map(Number),
          ...Object.keys(metaByHora).map(Number),
        ])].sort((a, b) => a - b);
        return horas.map(hora => {
          const g = gamByHora[hora];
          const meta = metaByHora[hora];
          const rec = +(((g?.receita || 0) * 0.9)).toFixed(4);
          const inv = +((meta?.investimento_brl) || 0).toFixed(4);
          const imp = g?.impressoes || 0;
          const resultado = meta?.resultado || 0;
          const conversas = meta?.conversas || 0;
          const sessoes   = meta?.sessoes   || 0;
          const roi = inv >= 1 ? +((rec - inv) / inv * 100).toFixed(4) : null;
          return {
            hora,
            receita:         rec,
            ecpm:            +(g?.ecpm || 0),
            investimento:    inv,
            roi,
            impressoes:      imp,
            resultado,
            conversas,
            sessoes,
            custo_resultado: resultado > 0 ? +(inv / resultado).toFixed(4) : null,
            par:             sessoes > 0 ? +(imp / sessoes).toFixed(2) : null,
          };
        });
      };

      const rawHoje = mapDom(hojeGamRes.data, hojeMetaRes.data);
      const hoje    = rawHoje.filter(r => r.hora <= horaAtual);
      const ontem   = mapDom(ontemGamRes.data, ontemMetaRes.data);

      return res.json({
        hoje, ontem, hora_atual: horaAtual,
        data_hoje: dataHoje, data_ontem: dataOntem,
        sem_dados: hoje.length === 0 && ontem.length === 0,
      });
    }

    // Global: receita/GAM vêm do agregado global (dominio_id = 0). O GASTO, porém,
    // usa SÓ o rastreado — a soma das linhas por domínio (dominio_id != 0) — e NÃO
    // o total global. O total global inclui campanhas sem página monitorada ("gasto
    // não rastreado"), que entram sem receita e afundam o ROI (ex.: 22/09 tinha
    // R$903 não rastreados que jogavam o ROI do dia de +11% para -37%). Assim o ROI
    // do gráfico fica na mesma base do Overview. O gasto rastreado por hora bate
    // com ads_consolidados no centavo (é a mesma origem do sync).
    const did = 0;

    const buildQuery = (data) =>
      supabase.from('dados_hora')
        .select('hora,receita_bruta,receita_liquida,ecpm,investimento_brl,roi,impressoes,resultado,conversas,sessoes')
        .eq('data', data)
        .eq('dominio_id', did)
        .order('hora', { ascending: true });

    // Gasto rastreado por hora = soma das linhas por domínio (exclui o não rastreado).
    const buildTrackedSpendQuery = (data) =>
      supabase.from('dados_hora')
        .select('hora,investimento_brl')
        .eq('data', data)
        .neq('dominio_id', 0);

    const [hojeRes, ontemRes, hojeTrkRes, ontemTrkRes] = await Promise.all([
      buildQuery(dataHoje),
      buildQuery(dataOntem),
      buildTrackedSpendQuery(dataHoje),
      buildTrackedSpendQuery(dataOntem),
    ]);

    const trackedSpendByHora = (rows) => {
      const m = {};
      for (const r of rows || []) m[r.hora] = (m[r.hora] || 0) + (Number(r.investimento_brl) || 0);
      return m;
    };
    const trkHoje  = trackedSpendByHora(hojeTrkRes.data);
    const trkOntem = trackedSpendByHora(ontemTrkRes.data);

    const mapRows = (rows, trkSpend) => (rows || []).map(r => {
      // inv = gasto RASTREADO da hora (não o total global, que traz gasto sem página).
      // ROI recalculado aqui a partir dele — não usa mais o roi gravado (que era sobre
      // o gasto total). receita segue sendo a receita GAM total do agregado global.
      const inv = +((trkSpend[r.hora] || 0).toFixed(4));
      const receita = +(r.receita_liquida ?? (r.receita_bruta * 0.9) ?? 0);
      const roi = inv >= 1 ? +(((receita - inv) / inv) * 100).toFixed(4) : null;
      const imp = r.impressoes || 0;
      const resultado = r.resultado || 0;
      const conversas = r.conversas || 0;
      const sessoes   = r.sessoes   || 0;
      return {
        hora:            r.hora,
        receita,
        ecpm:            +(r.ecpm || 0),
        investimento:    inv,
        roi,
        impressoes:      imp,
        resultado,
        conversas,
        sessoes,
        custo_resultado: resultado > 0 ? +(inv / resultado).toFixed(4) : null,
        par:             sessoes > 0 ? +(imp / sessoes).toFixed(2) : null,
      };
    });

    // Retorna apenas horas que existem no banco até horaAtual — sem zero-fill
    const rawHoje = mapRows(hojeRes.data, trkHoje);
    const hoje = rawHoje.filter(r => r.hora <= horaAtual);

    const ontem = mapRows(ontemRes.data, trkOntem);
    const semDados = hoje.length === 0 && ontem.length === 0;

    res.json({
      hoje,
      ontem,
      hora_atual: horaAtual,
      data_hoje:  dataHoje,
      data_ontem: dataOntem,
      sem_dados:  semDados,
    });

  } catch (err) {
    console.error('[intraday]', err.message);
    res.status(500).json({ erro: err.message, hoje: [], ontem: [], sem_dados: true });
  }
}

module.exports = handler;
