'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const P = require('../src/lib/permissions');

const telas = Object.fromEntries(P.SCREENS.filter(s => !s.adminOnly).map(s => [s.key, 'edit']));
const elementos = Object.fromEntries(P.ELEMENTS.map(e => [e.key, true]));
const pessoa = dominios => ({ perfil: 'colaborador', permissoes: { telas, elementos, dominios } });
const limitada = pessoa({ todos: false, ids: [6] });
const geral = pessoa({ todos: true, ids: [] });
const pode = (u, m, p) => P.checkAccess(u, m, p).allow;

test('limitada usa as telas do dia a dia', () => {
  for (const [m, p] of [['GET', '/api/overview'], ['GET', '/api/dashboard'], ['GET', '/api/drilldown/x'],
    ['GET', '/api/campanha-intraday/1'], ['POST', '/api/campanha/1/otimizada'], ['GET', '/api/reports-gam'],
    ['GET', '/api/analise-paises'], ['POST', '/api/relatorios/custom'], ['GET', '/api/estruturas'],
    ['POST', '/api/meta/adset/1/toggle'], ['POST', '/api/meta/adset/1/budget']]) {
    assert.ok(pode(limitada, m, p), `${m} ${p}`);
  }
});
test('limitada não entra no que mistura domínios, mesmo com a tela marcada', () => {
  for (const [m, p] of [['GET', '/api/contas'], ['GET', '/api/meta-accounts'], ['GET', '/api/metas'],
    ['GET', '/api/funil'], ['GET', '/api/funil-botoes'], ['GET', '/api/diretorio'], ['GET', '/api/paginas'],
    ['POST', '/api/dominios'], ['POST', '/api/estruturas'], ['POST', '/api/sync/forcar'],
    ['POST', '/api/campaigns/criar'], ['GET', '/api/meta-resources/pages'], ['GET', '/api/sync/log']]) {
    assert.ok(!pode(limitada, m, p), `${m} ${p}`);
    assert.ok(pode(geral, m, p), `geral ${m} ${p}`);
  }
});
test('lista por domínio só cita rotas que existem no catálogo', () => {
  const ids = new Set(P.ROUTES.map(r => r.id));
  for (const id of P.POR_DOMINIO) assert.ok(ids.has(id), id);
});
test('menu esconde telas que não separam por domínio', () => {
  const p = P.resolvePermissions(limitada);
  assert.ok(p.telas.overview && !p.telas.contas && !p.telas.metas && !p.telas.funil);
  assert.strictEqual(p.elementos.criar_campanha, false);
  assert.ok(P.resolvePermissions(geral).telas.contas);
});
