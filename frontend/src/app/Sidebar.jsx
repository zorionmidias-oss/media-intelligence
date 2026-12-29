// Sidebar do shell — Black & Menta. Ordem fixa: 8 telas, sem "Países".
// Ícones inline no estilo do protótipo (16x16, stroke) para consistência visual entre eles.
const NAV = [
  {
    id: 'overview',
    label: 'Visão geral',
    icon: <path d="M3 8l5-5 5 5v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />,
  },
  {
    id: 'campanhas',
    label: 'Campanhas',
    icon: (
      <>
        <circle cx="8" cy="8" r="6" />
        <circle cx="8" cy="8" r="2" />
      </>
    ),
  },
  {
    id: 'estruturas',
    label: 'Estruturas',
    icon: (
      <>
        <circle cx="6" cy="5.5" r="2.3" />
        <path d="M1.8 13c0-2.3 1.8-3.7 4.2-3.7s4.2 1.4 4.2 3.7M10.5 3.6a2.3 2.3 0 0 1 0 3.9M12 9.7c1.4.5 2.2 1.7 2.2 3.3" />
      </>
    ),
  },
  {
    id: 'ranking',
    label: 'Ranking',
    icon: <path d="M4.5 2.5h7V6a3.5 3.5 0 0 1-7 0zM4.5 3.5H2v.7A2.4 2.4 0 0 0 4.6 6.6M11.5 3.5H14v.7a2.4 2.4 0 0 1-2.6 2.4M8 9.5v3.8M5.5 13.3h5" />,
  },
  {
    id: 'gam',
    label: 'Relatório GAM',
    icon: <path d="M2 13h3v-3H2zM6.5 13h3V6h-3zM11 13h3V3h-3z" />,
  },
  {
    id: 'contas',
    label: 'Contas',
    icon: (
      <>
        <rect x="2" y="4" width="12" height="9" rx="1.5" />
        <path d="M2 7h12" />
      </>
    ),
  },
  {
    id: 'acessos',
    label: 'Acessos',
    icon: (
      <>
        <circle cx="8" cy="5.5" r="2.5" />
        <path d="M3 13c0-2.5 2.2-4 5-4s5 1.5 5 4" />
      </>
    ),
  },
  {
    id: 'dominios',
    label: 'Domínios',
    icon: (
      <>
        <circle cx="8" cy="8" r="6" />
        <path d="M2.2 8h11.6M8 2.2c2.4 2.4 2.4 9.2 0 11.6M8 2.2c-2.4 2.4-2.4 9.2 0 11.6" />
      </>
    ),
  },
];

export default function Sidebar({ active, onNavigate }) {
  return (
    <aside className="side">
      <div className="brand">
        <span className="logo">2J</span>
        <div>
          <b>2Junior's</b>
          <small>Inteligência de Mídia</small>
        </div>
      </div>
      <nav>
        {NAV.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className={`nav ${active === id ? 'on' : ''}`}
            onClick={() => onNavigate?.(id)}
          >
            <svg viewBox="0 0 16 16">{icon}</svg>
            {label}
          </button>
        ))}
      </nav>
    </aside>
  );
}
