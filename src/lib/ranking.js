'use strict';
// Ranking da equipe na tela Estruturas: ordem por LUCRO do período.
const TITULOS = [
  { titulo: 'Mago', icone: '🧙', trofeu: '🏆' },
  { titulo: 'Cavaleiro', icone: '⚔️', trofeu: '🥈' },
  { titulo: 'Arqueiro', icone: '🏹', trofeu: '🥉' },
  { titulo: 'Escudeiro', icone: '🛡️', trofeu: '' },
];
const DEMAIS = { titulo: 'Aprendiz', icone: '📜', trofeu: '' };

// Só disputa quem está cadastrado e teve campanha no período. `falta` = quanto
// de lucro falta para alcançar quem está logo acima (null no 1º lugar).
function montarRanking(resultado) {
  return resultado
    .filter(r => r.cadastrada && r.campanhas > 0)
    .sort((a, b) => b.lucro - a.lucro)
    .map((r, i, todos) => ({
      posicao: i + 1, ...(TITULOS[i] || DEMAIS),
      sigla: r.sigla, nome: r.nome, lucro: r.lucro, roi: r.roi,
      falta: i ? +(todos[i - 1].lucro - r.lucro).toFixed(2) : null,
      acima: i ? todos[i - 1].nome : null,
    }));
}

module.exports = { montarRanking };
