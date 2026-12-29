'use strict';
// Estruturas = quem gerencia a campanha (sigla no início do nome: "[L] [MKUKER] …").
// Carrega o cadastro + prefixos de site do banco e entrega ao parser, que é síncrono.
// Chamar carregarEstruturas() antes de interpretar nomes de campanha.
const supabase = require('./supabase');
const { configurarEstruturas } = require('./parser');

const TTL = 60 * 1000;
let cache = null; // { ts, lista, nomes }

async function carregarEstruturas({ force = false } = {}) {
  if (!force && cache && Date.now() - cache.ts < TTL) return cache;
  const [est, dom] = await Promise.all([
    supabase.from('estruturas').select('id,nome,sigla,ativo,created_at').order('nome'),
    supabase.from('dominios').select('prefixo_campanha'),
  ]);
  if (est.error) console.warn('[estruturas] cadastro indisponível:', est.error.message);
  if (dom.error) console.warn('[estruturas] sites indisponíveis:', dom.error.message);
  // Falha de leitura mantém o último contexto bom (nunca descadastra ninguém por outage)
  if ((est.error || dom.error) && cache) return cache;

  const lista = est.data || [];
  const prefixos = (dom.data || []).map(d => String(d.prefixo_campanha || '').toUpperCase()).filter(Boolean);
  configurarEstruturas({ siglas: lista.map(e => e.sigla), prefixos });
  const novo = {
    ts: Date.now(), lista, prefixos,
    nomes: Object.fromEntries(lista.map(e => [e.sigla, e.nome])),
    erro: est.error || dom.error || null,
  };
  if (!novo.erro) cache = novo;
  return novo;
}

module.exports = { carregarEstruturas };
