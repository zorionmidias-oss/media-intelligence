'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { montarRanking } = require('../src/lib/ranking');
const p = (nome, lucro, extra) => ({ sigla: nome[0], nome, cadastrada: true, campanhas: 1, lucro, ...extra });

test('ordena por lucro, dá os títulos e calcula quanto falta', () => {
  const r = montarRanking([p('Bia', -5), p('Ana', 100), p('Caio', 40.5), p('Davi', -10), p('Eva', -20), p('Fabio', -30)], { siglaDoLogin: 'C' });
  assert.deepStrictEqual(r.map(x => [x.posicao, x.nome, x.titulo]), [[1, 'Ana', 'Mago'], [2, 'Caio', 'Cavaleiro'],
    [3, 'Bia', 'Arqueiro'], [4, 'Davi', 'Escudeiro'], [5, 'Eva', 'Aprendiz'], [6, 'Fabio', 'Aprendiz']]);
  assert.deepStrictEqual(r.map(x => x.falta), [null, 59.5, 45.5, 5, 10, 10]);
  assert.deepStrictEqual(r.filter(x => x.eu).map(x => x.nome), ['Caio']);
});
test('sem cadastro fica fora; sem campanha vai para o fim, mesmo atrás de quem teve prejuízo', () => {
  const r = montarRanking([p('Bia', 0, { campanhas: 0 }), p('X', 999, { cadastrada: false }), p('Ana', -1)]);
  assert.deepStrictEqual(r.map(x => [x.posicao, x.nome, x.lucro]), [[1, 'Ana', -1], [2, 'Bia', null]]);
});
test('ocultarValores mostra só o lucro da própria pessoa', () => {
  const r = montarRanking([p('Ana', 100), p('Bia', 50)], { siglaDoLogin: 'B', ocultarValores: true });
  assert.deepStrictEqual(r.map(x => [x.lucro, x.falta]), [[null, null], [50, null]]);
});
