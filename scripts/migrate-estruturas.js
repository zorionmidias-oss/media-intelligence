'use strict';
/*
 * Cria a tabela estruturas (quem gerencia a campanha ↔ sigla no início do nome). Idempotente.
 * Uso: $env:DOTENV_CONFIG_PATH='.env.local'; node -r dotenv/config scripts/migrate-estruturas.js
 */
const { Client } = require('pg');

const SQL = `
create table if not exists estruturas (
  id          serial      primary key,
  nome        text        not null,
  sigla       text        not null unique check (sigla ~ '^[A-Z0-9]{1,6}$'),
  ativo       boolean     not null default true,
  created_at  timestamptz not null default now()
);
-- Login da pessoa no dash (tela Ranking: "sua posição"). Um login = uma pessoa.
alter table estruturas add column if not exists usuario_id integer unique references usuarios(id) on delete set null;
alter table estruturas enable row level security;  -- só o servidor (service role) acessa
comment on table estruturas is 'Sigla no início do nome da campanha Meta → pessoa/estrutura responsável.';
notify pgrst, 'reload schema';
`;

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  await c.query(SQL);
  const r = await c.query('select count(*)::int n from estruturas');
  console.log('estruturas pronta. linhas atuais:', r.rows[0].n);
  await c.end();
})().catch(e => { console.error('FALHOU:', e.message); process.exit(1); });
