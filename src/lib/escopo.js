'use strict';
// Limite por domínio do usuário logado. req.allowedDominios vem do porteiro
// (server.js): null = vê tudo; number[] = só esses domínios ([] = nenhum).
const supabase = require('./supabase');
const { fetchAll } = require('./fetchAll');

// null = sem limite; senão a lista p/ .in('dominio_id', …) — [-1] quando não tem nenhum.
function idsPermitidos(req) {
  if (!Array.isArray(req.allowedDominios)) return null;
  return req.allowedDominios.length ? req.allowedDominios : [-1];
}

// Aplica o limite a uma query de tabela que tem dominio_id.
function limitar(q, req) {
  const ids = idsPermitidos(req);
  return ids ? q.in('dominio_id', ids) : q;
}

// Set com os ids (coluna = 'adset_id' | 'campaign_id' | …) que são dos domínios do usuário.
async function idsDoUsuario(req, coluna) {
  const { data, error } = await fetchAll(() =>
    limitar(supabase.from('meta_entidades').select(`ad_id,${coluna}`), req).order('ad_id'));
  if (error) throw new Error(error.message);
  return new Set(data.map(r => String(r[coluna])));
}

// Middleware: a campanha/conjunto/anúncio da URL precisa ser de um domínio do usuário.
// Id que o sync ainda não registrou é negado (não dá para saber de quem é).
function exigirDono(coluna) {
  return async (req, res, next) => {
    const ids = idsPermitidos(req);
    if (!ids) return next();
    const { data, error } = await supabase.from('meta_entidades').select('dominio_id')
      .eq(coluna, req.params.id || req.params.campaignId);
    if (error) return res.status(500).json({ error: error.message });
    if (data?.length && data.every(r => ids.includes(Number(r.dominio_id)))) return next();
    res.status(403).json({ error: 'Este item não é de um domínio seu (ou ainda não foi sincronizado).' });
  };
}

module.exports = { idsPermitidos, limitar, idsDoUsuario, exigirDono };
