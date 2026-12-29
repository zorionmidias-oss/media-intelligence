'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { montarRanking } = require('../src/lib/ranking');
const p = (nome, lucro, extra) => ({ sigla: nome[0], nome, cadastrada: true, campanhas: 1, lucro, roi: 1, ...extra });

test('ordena por lucro, dá os títulos e calcula quanto falta', () => {
  const r = montarRanking([p('Bia', -5), p('Ana', 100), p('Caio', 40.5), p('Davi', -10), p('Eva', -20), p('Fabio', -30)]);
  assert.deepStrictEqual(r.map(x => [x.posicao, x.nome, x.titulo]), [[1, 'Ana', 'Mago'], [2, 'Caio', 'Cavaleiro'],
    [3, 'Bia', 'Arqueiro'], [4, 'Davi', 'Escudeiro'], [5, 'Eva', 'Aprendiz'], [6, 'Fabio', 'Aprendiz']]);
  assert.deepStrictEqual(r.map(x => x.falta), [null, 59.5, 45.5, 5, 10, 10]);
  assert.strictEqual(r[1].acima, 'Ana');
});
test('fica fora quem não tem cadastro ou não teve campanha', () => {
  assert.deepStrictEqual(montarRanking([p('Ana', 1), p('X', 999, { cadastrada: false }), p('Bia', 0, { campanhas: 0 })]).map(x => x.nome), ['Ana']);
});
