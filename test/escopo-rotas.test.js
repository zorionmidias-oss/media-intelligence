'use strict';
// Acesso limitado por domínio, de ponta a ponta: sobe o server.js com banco e
// Meta falsos e confere que ninguém vê nem mexe no que é de outro domínio.
// Site 1 gasta 100/dia, site 2 gasta 10, site 3 gasta 1 — a soma denuncia vazamento.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { trocar, criarBanco } = require('./apoio/falsos');
const { hojeBR, addDiasISO } = require('../src/lib/datas');
const P = require('../src/lib/permissions');

const HOJE = hojeBR(), ONTEM = addDiasISO(HOJE, -1);
const SITES = [
  { id: 1, nome: 'um.com', prefixo_campanha: 'UM', prefixo_ad_unit: 'um_', v: 100 },
  { id: 2, nome: 'dois.com', prefixo_campanha: 'DOIS', prefixo_ad_unit: null, v: 10 },
  { id: 3, nome: 'tres.com', prefixo_campanha: 'TRES', prefixo_ad_unit: null, v: 1 },
];
const telas = Object.fromEntries(P.SCREENS.filter(s => !s.adminOnly).map(s => [s.key, 'edit']));
const elementos = Object.fromEntries(P.ELEMENTS.map(e => [e.key, true]));
const pessoa = (id, dominios) => ({ id, perfil: 'colaborador', ativo: true, permissoes: { telas, elementos, dominios } });

const t = {
  dominios: SITES, usuarios: [
    { id: 1, perfil: 'admin', ativo: true },
    pessoa(2, { todos: false, ids: [2] }), pessoa(3, { todos: false, ids: [] }),
    pessoa(4, { todos: false, ids: [2, 3] }), pessoa(5, { todos: true, ids: [] })],
  meta_accounts: [{ id: 1, ad_account_id: 'act_1', nome: 'Conta', access_token: 'x', moeda: 'BRL', imposto_percentual: 0, timezone_name: 'America/Sao_Paulo', ativo: true }],
  estruturas: [{ id: 1, nome: 'KAYKE', sigla: 'K', ativo: true, usuario_id: 1 }, { id: 2, nome: 'LUCAS', sigla: 'L', ativo: true, usuario_id: 2 }],
  ads_consolidados: [], blocos_anuncio: [], meta_entidades: [], dados_hora: [], report_hora: [],
  report_utm_campaign: [], report_utm_source: [{ data: HOJE, utm_source: 'fb', receita: 999, impressoes: 9, prefixo_ad_unit: 'um_' }],
  metas: [{ id: 1, tipo: 'lucro', valor: 777, ativa: true, dominio_id: null }],
  notificacoes: [], historico_campanhas: [], receita_ads: [], meta_conjunto: [], funil_conjunto: [], campanha_otimizacao: [],
};
let n = 0;
for (const { id, nome, prefixo_campanha: px, v } of SITES) {
  const camp = `c${id}`, sigla = id === 1 ? 'K' : 'L', campNome = `[${sigla}] [${px}] [BR] [F1] [ANA LIMA] [PERFIL]`;
  t.meta_entidades.push({ ad_id: `a${id}`, adset_id: `s${id}`, campaign_id: camp, dominio_id: id, ad_utm: 'anafb', account_id: 'act_1', ad_name: '01-anafb' });
  for (const data of [HOJE, ONTEM]) {
    // mesma UTM nos três sites de propósito (páginas homônimas)
    t.ads_consolidados.push({ id: ++n, data, dominio_id: id, dominios: { nome }, ad_utm: 'anafb', campaign_id: camp, campanha_meta: campNome, account_id: 'act_1', pais_sigla: 'BR', pais_nome: 'Brasil', tipo: 'bot', nicho: `nicho${id}`, valor_gasto: v, faturamento_real: v * 2, faturamento_bruto: v * 2, lucro: v, orcamento_total: v, resultado: v, impressoes_gam: v, sessoes_meta: v, ecpm: 5 });
    t.blocos_anuncio.push({ data, dominio_id: id, nome_bloco: `bloco${id}`, impressoes: v, total_clicks: 1, receita_total: v * 2, ecpm_medio: 5 });
    t.dados_hora.push({ data, hora: 0, dominio_id: id, investimento_brl: v, resultado: v, conversas: v, sessoes: v });
    t.report_hora.push({ data, hora: 0, dominio_id: id, receita: v, ecpm: 5, impressoes: v, cliques: 1 });
    t.report_utm_campaign.push({ data, utm_campaign: `u${id}`, dominio_id: id, receita: v, impressoes: v, ecpm: 5 });
    t.receita_ads.push({ data, ad_id: `a${id}`, adset_id: `s${id}`, campaign_id: camp, receita_bruta: v, impressoes: v });
    t.meta_conjunto.push({ data, adset_id: `s${id}`, campaign_id: camp, campaign_name: campNome, adset_name: 'x', dominio_id: id, gasto_brl: v, sessoes_meta: v, conversas_meta: v, results: v, impressoes: v, cliques_link: v });
  }
  t.notificacoes.push({ id, titulo: `aviso${id}`, dominio_id: id, lida: false });
  t.historico_campanhas.push({ id, ad_utm: 'anafb', adset_id: `s${id}`, acao: 'toggle_status' });
}
t.dados_hora.push({ data: ONTEM, hora: 0, dominio_id: 0, receita_bruta: 111, receita_liquida: 100, investimento_brl: 111 });
t.report_hora.push({ data: HOJE, hora: 0, dominio_id: 0, receita: 111, impressoes: 111 });
t.report_utm_campaign.push({ data: HOJE, utm_campaign: 'global', dominio_id: 0, receita: 111 });
t.notificacoes.push({ id: 9, titulo: 'geral', dominio_id: null, lida: false });

