# Prompts por fase — Plano B (Claude Code / Cursor)

Cola um prompt de cada vez. Antes de passar à fase seguinte: testa, faz commit e push (a Vercel cria a pré-visualização).
Os critérios de cada fase estão em `docs/04-funcionalidades-mvp.md`.

> Nota: nos `docs/`, onde se lê `users`, neste repositório é a tabela `profiles` (ligada a `auth.users` do Supabase). Onde se lê "Replit", aplica-se este monorepo.

---

## Fase 0 — Verificar as fundações (já incluídas no kit)
> Lê o CLAUDE.md e todos os ficheiros em `docs/`. Revê o que já existe (migração `supabase/migrations/20261201000000_foundation.sql`, `seed.sql`, `apps/web`, `apps/mobile`, `packages/*`). Corre `pnpm db:reset`, `pnpm db:types`, `pnpm typecheck` e `pnpm test`, corrige o que falhar e diz-me como entrar com cada conta de demonstração na web e na app. Não acrescentes funcionalidades de negócio.

## Fase 1 — Serviços (cliente e profissional)
> Implementa a área Serviços: critérios 1 a 10 de `docs/04-funcionalidades-mvp.md`.
> 1) Nova migração com as tabelas de Serviços de `docs/03-modelo-dados.md` (professionals, professional_members, professional_documents, service_offers, availability_slots, bookings, service_reviews, service_quote_requests, service_quote_request_targets, service_proposals, complaints, maintenance_items), com RLS segundo `docs/02-acessos.md` usando `has_role` e `is_area_admin`, e seed dos catálogos (12 profissões, 7 divisões e problemas, urgências) com chaves de tradução.
> 2) Web (`apps/web/src/app/servicos`): pesquisa pública por zona e categoria, perfil do profissional, marcação, estados (requested → confirmed → on_the_way → done → paid), avaliação, área "os meus pedidos" e área do profissional. Casa em corte em SVG como componente reutilizável (ver protótipo).
> 3) Pagamentos Stripe Connect em modo teste: onboarding Express do profissional, checkout com `application_fee_amount` calculado por `splitServicePayment` de `@easyhouse/shared`, webhook em `/api/stripe/webhook` a marcar `paid` e a escrever em `audit_log`.
> 4) Testes pgTAP de acesso em `supabase/tests` para cada linha de Serviços da matriz. Todas as chaves novas em pt.json e en.json.

## Fase 2 — Backoffice de Serviços (`/admin/servicos`)
> Implementa o backoffice de Serviços em `apps/web/src/app/admin/servicos` (critérios de administração de Serviços em `docs/04`): aprovar/suspender profissionais e documentos, lista de marcações com filtros e exportação CSV, reclamações e garantias, avaliações a moderar, comissões e planos (Pro 29 €/mês, Casa Tranquila 7 €/mês). Usa tabelas com filtros e paginação no servidor (podes usar shadcn/ui + TanStack Table). Toda a ação escreve em `audit_log`. Verificação de papel no servidor em cada página e em cada server action.

## Fase 3 — Construir: construtores, simulador e orçamentos
> Implementa a Fase 3 de `docs/07-plano-de-construcao.md` neste monorepo: migração com builders, builder_members, builder_documents, portfolio_works, eco_offers, quote_requests, quotes, quote_lines (20 capítulos fixos por chave), RLS, e as páginas em `apps/web/src/app/construir` (lista e perfil de construtores, categoria ECO, simulador por região e acabamento, pedido de orçamento, orçamento normalizado e comparação).

## Fase 4 — Família e mediadora
> Implementa a Fase 4 de `docs/07`: families, family_members, family_tasks, family_messages, appointments, family_documents, com RLS (família vê a sua, mediadora vê as das suas famílias). Percurso de 6 fases, tarefas, mensagens, marcações e documentos (Supabase Storage, bucket privado).

## Fase 5 — Casa Garantida, fiscal e SOS Obra
> Implementa a Fase 5 de `docs/07`: projects, project_stages (7 etapas), inspections, escrow_movements (SIMULADO), support_cases. Fluxo: etapa em curso → pedido de vistoria → fiscal aprova ou pede correções → pagamento da etapa (simulado) com `stageFees` e `mediationFee` de `@easyhouse/shared`. SOS Obra com SLA. Tudo em `audit_log`.

## Fase 6 — Backoffice Construir e Direção
> Implementa `/admin/construir` (validação de construtores e documentos, ofertas ECO, obras, vistorias, casos SOS) e `/admin/direcao` + `/admin/acessos` (editar papéis por área via server action com cliente do utilizador — o RLS e os triggers já impedem alterar os próprios acessos —, receita por área, editar a tabela `settings`, consultar `audit_log`).

## Fase 7 — App iOS e Android (`apps/mobile`)
> Na app Expo (expo-router), com o mesmo Supabase, as mesmas traduções e os mesmos tipos: ecrãs de login, escolher área (com cadeado), pesquisar profissionais, perfil, pedir serviço, os meus pedidos, pagamento (Stripe React Native, com PaymentIntent criado em `EXPO_PUBLIC_API_URL/api/stripe/...` na Vercel), avaliação, a minha obra (linha das 7 etapas), mensagens e perfil. Sem chaves secretas na app. Testa no Expo Go e explica como fazer `eas update --channel preview`.

## Fase 8 — Assistente de IA
> Cria `/api/assistant` (route handler na Vercel, região fra1) que usa `AI_API_KEY` só no servidor. O assistente responde com base apenas nos dados que o utilizador pode ver (consultas com o cliente do utilizador, respeitando o RLS). Widget na web e ecrã na app.

## Fase 9 — Preparar o piloto
> Revê a checklist do piloto no LEIA-ME: RLS em todas as tabelas com testes, Sentry na web e na app, emails do domínio, páginas de privacidade e termos em PT/EN, opção de apagar conta na app, backups. Lista o que falta.
