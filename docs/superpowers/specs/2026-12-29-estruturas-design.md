# Estruturas com nome — design

Aprovado em 29/12/2026: cadastro + resultado por pessoa.

## Problema
O parser só reconhece `E<n>` no início da campanha. `[L] [APP.MKUKER] …` (Lucas) era lida
como site "L" e a campanha inteira era descartada pelo sync.

## Regra de reconhecimento (`src/lib/parser.js`)
O primeiro token da campanha é estrutura quando, nesta ordem:
1. é prefixo de site cadastrado → NÃO é estrutura;
2. é `E<n>` → estrutura (como sempre foi);
3. é sigla cadastrada em `estruturas` (ativa ou não) → estrutura;
4. tem 1–6 letras/números e o colchete seguinte é site cadastrado → estrutura sem cadastro.

A regra 4 garante que uma sigla nova não some com o gasto antes do cadastro.
O parser guarda siglas/sites em memória; `src/lib/estruturas.js` carrega do banco (cache 60s).
Se a tabela falhar, as regras 1, 2 e 4 continuam valendo.

## Dados
`estruturas(id, nome, sigla única maiúscula, ativo, created_at)`. Sigla: 1–6 letras/números,
não pode ser igual a prefixo de site. Desativar não apaga histórico nem para o sync.

## API
- `GET /api/estruturas?since&until&domain` → `{ cadastro, resultado }`
- `POST /api/estruturas`, `PUT /api/estruturas/:id`
- `/api/dashboard` ganha `estrutura_nome`
- Tela `estruturas` no catálogo de permissões; respeita domínios permitidos.

Resultado = soma de `ads_consolidados` por estrutura (mesma base da aba Campanhas), ROI = lucro ÷ gasto.
Campanha renomeada conta inteira para o nome mais recente do período, nas duas telas.

## Tela (React `/app`)
Resultado por pessoa em tabela; cadastro com nome, sigla, editar e ativar/desativar; sigla sem
cadastro aparece marcada com atalho para cadastrar. Campanhas mostra o nome no filtro e na etiqueta.
