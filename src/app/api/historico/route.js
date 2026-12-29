'use strict';
const supabase = require('../../../lib/supabase');
const { idsPermitidos, idsDoUsuario } = require('../../../lib/escopo');

async function handler(req, res) {
  try {
    const utm = req.params.utm;
    if (!utm) return res.status(400).json({ error: 'UTM é obrigatório' });

    const { data, error } = await supabase
      .from('historico_campanhas')
      .select('*')
      .eq('ad_utm', utm)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return res.status(500).json({ error: error.message });
    if (!idsPermitidos(req)) return res.json(data || []);
    const meus = await idsDoUsuario(req, 'adset_id'); // a tabela não tem dominio_id
    res.json((data || []).filter(h => meus.has(String(h.adset_id))));
  } catch (err) {
    console.error('[historico]', err.message);
    res.status(500).json({ error: err.message });
  }
}

module.exports = handler;