const banco = criarBanco(t);
const meta = []; // chamadas que MEXERIAM na Meta
const camp = s => ({ id: `c${s.id}`, name: `[${s.id === 1 ? 'K' : 'L'}] [${s.prefixo_campanha}] [BR] [F1] [ANA LIMA] [PERFIL]`, objective: 'OUTCOME_LEADS' });
const axiosFalso = {
  async get(url) {
    const partes = url.split('/').slice(4), [alvo, sub] = partes;
    const doAlvo = SITES.filter(s => alvo === 'act_1' || alvo.slice(1) === String(s.id));
    let data = [];
    if (sub === 'ads') data = doAlvo.map(s => ({ id: `a${s.id}`, name: '01-anafb', status: 'ACTIVE', adset_id: `s${s.id}`, adset: { id: `s${s.id}`, name: 'x', status: 'ACTIVE', campaign: camp(s) } }));
    else if (sub === 'campaigns') data = doAlvo.map(camp);
    else if (sub === 'adsets') data = doAlvo.map(s => ({ id: `s${s.id}`, name: 'x', campaign_id: `c${s.id}`, daily_budget: s.v * 100 }));
    else if (sub === 'insights') data = doAlvo.map(s => ({ adset_id: `s${s.id}`, campaign_id: `c${s.id}`, campaign_name: camp(s).name, spend: s.v, clicks: 1, impressions: 1, actions: [], date_start: HOJE, hourly_stats_aggregated_by_advertiser_time_zone: '00:00:00 - 00:59:59' }));
    else return { data: { id: alvo } };
    return { data: { data } };
  },
  async post(url) { meta.push(url); return { data: { success: true } }; },
  async delete(url) { meta.push(url); return { data: { success: true } }; },
};

const B = 'http://127.0.0.1:34571';
let token;
const chamar = async (uid, metodo, rota, corpo) => {
  const r = await fetch(B + rota, { method: metodo, headers: { authorization: `Bearer ${token(uid)}`, 'content-type': 'application/json' }, body: corpo && JSON.stringify(corpo) });
  return { st: r.status, j: await r.json().catch(() => null) };
};
const ver = async (uid, rota) => (await chamar(uid, 'GET', rota)).j;
const soma = (rs, k) => (rs || []).reduce((a, r) => a + Number(r[k] || 0), 0);
const ADM = 1, DOIS = 2, NENHUM = 3, DOIS_E_TRES = 4, TODOS = 5;
const Q = `since=${ONTEM}&until=${HOJE}`;

