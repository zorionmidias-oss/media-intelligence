'use strict';
// Banco e Meta falsos, em memória: o teste sobe o server.js de verdade sem
// credencial, sem rede e sem gravar nada fora do processo.
const path = require('path');
const raiz = path.join(__dirname, '..', '..');

function trocar(rel, exports) {
  const f = require.resolve(path.join(raiz, rel));
  require.cache[f] = { id: f, filename: f, loaded: true, exports };
}

function criarBanco(tabelas) {
  const escritas = [];
  function from(nome) {
    let filtros = [], ordem = [], faixa = null, lim = null, modo = 'lista', op = null, corpo = null;
    const add = f => (filtros.push(f), q);
    const q = {
      select: () => q,
      eq: (c, v) => add(r => String(r[c]) === String(v)),
      neq: (c, v) => add(r => String(r[c]) !== String(v)),
      in: (c, vs) => add(r => vs.map(String).includes(String(r[c]))),
      gte: (c, v) => add(r => r[c] >= v),
      lte: (c, v) => add(r => r[c] <= v),
      gt: (c, v) => add(r => r[c] > v),
      is: (c, v) => add(r => (r[c] ?? null) === v),
      not: (c, _o, v) => add(r => (r[c] ?? null) !== v),
      ilike: (c, v) => add(r => String(r[c]).toLowerCase().includes(String(v).replace(/%/g, '').toLowerCase())),
      order: () => q,
      limit: n => (lim = n, q),
      range: (a, b) => (faixa = [a, b], q),
      maybeSingle: () => (modo = 'um', q),
      single: () => (modo = 'um', q),
      then: (ok, erro) => Promise.resolve().then(() => {
        let rs = (tabelas[nome] || []).filter(r => filtros.every(f => f(r)));
        if (op) escritas.push({ tabela: nome, op, corpo, linhas: rs });
        if (faixa) rs = rs.slice(faixa[0], faixa[1] + 1);
        if (lim != null) rs = rs.slice(0, lim);
        return { data: modo === 'um' ? (rs[0] || null) : rs.map(r => ({ ...r })), error: null, count: rs.length };
      }).then(ok, erro),
    };
    for (const w of ['insert', 'update', 'upsert', 'delete']) q[w] = b => (op = w, corpo = b, q);
    return q;
  }
  return { from, escritas };
}

module.exports = { raiz, trocar, criarBanco };
