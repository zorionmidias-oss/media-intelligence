'use strict';
// Tela Ranking: ordem da equipe por LUCRO do período.
const TITULOS = [
  { titulo: 'Mago', icone: '🧙', trofeu: '🏆' },
  { titulo: 'Cavaleiro', icone: '⚔️', trofeu: '🥈' },
  { titulo: 'Arqueiro', icone: '🏹', trofeu: '🥉' },
  { titulo: 'Escudeiro', icone: '🛡️', trofeu: '' },
];
const DEMAIS = { titulo: 'Aprendiz', icone: '📜', trofeu: '' };

// Entram todos os cadastrados; quem não teve campanha no período vai para o fim.
// `falta` = lucro que falta para alcançar quem está logo acima (null no 1º lugar
// e para quem não teve campanha). `eu` = pessoa ligada ao login.
// ocultarValores: quem é limitado por domínio vê posição, nome e título de todos,
// mas lucro só o próprio (e sem `falta`, que revelaria o lucro de quem está acima).
function montarRanking(resultado, { siglaDoLogin = null, ocultarValores = false } = {}) {
  return resultado
    .filter(r => r.cadastrada)
    .sort((a, b) => (b.campanhas > 0) - (a.campanhas > 0) || b.lucro - a.lucro)
    .map((r, i, todos) => {
      const eu = !!siglaDoLogin && r.sigla === siglaDoLogin;
      const rodou = r.campanhas > 0;
      return {
        posicao: i + 1, ...(TITULOS[i] || DEMAIS), sigla: r.sigla, nome: r.nome, eu, rodou,
        lucro: rodou && (eu || !ocultarValores) ? r.lucro : null,
        falta: i && rodou && !ocultarValores ? +(todos[i - 1].lucro - r.lucro).toFixed(2) : null,
        acima: i ? todos[i - 1].nome : null,
      };
    });
}

module.exports = { montarRanking };