before(async () => {
  process.env.PORT = '34571';
  process.env.JWT_SECRET = 'so-para-teste';
  trocar(require.resolve('dotenv').replace(require('path').join(__dirname, '..'), '.'), { config: () => ({}) });
  trocar(require.resolve('axios').replace(require('path').join(__dirname, '..'), '.'), axiosFalso);
  trocar('src/lib/supabase.js', banco);
  trocar('src/lib/scheduler.js', { startScheduler() {} });
  trocar('src/lib/sync.js', { syncAll: async () => ({}), fetchAndSaveHourly: async () => ({}), syncPaginas: async () => {} });
  trocar('src/services/exchange.service.js', { getUSDtoBRL: async () => 5, getUSDtoBRLByDate: async () => 5 });
  const global = async () => [{ hora: 0, utm_campaign: 'aovivo', utm_source: 'aovivo', impressoes: 5, receita: 555 }];
  trocar('src/lib/gam.js', { getUSDtoBRL: async () => 5, getUSDtoBRLByDate: async () => 5, fetchGAMHourly: global, fetchGAMUtmCampaigns: global, fetchGAMUtmSources: global, fetchGAMBlocosFunil: global, fetchGAMBotoesIndependente: async () => ({ botoes: await global() }) });
  console.log = console.warn = () => {};
  require('../server.js');
  const { generateToken } = require('../src/lib/auth');
  token = uid => generateToken(uid, uid === ADM ? 'admin' : 'colaborador');
  for (let i = 0; i < 50; i++) { try { await fetch(B + '/health'); return; } catch { await new Promise(r => setTimeout(r, 100)); } }
});
after(() => setImmediate(() => process.exit()));

