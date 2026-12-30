'use strict';
const { hojeBR, diasAtrasBR } = require('../../../lib/datas');
const supabase = require('../../../lib/supabase');
const { idsPermitidos, limitar } = require('../../../lib/escopo');
const { computeOrcamentoContas } = require('../../../lib/orcamento');

async function handler(req, res) {
  try {
    const hoje = hojeBR();
    const since = req.query.since || hoje;
    const until  = req.query.until  || hoje;
    const domain = req.query.domain;

    const dias = Math.round((new Date(until) - new Date(since)) / 86400000) + 1;

    // Filtro por domínio (nome) → resolve id (filtra usado) e prefixo (filtra orçamento Meta)
    let domainId = null;
    let prefixoFiltro = null;
    if (domain && domain !== 'all') {
      const { data: d } = await supabase
        .from('dominios')
        .select('id,prefixo_campanha')
        .eq('nome', domain)
        .maybeSingle();
      domainId = d?.id || null;
      prefixoFiltro = d?.prefixo_campanha || null;
    }

    // Usuário limitado por domínio: só os sites dele (e só o escolhido, se escolheu um)
    const restrito = idsPermitidos(req);
    if (restrito) {
      const { data: meus } = await supabase.from('dominios').select('id,prefixo_campanha').in('id', restrito);
      prefixoFiltro = (meus || [])
        .filter(d => d.prefixo_campanha && (!domainId || d.id === domainId))
        .map(d => d.prefixo_campanha);
    }

    // Orçamento de HOJE ao vivo (Meta) + conjuntos ativos sem gastar (travados)
    const { orcamentoHoje, porConta, stalled } = await computeOrcamentoContas({ prefixoFiltro });

    // Contas que a Meta não respondeu e que gastaram nos últimos 3 dias: o total está
    // incompleto e a tela avisa (conta parada sem acesso não interessa).
    let contasSemLeitura = [];
    const falhas = porConta.filter(c => c.sem_leitura);
    if (falhas.length) {
      let q = supabase.from('ads_consolidados').select('account_id')
        .in('account_id', falhas.map(c => c.ad_account_id)).gte('data', diasAtrasBR(3)).gt('valor_gasto', 0);
      if (domainId) q = q.eq('dominio_id', domainId);
      const { data: gastaram } = await limitar(q, req);
      const ids = new Set((gastaram || []).map(r => String(r.account_id)));
      contasSemLeitura = falhas.filter(c => ids.has(String(c.ad_account_id))).map(c => c.nome);
    }

    // USADO: soma de valor_gasto hoje e no período (já em BRL c/ imposto)
    let qHoje = supabase.from('ads_consolidados').select('valor_gasto').eq('data', hoje);
    let qPeriodo = supabase.from('ads_consolidados').select('valor_gasto').gte('data', since).lte('data', until);
    if (domainId) {
      qHoje = qHoje.eq('dominio_id', domainId);
      qPeriodo = qPeriodo.eq('dominio_id', domainId);
    }
    const { data: rowsHoje } = await limitar(qHoje, req);
    const { data: rowsPeriodo } = await limitar(qPeriodo, req);

    const usadoHoje    = (rowsHoje   || []).reduce((s, r) => s + Number(r.valor_gasto || 0), 0);
    const usadoPeriodo = (rowsPeriodo || []).reduce((s, r) => s + Number(r.valor_gasto || 0), 0);

    const orcamentoPeriodo = orcamentoHoje * dias;

    res.json({
      hoje: {
        orcamento: +orcamentoHoje.toFixed(2),
        usado:     +usadoHoje.toFixed(2),
        falta:     +(orcamentoHoje - usadoHoje).toFixed(2),
      },
      periodo: {
        orcamento:          +orcamentoPeriodo.toFixed(2),
        usado:              +usadoPeriodo.toFixed(2),
        falta:              +(orcamentoPeriodo - usadoPeriodo).toFixed(2),
        dias,
        orcamento_estimado: true,
      },
      por_conta: restrito ? [] : porConta, // contas somam todos os domínios
      contas_sem_leitura: contasSemLeitura,
      conjuntos_sem_gasto: stalled,
    });
  } catch (err) {
    console.error('[orcamento-status]', err.message);
    res.status(500).json({ error: err.message });
  }
}

module.exports = handler;
