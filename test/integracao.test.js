const { test } = require('node:test');
const assert = require('node:assert');
const { chaveValida } = require('../src/lib/integracao');

test('aceita a chave certa', () => assert.strictEqual(chaveValida('abc123', 'abc123'), true));
test('recusa chave errada do mesmo tamanho', () => assert.strictEqual(chaveValida('abc124', 'abc123'), false));
test('recusa tamanho diferente', () => assert.strictEqual(chaveValida('abc', 'abc123'), false));
test('recusa quando o segredo não está configurado', () => assert.strictEqual(chaveValida('x', ''), false));
test('recusa header ausente', () => assert.strictEqual(chaveValida(undefined, 'abc123'), false));

// Rota montada num express mínimo, com `buscar` stubado (sem rede).
const express = require('express');
const http = require('node:http');
const { paginasAtivasHandler } = require('../src/lib/integracao');

function get(handlerOpts, headers) {
  const app = express();
  app.get('/api/integracao/paginas-ativas', paginasAtivasHandler(handlerOpts));
  const srv = app.listen(0);
  return new Promise((resolve, reject) => {
    http.get({ port: srv.address().port, path: '/api/integracao/paginas-ativas', headers }, r => {
      let b = ''; r.on('data', c => b += c);
      r.on('end', () => { srv.close(); resolve({ status: r.statusCode, body: b }); });
    }).on('error', e => { srv.close(); reject(e); });
  });
}
const rows = [{ page_id: '1', adsets_ativos: 2, ultima_sync: '2026-11-24T10:00:00Z' }];

test('rota: sem chave -> 401', async () => {
  const r = await get({ buscar: async () => rows, getSegredo: () => 'segredo' }, {});
  assert.strictEqual(r.status, 401);
});
test('rota: chave errada -> 401', async () => {
  const r = await get({ buscar: async () => rows, getSegredo: () => 'segredo' }, { 'x-integracao-chave': 'errada' });
  assert.strictEqual(r.status, 401);
});
test('rota: chave certa -> 200 com paginas', async () => {
  const r = await get({ buscar: async () => rows, getSegredo: () => 'segredo' }, { 'x-integracao-chave': 'segredo' });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(JSON.parse(r.body), { paginas: rows });
});
test('rota: erro na busca -> 500', async () => {
  const r = await get({ buscar: async () => { throw new Error('boom'); }, getSegredo: () => 's' }, { 'x-integracao-chave': 's' });
  assert.strictEqual(r.status, 500);
});

// ── Rota da planilha (07/12) ──────────────────────────────────────────────
const { paginasPlanilhaHandler } = require('../src/lib/integracao');
// sheetsGestao puxa o cliente Supabase no load: env fictício (nada conecta nestes testes).
process.env.SUPABASE_URL ||= 'http://localhost';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'x';
const { linhasPaginas, parseConjuntos } = require('../src/lib/sheetsGestao');

function getPlanilha(handlerOpts, headers) {
  const app = express();
  app.get('/p', paginasPlanilhaHandler(handlerOpts));
  const srv = app.listen(0);
  return new Promise((resolve, reject) => {
    http.get({ port: srv.address().port, path: '/p', headers }, r => {
      let b = ''; r.on('data', c => b += c);
      r.on('end', () => { srv.close(); resolve({ status: r.statusCode, body: b }); });
    }).on('error', e => { srv.close(); reject(e); });
  });
}
const plan = { atualizada_em: '2026-12-07T18:00:00Z', paginas: [{ pagina: 'Ana Souza', status: 'Em uso', conjuntos: 4, observacao: '' }] };

test('planilha: sem chave -> 401', async () => {
  const r = await getPlanilha({ buscar: async () => plan, getSegredo: () => 's' }, {});
  assert.strictEqual(r.status, 401);
});
test('planilha: chave certa -> 200 com atualizada_em e paginas', async () => {
  const r = await getPlanilha({ buscar: async () => plan, getSegredo: () => 's' }, { 'x-integracao-chave': 's' });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(JSON.parse(r.body), plan);
});
test('planilha: erro -> 500', async () => {
  const r = await getPlanilha({ buscar: async () => { throw new Error('x'); }, getSegredo: () => 's' }, { 'x-integracao-chave': 's' });
  assert.strictEqual(r.status, 500);
});
test('parseConjuntos', () => {
  assert.strictEqual(parseConjuntos('25 CONJUNTOS'), 25);
  assert.strictEqual(parseConjuntos('1 CONJUNTO'), 1);
  assert.strictEqual(parseConjuntos(''), 0);
  assert.strictEqual(parseConjuntos(undefined), 0);
});
test('linhasPaginas: acha colunas pelo cabeçalho e pula linha sem nome', () => {
  const rows = [
    ['Status', 'PÁGINA', 'ID PÁGINA', 'QTD CONJUNTO ATIVO', 'Observação'],
    ['Em uso', 'Ana Souza', '1', '4 CONJUNTOS', ''],
    ['com anomalia', ' Sara Chagas ', '2', '25 CONJUNTOS', '5 de 25 sem gastar'],
    ['Disponível', '', '3', '0 CONJUNTOS', ''],
    ['Disponível', 'Luana Alvez', '4'],
  ];
  assert.deepStrictEqual(linhasPaginas(rows), [
    { pagina: 'Ana Souza', status: 'Em uso', conjuntos: 4, observacao: '' },
    { pagina: 'Sara Chagas', status: 'com anomalia', conjuntos: 25, observacao: '5 de 25 sem gastar' },
    { pagina: 'Luana Alvez', status: 'Disponível', conjuntos: 0, observacao: '' },
  ]);
});
