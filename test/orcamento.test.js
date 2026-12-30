'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { trocar, criarBanco } = require('./apoio/falsos');

const conta = (id, nome) => ({ ad_account_id: id, nome, access_token: 'x', moeda: 'BRL', imposto_percentual: 0, timezone_name: 'America/Sao_Paulo', ativo: true });
trocar('src/lib/supabase.js', criarBanco({ meta_accounts: [conta('act_1', 'Um'), conta('act_2', 'Dois')] }));
trocar('src/services/exchange.service.js', { getUSDtoBRL: async () => 5 });
trocar('src/lib/estruturas.js', { carregarEstruturas: async () => {} });
let cai = '', chamadas = 0;
trocar('node_modules/axios', { get: async url => {
  chamadas++;
  if (cai && url.includes(cai)) throw new Error('User request limit reached');
  if (url.endsWith('/campaigns')) return { data: { data: [{ id: 'c', name: '[X] [BR] [ana]' }] } };
  if (url.endsWith('/adsets')) return { data: { data: [{ id: 'a', name: '[ana] V1', campaign_id: 'c', daily_budget: '10000' }] } };
  return { data: { data: [{ adset_id: 'a', campaign_id: 'c', spend: '5' }] } };
} });
const { computeOrcamentoContas, expirarLeituras } = require('../src/lib/orcamento');

test('Meta falha: sem leitura avisa; com leitura de hoje mantém o orçamento', async () => {
  cai = 'act_2';
  let r = await computeOrcamentoContas();
  assert.strictEqual(r.orcamentoHoje, 100);
  assert.deepStrictEqual(r.porConta.map(c => c.sem_leitura), [false, true]);

  cai = '';
  r = await computeOrcamentoContas();
  assert.strictEqual(r.orcamentoHoje, 200);

  const antes = chamadas;
  await Promise.all([computeOrcamentoContas(), computeOrcamentoContas()]);
  assert.strictEqual(chamadas, antes); // dentro de 5 min não consulta de novo

  expirarLeituras(); cai = 'act_';
  r = await computeOrcamentoContas();
  assert.ok(chamadas > antes);
  assert.strictEqual(r.orcamentoHoje, 200);
  assert.ok(r.porConta.every(c => !c.sem_leitura));
});
