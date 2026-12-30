'use strict';
process.env.JWT_SECRET = 'segredo-de-teste';
const { test } = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const { generateToken, verifyToken } = require('../src/lib/auth');

test('sessão aberta antes da versão atual não vale mais', () => {
  const antiga = jwt.sign({ uid: 1, perfil: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' });
  assert.strictEqual(verifyToken(antiga), null);
});

test('sessão nova vale e mantém pessoa e perfil', () => {
  assert.deepStrictEqual(verifyToken(generateToken(7, 'colaborador')), { uid: 7, perfil: 'colaborador' });
});
