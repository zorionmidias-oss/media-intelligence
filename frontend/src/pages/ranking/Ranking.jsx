import { useApi } from '../../hooks/useApi.js';
import { filterQs } from '../../lib/format.js';
import { money } from '../campanhas/columns.js';
import '../campanhas/campanhas.css';
import './ranking.css';

const Lucro = ({ r }) => (r.lucro == null ? null
  : <div className={`rk-lucro ${r.lucro >= 0 ? 'pos' : 'neg'}`}>{money(r.lucro)} de lucro</div>);
const falta = (r) => (r.falta == null ? null : `Faltam ${money(r.falta)} para alcançar ${r.acima}`);

// Posição de quem está logado em destaque, pódio e a lista com todo mundo.
export default function Ranking({ period, domain }) {
  const qs = filterQs({ since: period?.since, until: period?.until, domain });
  const { data, loading, error } = useApi(`/ranking${qs}`, [period?.since, period?.until, domain]);

  if (loading && !data) return <div className="campanhas-page"><div className="cmp-skel" /></div>;
  if (error) return <div className="campanhas-page"><p className="cmp-error">Erro ao carregar: {error}</p></div>;

  const { ranking = [], ligado } = data || {};
  if (!ranking.length) return <p className="placeholder">Ninguém cadastrado ainda. Cadastre as pessoas na tela Estruturas.</p>;
  const eu = ranking.find((r) => r.eu);

  return (
    <div className="ranking-page">
      <div className="rk-eu">
        {eu ? (
          <>
            <h2 className="rk-eu-nome"><span className="rk-pos">#{eu.posicao}</span> {eu.nome}</h2>
            <p className="rk-eu-sub">Sua posição · {eu.icone} <b>{eu.titulo}</b>{falta(eu) && ` · ${falta(eu)}`}</p>
          </>
        ) : (
          <p className="rk-eu-sub">
            {ligado ? 'Você não está no ranking deste período.' : 'Seu login ainda não está ligado a ninguém do ranking.'}
          </p>
        )}
      </div>

      <div className="pd">
        {ranking.filter((r) => r.posicao <= 3 && r.rodou).map((r) => (
          <div key={r.sigla} className={`pd-card p${r.posicao}`}>
            <div className="pd-ico" aria-hidden="true">{r.icone}<span className="pd-tro">{r.trofeu}</span></div>
            <div>
              <div className="rk-tit">{r.posicao}º lugar · <b>{r.titulo}</b></div>
              <div className="pd-nome">{r.nome}</div>
              <Lucro r={r} />
            </div>
          </div>
        ))}
      </div>

      <ol className="rk">
        {ranking.map((r) => (
          <li key={r.sigla} className={`rk-li${r.eu ? ' eu' : ''}`}>
            <div className="rk-nome">
              <span className="rk-pos">#{r.posicao}</span> {r.nome}{r.eu && <span className="rk-voce">você</span>}
            </div>
            <div className="rk-tipo"><span aria-hidden="true">{r.icone}</span> {r.titulo}</div>
            <div className="rk-val">
              {r.rodou ? <Lucro r={r} /> : <div className="rk-tit">Sem campanha no período</div>}
              {falta(r) && <div className="rk-tit">{falta(r)}</div>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
