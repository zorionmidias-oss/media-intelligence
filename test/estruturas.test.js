'use strict';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const p = require('../src/lib/parser');

const SITES = ['MKUKER', 'EURO', 'EU', 'APP.MKUKER', 'FIN.MKUKER'];
beforeEach(() => p.configurarEstruturas({ siglas: ['L', 'MA'], prefixos: SITES }));

const casos = [
  // [nome, estrutura, site, país]
  ['[L] [APP.MKUKER] [BR] [F2] [Luana Chagas] [MORENA]', 'L', 'APP.MKUKER', 'BR'],
  ['L [MKUKER] [AFS] [F1] [ANA LIMA]', 'L', 'MKUKER', 'AFS'],
  ['[l] [MKUKER] [AFS] [F1] [ANA LIMA]', 'L', 'MKUKER', 'AFS'],
  ['[MA] [EU] [MX] [F1] [ANA LIMA]', 'MA', 'EU', 'MX'],
  ['[J] [MKUKER] [BR] [F1] [ANA LIMA]', 'J', 'MKUKER', 'BR'],        // sem cadastro, site conhecido
  ['[L] [NOVOSITE] [BR] [F1] [ANA LIMA]', 'L', 'NOVOSITE', 'BR'],    // site novo ainda vira pendente certo
  ['[E1] [EU] [MX] [F1] [Camila]', 'E1', 'EU', 'MX'],
  ['E2 [MKUKER] [AFS] [F3] [ZURI]', 'E2', 'MKUKER', 'AFS'],
  ['[EU] [CZ] [F3] [PAG]', null, 'EU', 'CZ'],                   // site curto não é estrutura
  ['[MKUKER] [NG_RELA_EN_BOT_0001] [JANE]', null, 'MKUKER', 'NG'],
  ['[FLUXGATE] [VITORIA]', null, 'FLUXGATE', ''],
  ['Nova campanha de Reconhecimento', null, null, ''],
];
for (const [nome, est, site, pais] of casos) {
  test(nome, () => {
    assert.strictEqual(p.extractEstrutura(nome), est);
    assert.strictEqual(p.extractDomainPrefix(nome), site);
    assert.strictEqual(p.extractPaisSigla(nome), pais);
  });
}

test('sigla igual a site nunca vira estrutura', () => {
  p.configurarEstruturas({ siglas: ['EU'], prefixos: SITES });
  assert.strictEqual(p.extractDomainPrefix('[EU] [CZ] [F3] [PAG]'), 'EU');
});
