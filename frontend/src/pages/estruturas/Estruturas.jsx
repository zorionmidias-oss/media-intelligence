import { useState } from 'react';
import { useApi, apiPost, apiPut } from '../../hooks/useApi.js';
import { filterQs } from '../../lib/format.js';
import { money } from '../campanhas/columns.js';
import { RoiChip } from '../campanhas/charts.jsx';
import '../campanhas/campanhas.css';
import './estruturas.css';

const VAZIO = { id: null, nome: '', sigla: '' };

// Quem gerencia cada campanha: sigla no início do nome ("[L] [MKUKER] …") → pessoa.
// Em cima o resultado do período por pessoa; embaixo o cadastro.
export default function Estruturas({ period, domain }) {
  const [versao, setVersao] = useState(0);
  const qs = filterQs({ since: period?.since, until: period?.until, domain });
  const { data, loading, error } = useApi(`/estruturas${qs}`, [period?.since, period?.until, domain, versao]);

  const [form, setForm] = useState(VAZIO);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  if (loading && !data) return <div className="campanhas-page"><div className="cmp-skel" /></div>;
  if (error) return <div className="campanhas-page"><p className="cmp-error">Erro ao carregar: {error}</p></div>;

  const { cadastro = [], resultado = [], ranking = [] } = data || {};

  async function gravar(dados) {
    setSalvando(true);
    setErro(null);
    try {
      const { id, ...body } = dados;
      if (id) await apiPut(`/estruturas/${id}`, body);
      else await apiPost('/estruturas', body);
      setForm(VAZIO);
      setVersao((v) => v + 1);
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  function editar(dados) {
    setErro(null);
    setForm(dados);
    document.getElementById('est-nome')?.focus();
  }

  return (
    <div className="campanhas-page estruturas-page">
      {ranking.length > 0 && (
        <>
          <h2>Ranking da equipe — por lucro no período</h2>
          <ol className="rk">
            {ranking.map((r) => (
              <li key={r.sigla} className={`rk-card p${r.posicao}`}>
                <div className="rk-ico" aria-hidden="true">
                  {r.icone}{r.trofeu && <span className="rk-tro">{r.trofeu}</span>}
                </div>
                <div>
                  <div className="rk-tit">{r.posicao}º lugar · <b>{r.titulo}</b></div>
                  <div className="rk-nome">{r.nome}</div>
                  <div className={`rk-lucro ${r.lucro >= 0 ? 'pos' : 'neg'}`}>{money(r.lucro)} de lucro</div>
                  {r.falta != null && <div className="rk-tit">Faltam {money(r.falta)} para alcançar {r.acima}</div>}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      <h2>Resultado por pessoa</h2>
      <div className="wrap">
        <table className="cmp-tbl">
          <thead>
            <tr>
              <th>Pessoa / estrutura</th><th className="r">ROI</th><th className="r">Gasto</th>
              <th className="r">Receita</th><th className="r">Lucro</th><th className="r">Campanhas</th>
            </tr>
          </thead>
          <tbody>
            {resultado.map((r) => (
              <tr key={r.sigla || 'sem'}>
                <td>
                  <div className="cmpname">
                    {r.sigla && r.nome && <span className="est">{r.sigla}</span>}
                    <span className="cn"><b>{r.nome || r.sigla || 'Sem estrutura no nome'}</b></span>
                    {r.sigla && !r.cadastrada && (
                      <button type="button" className="fchip" onClick={() => editar({ ...VAZIO, sigla: r.sigla })}>
                        Sem cadastro · cadastrar
                      </button>
                    )}
                  </div>
                </td>
                <td className="r">{r.roi == null ? '—' : <RoiChip roi={r.roi} />}</td>
                <td className="r">{money(r.gasto)}</td>
                <td className="r">{money(r.receita)}</td>
                <td className={`r ${r.lucro >= 0 ? 'pos' : 'neg'}`}>{money(r.lucro)}</td>
                <td className="r">{r.campanhas}</td>
              </tr>
            ))}
            {resultado.length === 0 && (
              <tr><td className="cmp-empty" colSpan={6}>Nenhuma campanha no período.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>Cadastro</h2>
      <form className="est-form" onSubmit={(e) => { e.preventDefault(); gravar(form); }}>
        <label htmlFor="est-nome">Nome
          <input id="est-nome" className="search" placeholder="Lucas" value={form.nome} required
            onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        </label>
        <label htmlFor="est-sigla">Sigla na campanha
          <input id="est-sigla" className="search sigla" placeholder="L" value={form.sigla} required maxLength={6}
            onChange={(e) => setForm({ ...form, sigla: e.target.value.toUpperCase() })} />
        </label>
        <button type="submit" className="est-btn" disabled={salvando}>
          {salvando ? 'Salvando…' : form.id ? 'Salvar alteração' : 'Cadastrar'}
        </button>
        {(form.id || form.nome || form.sigla) && (
          <button type="button" className="fchip" onClick={() => { setForm(VAZIO); setErro(null); }}>Cancelar</button>
        )}
      </form>
      <p className="est-dica">
        O nome da campanha deve começar assim: <b>[{form.sigla || 'L'}] [SITE] [PAÍS] …</b>
      </p>
      {erro && <p className="est-erro" role="alert">{erro}</p>}

      <div className="wrap">
        <table className="cmp-tbl">
          <thead><tr><th>Sigla</th><th>Nome</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {cadastro.map((e) => (
              <tr key={e.id} className={e.ativo ? '' : 'inativa'}>
                <td><span className="est">{e.sigla}</span></td>
                <td>{e.nome}</td>
                <td>{e.ativo ? 'Ativa' : 'Desativada'}</td>
                <td className="r">
                  <span className="rowact">
                    <button type="button" className="fchip" disabled={salvando}
                      onClick={() => editar({ id: e.id, nome: e.nome, sigla: e.sigla })}>Editar</button>
                    <button type="button" className="fchip" disabled={salvando}
                      onClick={() => gravar({ id: e.id, nome: e.nome, sigla: e.sigla, ativo: !e.ativo })}>
                      {e.ativo ? 'Desativar' : 'Ativar'}
                    </button>
                  </span>
                </td>
              </tr>
            ))}
            {cadastro.length === 0 && (
              <tr><td className="cmp-empty" colSpan={4}>Ninguém cadastrado ainda.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
