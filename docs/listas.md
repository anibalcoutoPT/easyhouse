# Listas geridas na base de dados

Todas as listas de escolha da plataforma (ofícios, tipologias, etapas da Casa Garantida, categorias de serviço,
distritos, concelhos…) vivem na base de dados e geram-se no backoffice, em **Listas**
(`/admin/construir/listas` e `/admin/servicos/listas`). Cada admin vê as listas que gere; a Direção vê todas.

Ficam no código só os **enums** de regras legais ou técnicas: tipo de contrato, tipo de oferta, papéis das contas,
estados de pagamento e de verificação.

## Onde está cada coisa

| O quê | Onde |
|---|---|
| Tabelas `catalog_lists`, `catalog_items`, `catalog_suggestions`, `districts`, `municipalities` | `supabase/migrations/20261213100000_catalog.sql` |
| Funções do backoffice (`catalog_set_active`, `catalog_admin_lists`) | `supabase/migrations/20261228100000_catalog_admin.sql` |
| Concelhos oficiais (CAOP2025, DGT) | `supabase/seed/concelhos.csv` |
| Leitura partilhada (web e app) | `packages/shared/src/catalog.ts` (`createCatalog`, `cat.label`, `cat.items`, `cat.keys`, `cat.districts`) |
| Web | `apps/web/src/lib/catalog.ts` (servidor, `await getCatalog()`) e `apps/web/src/lib/catalog-client.tsx` (`useCatalog()`) |
| App | `apps/mobile/lib/catalog.tsx` (`useCatalog()`, cache no AsyncStorage) |
| Ecrã "Listas" | `apps/web/src/components/admin/lists/`, ações em `apps/web/src/app/admin/listas-actions.ts` |
| Testes | `supabase/tests/catalog.test.sql`, `supabase/tests/catalog_admin.test.sql`, `packages/shared/src/catalog.test.ts`, `packages/shared/src/no-fixed-lists.test.ts` |

A web e a app leem tudo numa chamada (`catalog_snapshot()`) e guardam-no em cache **10 minutos**. Depois de uma
alteração no backoffice, a cache da web é limpa logo (`invalidateCatalog()`); a app vê a mudança no máximo
10 minutos depois (ou quando volta a abrir).

## Os três tipos de lista

- **Editável**: acrescenta, muda o nome, ordena, desativa. Um item **em uso nunca se apaga**, só se desativa.
- **Com regras** (mexe em dinheiro ou contratos): cada alteração pede confirmação e um **motivo**, que vai para o
  `audit_log` com o antes e o depois. A alteração **só vale para registos novos**: os registos guardam uma cópia dos
  valores (ex.: `project_stages.pct`, `inspections.checklist_keys`, `reviews.scores`, `quote_requests.budget_*`).
  As etapas da Casa Garantida têm de somar 100 % (`sum_rule`).
- **Importada** (distritos e concelhos): só de leitura. A Direção usa **Importar nova versão** (CSV da CAOP →
  pré-visualização das diferenças → aplicar). Nunca se apaga nada: o que deixa de vir fica inativo.

Cada item tem: `key` estável (slug, nunca muda), nome em pt-PT obrigatório (`labels`), as outras línguas opcionais
(se faltarem, aparece o pt-PT), ordem, ativo/inativo e, se a lista os definir, campos extra (`extra`, validados
pela BD contra `catalog_lists.extra_fields`), sinónimos e item-pai.

## Como adicionar uma lista nova (3 passos)

1. **Migração** (`pnpm db:new <nome>`): um `insert into public.catalog_lists` com `key`, `area`, `name_pt`,
   `description_pt`, `kind` (`editable`, `rules` ou `imported`), `owner_role` (`superadmin`, `build_admin` ou
   `services_admin`), `extra_fields` se precisar de campos próprios, e `used_by` com as colunas `tabela.coluna` que
   vão guardar a `key`. Depois, os itens iniciais em `public.catalog_items` (nome pt-PT obrigatório). Para uma
   coluna de texto que guarda a key, acrescente o trigger de validação:
   ```sql
   create trigger minha_tabela_minha_coluna_catalog before insert or update of minha_coluna on public.minha_tabela
     for each row execute function public.catalog_check_column('minha_lista', 'minha_coluna');
   ```
   (Tabelas novas podem usar FK composta `(list_key, item_id)` para `catalog_items (list_key, id)`.)
   Corra `pnpm db:reset` e `pnpm db:types`.
2. **Código**: leia a lista com `cat.items("minha_lista")` / `cat.label("minha_lista", key)`. Na web, servidor:
   `const cat = await getCatalog()`; cliente e app: `const cat = useCatalog()`. **Não** escreva arrays fixos
   nem chaves `t("minha_lista.<key>")` em `packages/i18n`: os nomes vivem em `catalog_items.labels`.
3. **Testes**: acrescente a lista e os seus identificadores antigos (se havia um array) a
   `packages/shared/src/no-fixed-lists.test.ts`, e um teste pgTAP se a lista tiver regras próprias.

A lista aparece sozinha no ecrã **Listas** de quem a gere.
