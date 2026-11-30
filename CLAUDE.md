# EasyHouse — instruções para a IA (Claude Code / Cursor)

Lê este ficheiro no início de cada sessão. Comunica comigo em **português de Portugal**; código, nomes de ficheiros, tabelas e variáveis em **inglês**.

## Produto
- Plataforma portuguesa com duas áreas (ver `docs/01-produto.md`):
  - **Construir** (`build`): construir casa nova com mediadora, construtores verificados, categoria ECO, Casa Garantida (pagamento por etapas, fiscal independente, SOS Obra).
  - **Serviços** (`services`): picheleiro, eletricista, carpinteiro… com pagamento protegido, garantia de 30 dias e avaliações.
- Referência visual: `docs/easyhouse-prototipo.html` (cores: cobalto #2343e8 Construir, coral #f2552c Serviços, menta #12a26b ECO; fontes Unbounded + Plus Jakarta Sans).

## Stack (não mudar sem me perguntar)
- Monorepo **pnpm + Turborepo**.
- `apps/web`: **Next.js** (App Router, TypeScript, Tailwind). Contém site público, área de cliente e **backoffice em `/admin`**.
- `apps/mobile`: **Expo** + **expo-router** (iOS e Android). Atualizações OTA com **EAS Update**.
- `packages/shared`: tipos da BD (`database.types.ts`, gerado), regras de acesso, cálculo de comissões, schemas zod.
- `packages/i18n`: `pt.json` e `en.json` — as MESMAS chaves na web e na app.
- Backend: **Supabase** (Postgres, Auth, Storage, Edge Functions), região Frankfurt.
- Pagamentos: **Stripe Connect** (modo teste até ao piloto). Rotas em `apps/web/src/app/api/stripe/*`.

## Regras obrigatórias
1. **Base de dados só por migrações** em `supabase/migrations/` (`pnpm db:new <nome>`). Nunca editar uma migração já aplicada; cria uma nova. Depois de cada migração: `pnpm db:reset` e `pnpm db:types`.
2. **RLS ligado em TODAS as tabelas.** Usa as funções `has_role(area, roles[])` e `is_superadmin()` da migração inicial. Matriz de acessos: `docs/02-acessos.md`.
3. **Backoffice**: todas as páginas em `/admin` verificam o papel **no servidor** (layout `apps/web/src/app/admin/layout.tsx`). Nunca confiar só no frontend.
4. **`SUPABASE_SERVICE_ROLE_KEY` só no servidor** (route handlers / server actions). Nunca em código cliente nem na app mobile.
5. Toda a alteração de acessos, aprovação, pagamento ou moderação escreve em `audit_log`.
6. **Nenhum texto visível escrito no código**: usar chaves de `packages/i18n` (PT-PT por defeito, EN). Ao criar uma chave, adiciona-a aos dois ficheiros.
7. Valores monetários em **cêntimos (integer)**. Taxas vêm da tabela `settings`.
8. Escrow da Casa Garantida é **simulado** no MVP (`escrow_movements`), sem reter dinheiro real.
9. Trabalhar por fases (`docs/07-plano-de-construcao.md` + `PROMPTS-PLANO-B.md`). No fim de cada tarefa: `pnpm lint`, `pnpm typecheck`, testes, e um resumo curto do que mudou e como testar.
10. Commits pequenos e com mensagem clara. Nunca guardar segredos no repositório.

## Comandos úteis
- `pnpm dev:web` — web em http://localhost:3000
- `pnpm dev:mobile` — app (QR code para o Expo Go)
- `pnpm db:start` / `pnpm db:reset` / `pnpm db:types`
- `cd apps/mobile && eas update --channel preview --message "..."`

## Contas de demonstração (só local/staging)
Password de todas: `Demo1234!` — ver `supabase/seed.sql`.
