'use strict';
const supabase = require('../../../lib/supabase');
const { idsPermitidos } = require('../../../lib/escopo');
const { fetchAll } = require('../../../lib/fetchAll');
const { hojeBR, diasAtrasBR } = require('../../../lib/datas');
const { extractEstrutura } = require('../../../lib/parser');
const { carregarEstruturas } = require('../../../lib/estruturas');
const METRICAS = require('../../../lib/metricas');
const { montarRanking } = require('../../../lib/ranking');
const PERMS = require('../../../lib/permissions');

// Resultado do período por estrutura. `restrito` = ids de domínio permitidos (null = todos).
async function calcular({ since, until, domain }, restrito) {
    const est = await carregarEstruturas();
    if (est.erro) throw new Error(est.erro.message);

    let domainId = null;
    if (domain && domain !== 'all') {
      const { data: d } = await supabase.from('dominios').select('id').eq('nome', domain).maybeSingle();
      domainId = d?.id || -1;
    }
    const { data: rows, error } = await fetchAll(() => {
      let q = supabase.from('ads_consolidados')
        .select('data,campaign_id,dominio_id,ad_utm,pais_sigla,campanha_meta,valor_gasto,faturamento_real')
        .gte('data', since || diasAtrasBR(30)).lte('data', until || hojeBR())
        .order('data', { ascending: true }).order('id', { ascending: true });
      if (domainId) q = q.eq('dominio_id', domainId);
      if (restrito) q = q.in('dominio_id', restrito);
      return q;
    });
    if (error) throw new Error(error.message);

    // 1º soma por campanha (mesma chave da aba Campanhas; vale o nome mais recente)…
    const campanhas = {};
    for (const r of rows) {
      const k = r.campaign_id ? `c:${r.campaign_id}` : `${r.dominio_id}|${r.ad_utm}|${r.pais_sigla || ''}`;
      const c = campanhas[k] || (campanhas[k] = { nome: null, gasto: 0, receita: 0 });
      if (r.campanha_meta) c.nome = r.campanha_meta;
      c.gasto += Number(r.valor_gasto || 0);
      c.receita += Number(r.faturamento_real || 0);
    }
    // …depois por estrutura (faturamento_real já é líquido — não reaplicar ×0.9)
    const grupos = {};
    for (const c of Object.values(campanhas)) {
      if (!(c.gasto > 0 || c.receita > 0)) continue;
      const sigla = extractEstrutura(c.nome) || '';
      const g = grupos[sigla] || (grupos[sigla] = { campanhas: 0, gasto: 0, receita: 0 });
      g.campanhas++; g.gasto += c.gasto; g.receita += c.receita;
    }
    // Quem está ativo no cadastro aparece mesmo sem campanha no período
    // (menos para quem é limitado por domínio: só vê quem roda nos sites dele)
    const cadastro = restrito ? est.lista.filter(e => grupos[e.sigla]) : est.lista;
    for (const e of cadastro) {
      if (e.ativo && !grupos[e.sigla]) grupos[e.sigla] = { campanhas: 0, gasto: 0, receita: 0 };
    }
    const resultado = Object.entries(grupos).map(([sigla, g]) => {
      const m = METRICAS.derivar({ investimento: g.gasto, faturamento: g.receita });
      return {
        sigla: sigla || null,
        nome: est.nomes[sigla] || null,
        cadastrada: !!est.nomes[sigla],
        campanhas: g.campanhas,
        gasto: +g.gasto.toFixed(2),
        receita: +g.receita.toFixed(2),
        lucro: m.lucro,
        roi: g.gasto > 0 ? +(((g.receita - g.gasto) / g.gasto) * 100).toFixed(2) : null,
      };
    }).sort((a, b) => b.lucro - a.lucro);

    return { cadastro, resultado };
}

// GET /api/estruturas?since&until&domain → { cadastro, resultado, usuarios? }
async function listar(req, res) {
  try {
    const out = await calcular(req.query, idsPermitidos(req));
    if (PERMS.isAdmin(req.fullUser)) { // para ligar pessoa ↔ login no cadastro
      const { data } = await supabase.from('usuarios').select('id,nome,email').eq('ativo', true).order('id');
      out.usuarios = data || [];
    }
    res.json(out);
  } catch (e) {
    console.error('[estruturas]', e.message);
    res.status(500).json({ error: e.message });
  }
}

// GET /api/ranking?since&until&domain → { ranking, ligado }. A disputa é da equipe
// toda, então o limite por domínio não recorta a lista: só esconde os valores alheios.
async function ranking(req, res) {
  try {
    const restrito = !!idsPermitidos(req);
    const { since, until, domain } = req.query;
    const { cadastro, resultado } = await calcular({ since, until, domain: restrito ? null : domain }, null);
    const eu = cadastro.find(e => e.usuario_id != null && Number(e.usuario_id) === Number(req.userId));
    res.json({ ranking: montarRanking(resultado, { siglaDoLogin: eu?.sigla, ocultarValores: restrito }), ligado: !!eu });
  } catch (e) {
    console.error('[ranking]', e.message);
    res.status(500).json({ error: e.message });
  }
}

// Valida nome/sigla. Retorna { erro } ou { nome, sigla }.
async function validar(body) {
  const nome = String(body?.nome || '').trim();
  const sigla = String(body?.sigla || '').trim().toUpperCase();
  if (!nome) return { erro: 'Informe o nome.' };
  if (!/^[A-Z0-9]{1,6}$/.test(sigla)) return { erro: 'A sigla deve ter de 1 a 6 letras ou números, sem espaço.' };
  const { prefixos } = await carregarEstruturas({ force: true });
  if (prefixos.includes(sigla)) return { erro: `"${sigla}" já é usado como nome de site nas campanhas. Escolha outra sigla.` };
  return { nome, sigla };
}

async function salvar(req, res) {
  try {
    const v = await validar(req.body);
    if (v.erro) return res.status(400).json({ error: v.erro });
    const linha = { nome: v.nome, sigla: v.sigla };
    if (typeof req.body.ativo === 'boolean') linha.ativo = req.body.ativo;
    if (req.body.usuario_id !== undefined && PERMS.isAdmin(req.fullUser)) {
      linha.usuario_id = Number(req.body.usuario_id) || null;
    }
    const q = req.params.id
      ? supabase.from('estruturas').update(linha).eq('id', Number(req.params.id))
      : supabase.from('estruturas').insert(linha);
    const { data, error } = await q.select().maybeSingle();
    if (error?.code === '23505' && /usuario_id/.test(error.message)) return res.status(409).json({ error: 'Esse login já está ligado a outra pessoa.' });
    if (error?.code === '23505') return res.status(409).json({ error: `A sigla "${v.sigla}" já está cadastrada.` });
    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Estrutura não encontrada.' });
    // A sigla pode ter caído em "domínios pendentes" antes do cadastro — não é site
    await supabase.from('dominios_pendentes').update({ resolvido: true }).eq('prefixo_detectado', v.sigla);
    await carregarEstruturas({ force: true });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

module.exports = { listar, salvar, ranking };