test('Overview: gasto, receita, comparação, previsão e metas só do site da pessoa', async () => {
  const eu = await ver(DOIS, `/api/overview?since=${HOJE}&until=${HOJE}`);
  const adm = await ver(ADM, `/api/overview?since=${HOJE}&until=${HOJE}&domain=dois.com`);
  assert.strictEqual(eu.kpis.investimento, 10);
  assert.strictEqual(eu.kpis.faturamento, 18);
  assert.deepStrictEqual(eu.comparacao, adm.comparacao);
  assert.deepStrictEqual(eu.previsao, adm.previsao);
  assert.ok(!JSON.stringify(eu.metas_progresso).includes('777'));
  const alheio = await ver(DOIS, `/api/overview?${Q}&domain=um.com`);
  assert.strictEqual(alheio.kpis.investimento + alheio.kpis.faturamento, 0);
  assert.strictEqual((await ver(DOIS_E_TRES, `/api/overview?${Q}`)).kpis.investimento, 22);
});
test('Campanhas, UTMs, conjuntos ativos, histórico e notificações', async () => {
  assert.deepStrictEqual((await ver(DOIS, `/api/dashboard?${Q}`)).rows.map(r => r.campaign_id), ['c2']);
  assert.deepStrictEqual(await ver(ADM, '/api/utms/conjuntos-ativos'), { anafb: 3 });
  assert.deepStrictEqual(await ver(DOIS, '/api/utms/conjuntos-ativos'), { anafb: 1 });
  assert.strictEqual((await ver(DOIS, '/api/utms')).length, 1);
  assert.deepStrictEqual(await ver(NENHUM, '/api/utms'), []);
  assert.deepStrictEqual((await ver(DOIS, '/api/historico/anafb')).map(h => h.adset_id), ['s2']);
  assert.deepStrictEqual((await ver(DOIS, '/api/notificacoes')).map(x => x.id), [2]);
});
test('Marcar notificações como lidas não mexe nas dos outros', async () => {
  banco.escritas.length = 0;
  await chamar(DOIS, 'POST', '/api/notificacoes/marcar-todas-lidas');
  await chamar(DOIS, 'POST', '/api/notificacoes/1/marcar-lida');
  assert.deepStrictEqual(banco.escritas.filter(e => e.tabela === 'notificacoes').flatMap(e => e.linhas.map(l => l.id)), [2]);
});
test('Conjuntos (drilldown): UTM homônima e campanha alheia, mesmo com memória do admin', async () => {
  const q = `${Q}&adsets_only=1`;
  assert.strictEqual((await ver(ADM, `/api/drilldown/anafb?${q}`)).adsets.length, 3);
  const eu = await ver(DOIS, `/api/drilldown/anafb?${q}`);
  assert.deepStrictEqual(eu.adsets.map(a => a.adset_id), ['s2']);
  assert.strictEqual(eu.total.spend, 20);
  assert.strictEqual((await ver(ADM, `/api/drilldown/anafb?campaign_id=c1&${q}`)).adsets.length, 1);
  const alheia = await ver(DOIS, `/api/drilldown/anafb?campaign_id=c1&${q}`);
  assert.deepStrictEqual([alheia.adsets.length, alheia.total.spend], [0, 0]);
  assert.strictEqual((await ver(DOIS, `/api/drilldown/anafb?campaign_id=c2&${q}`)).adsets.length, 1);
});
test('Por hora: geral e por campanha', async () => {
  assert.strictEqual(soma((await ver(DOIS, '/api/intraday')).ontem, 'investimento'), 10);
  assert.strictEqual(soma((await ver(DOIS_E_TRES, '/api/intraday')).ontem, 'investimento'), 11);
  assert.deepStrictEqual((await ver(DOIS, '/api/intraday?domain=um.com')).ontem, []);
  assert.deepStrictEqual((await ver(NENHUM, '/api/intraday')).ontem, []);
  assert.strictEqual(soma((await ver(ADM, '/api/intraday')).ontem, 'receita'), 100);
  assert.strictEqual((await chamar(DOIS, 'GET', '/api/campanha-intraday/c2')).st, 200);
  assert.strictEqual((await chamar(DOIS, 'GET', '/api/campanha-intraday/c1')).st, 403);
});
test('Reports GAM', async () => {
  const eu = await ver(DOIS, `/api/reports-gam?${Q}`);
  assert.strictEqual(eu.kpis.faturamento, 40);
  assert.deepStrictEqual(eu.adUnits.map(a => a.name), ['bloco2']);
  assert.deepStrictEqual([...new Set(eu.utmCampaigns.map(u => u.utm_campaign))], ['u2']);
  assert.deepStrictEqual(eu.utmSources, []);
  const dois = await ver(DOIS_E_TRES, `/api/reports-gam?${Q}`);
  assert.strictEqual(dois.kpis.faturamento, 44);
  assert.strictEqual(soma(dois.hourly, 'receita'), 22);
  assert.strictEqual(new Set(dois.hourly.map(h => h.hora)).size, dois.hourly.length);
  for (const [u, extra] of [[DOIS, '&domain=um.com'], [DOIS, '&domain=naoexiste'], [NENHUM, '']]) {
    const r = await ver(u, `/api/reports-gam?${Q}${extra}`);
    assert.strictEqual(r.kpis.faturamento + r.hourly.length + r.utmCampaigns.length + r.utmSources.length, 0);
  }
  assert.ok(!JSON.stringify(await ver(DOIS, `/api/reports-gam?${Q}&cached=false`)).includes('aovivo'));
  assert.strictEqual((await ver(ADM, `/api/reports-gam?${Q}&domain=dois.com`)).kpis.faturamento, 40);
});
test('Variação do período anterior: mesma base de receita e todos os números', async () => {
  // Hoje e ontem são iguais nos dados de teste (gasto 10, bloco 20 → 18 líquido): variação zero em tudo.
  const c = (await ver(DOIS, `/api/overview?since=${HOJE}&until=${HOJE}`)).comparacao;
  assert.deepStrictEqual([c.faturamento, c.investimento, c.lucro, c.roas], [0, 0, 0, 0]);
  const k = (await ver(DOIS, `/api/reports-gam?since=${HOJE}&until=${HOJE}`)).kpis;
  for (const m of ['sessoes', 'resultado', 'conversas', 'custo_resultado', 'par', 'ecpm', 'rps', 'impressions']) assert.strictEqual(k.anterior[m], k[m], m);
});
test('Países, relatórios, orçamento e estruturas', async () => {
  for (const r of ['/api/paises', '/api/analise-paises', '/api/analise-paises/BR']) assert.strictEqual(soma(await ver(DOIS, `${r}?${Q}`), 'investimento'), 20, r);
  assert.deepStrictEqual(await ver(DOIS, `/api/analise-paises/nichos?${Q}`), ['nicho2']);
  const rel = { since: ONTEM, until: HOJE, dimensoes: ['dominio'], metricas: ['valor_gasto'], comparar: true };
  assert.strictEqual((await chamar(DOIS, 'POST', '/api/relatorios/custom', rel)).j.totais.valor_gasto, 20);
  assert.deepStrictEqual((await chamar(DOIS, 'POST', '/api/relatorios/custom', { ...rel, filtros: { dominio_id: 1 } })).j.rows, []);
  const orc = async (u, x = '') => { const j = await ver(u, `/api/orcamento-status?${Q}${x}`); return [j.hoje.orcamento, j.periodo.usado, j.por_conta.length]; };
  assert.deepStrictEqual(await orc(DOIS), [10, 20, 0]);
  assert.deepStrictEqual(await orc(DOIS_E_TRES), [11, 22, 0]);
  assert.deepStrictEqual(await orc(DOIS, '&domain=um.com'), [0, 0, 0]);
  assert.deepStrictEqual(await orc(NENHUM), [0, 0, 0]);
  assert.deepStrictEqual(await orc(ADM), [111, 222, 1]);
  const est = await ver(DOIS, `/api/estruturas?${Q}`);
  assert.deepStrictEqual([est.cadastro.map(e => e.sigla), est.resultado.map(e => e.sigla)], [['L'], ['L']]);
  assert.ok(!est.usuarios); // lista de logins é só do admin
  const estAdm = await ver(ADM, `/api/estruturas?${Q}`);
  assert.deepStrictEqual([estAdm.cadastro.length, estAdm.usuarios.length], [2, 5]);
});
test('Ranking: equipe toda, posição do login e sem valores alheios para quem é limitado', async () => {
  const resumo = r => r.ranking.map(x => [x.posicao, x.nome, x.titulo, x.eu, x.lucro, x.falta]);
  const adm = await ver(ADM, `/api/ranking?${Q}`);
  assert.deepStrictEqual(resumo(adm), [[1, 'KAYKE', 'Mago', true, 200, null], [2, 'LUCAS', 'Cavaleiro', false, 22, 178]]);
  for (const extra of ['', '&domain=dois.com', '&domain=um.com']) {
    const eu = await ver(DOIS, `/api/ranking?${Q}${extra}`);
    assert.deepStrictEqual(resumo(eu), [[1, 'KAYKE', 'Mago', false, null, null], [2, 'LUCAS', 'Cavaleiro', true, 22, null]]);
  }
  assert.strictEqual((await ver(TODOS, `/api/ranking?${Q}`)).ligado, false);
});
test('Ligar pessoa a um login: só admin', async () => {
  banco.escritas.length = 0;
  for (const u of [ADM, TODOS]) assert.strictEqual((await chamar(u, 'PUT', '/api/estruturas/2', { nome: 'LUCAS', sigla: 'L', usuario_id: 5 })).st, 200);
  assert.deepStrictEqual(banco.escritas.filter(e => e.tabela === 'estruturas').map(e => e.corpo.usuario_id), [5, undefined]);
});
test('Pausar, mudar orçamento e excluir: só no que é da pessoa', async () => {
  const casos = [['POST', 'campaign', 'c', '/toggle'], ['POST', 'campaign', 'c', '/budget'], ['DELETE', 'campaign', 'c', ''], ['POST', 'adset', 's', '/toggle'], ['POST', 'adset', 's', '/budget'], ['DELETE', 'adset', 's', ''], ['POST', 'ad', 'a', '/toggle'], ['DELETE', 'ad', 'a', ''], ['GET', 'campaign', 'c', '']];
  for (const [m, tipo, p, fim] of casos) {
    const corpo = m === 'POST' ? { status: 'PAUSED', daily_budget: 5 } : undefined;
    const rota = id => `/api/meta/${tipo}/${id}${fim}`;
    meta.length = 0;
    assert.strictEqual((await chamar(DOIS, m, rota(p + 1), corpo)).st, 403, m + rota(p + 1));
    assert.strictEqual((await chamar(DOIS, m, rota('desconhecido'), corpo)).st, 403);
    assert.strictEqual(meta.length, 0);
    assert.strictEqual((await chamar(DOIS, m, rota(p + 2), corpo)).st, 200, m + rota(p + 2));
    assert.strictEqual((await chamar(TODOS, m, rota(p + 1), corpo)).st, 200);
  }
  assert.strictEqual((await chamar(DOIS, 'POST', '/api/campanha/c1/otimizada')).st, 403);
  assert.strictEqual((await chamar(DOIS, 'POST', '/api/campanha/c2/otimizada')).st, 200);
});
test('Rotas que misturam domínios ficam fechadas, inclusive escritas com maiúsculas', async () => {
  for (const r of ['/api/contas', '/api/metas', '/api/meta-accounts', '/api/funil-botoes', '/API/contas', '/Api/metas', '/API/overview', '/API/acessos', '/api/contas/']) {
    const { st } = await chamar(DOIS, 'GET', r);
    assert.ok(st === 403 || st === 404, `${r} → ${st}`);
  }
  assert.strictEqual((await chamar(TODOS, 'GET', '/api/contas')).st, 200);
  assert.strictEqual((await chamar(ADM, 'GET', '/api/contas')).st, 200);
});
