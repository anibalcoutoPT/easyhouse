# Prompts por etapa — reconstruir a EasyHouse igual ao protótipo

Como usar:
- Abrir o Claude Code na raiz do repositório (`claude`). Uma etapa por conversa (`/clear` entre etapas).
- Em cada etapa, pedir **primeiro o plano** e só depois "avança".
- Ter a correr noutros terminais: `pnpm db:start` (Docker aberto) e `pnpm dev:web`.
- No fim de cada etapa: testar com as contas de demonstração, `git commit`, `git push`, Pull Request, merge.

A referência de TODAS as etapas é `docs/08-ecras-do-prototipo.md` (mapa de ecrãs → função `V.…` no protótipo)
e o próprio `docs/easyhouse-prototipo.html`. Regra: **reproduzir fielmente** layout, textos, estados e interações
de cada função `V.…`; o que no protótipo é simulado em memória passa a ser real (Supabase, RLS, Storage, Stripe teste).

> Nota: nos `docs/01–07`, onde se lê `users`, aqui é a tabela `profiles`; onde se lê "Replit", aplica-se este monorepo.
> Áreas na BD: `build` (Construir) e `services` (Serviços). Papéis: `family, mediator, builder, inspector, admin` / `client, professional, admin`.

---

## Etapa 0 — Verificar as fundações
```
Lê o CLAUDE.md, todos os docs/ (sobretudo 08-ecras-do-prototipo.md) e percorre docs/easyhouse-prototipo.html
(CSS no <style>, funções V.*, houseSVG, roomsSVG, ROOMS, TABS, USERS0, SUPER_ONLY).
Corre pnpm db:reset, pnpm db:types, pnpm typecheck, pnpm test e pnpm supabase test db; corrige o que falhar.
Não acrescentes funcionalidades. No fim, resume em 10 linhas como vais organizar as rotas e componentes
para reproduzir os 38 ecrãs do documento 08.
```

## Etapa 1 — Sistema visual, layout e login (igual ao protótipo)
```
Objetivo: a web tem de ficar visualmente igual ao protótipo antes de qualquer funcionalidade.
1) Em apps/web/src/components/ui cria os componentes equivalentes ao CSS do protótipo: Button (.btn e variantes),
   Card (.card), Chip (.chip), Hero (.hero), Badge com contador, Modal, Toast, Tabs, Stat (KPI), Table do backoffice,
   EmptyState, Note. Usa os tokens de globals.css (já copiados do protótipo) e [data-area] para a cor da área.
2) Cria os componentes de ilustração HouseSvg (porta fiel de houseSVG(stages, big)) e RoomsSvg (porta fiel de
   roomsSVG(sel), clicável, com teclado e aria-pressed) e o logótipo (logoSVG).
3) Layout autenticado igual ao protótipo: rail de ícones com os separadores do papel (TABS) e badges;
   em <768px passa a barra inferior; topo com seletor de área Construir|Serviços com cadeado quando não há acesso
   (ecrã "sem acesso" + botão Pedir acesso que grava um pedido), idioma PT/EN, utilizador e linha de apoio.
4) Página /login igual ao ecrã de login do protótipo (marca, frase, casa completa, bloco "Criar conta"), com email +
   palavra-passe; em local/staging mostra também a lista das contas de demonstração (clique preenche o email).
4b) Registo em /registo, fiel a regHTML() (3 passos, RTYPES, campos por tipo, RDOCS) e ecrã de estado fiel a regStatus().
   Migração nova: account_requests (user_id, requested_type, area, requested_role, data jsonb, status
   pending|info|approved|rejected, admin_message, reject_reason, decided_by, decided_at) e account_documents
   (Storage privado, bucket "documentos-registo"). Cliente e Família recebem o papel na hora (trigger ou server action);
   Profissional, Construtor e Fiscal ficam sem papel até aprovação. RLS: o utilizador vê só o seu pedido;
   admin da área vê os da área; Direção vê todos. Emails: pedido recebido, pedido de informação, aprovado, recusado.
5) Depois do login, redirecionar para o primeiro separador do papel (ex.: cliente → /servicos/cliente/procurar).
Todos os textos via packages/i18n (pt e en: copia as traduções de I18N.en/RX do protótipo).
Testa a 390px e a 1280px, claro e escuro. Diz-me que URLs abrir para comparar lado a lado com o protótipo.
```

## Etapa 2 — Serviços: cliente e profissional (fluxo 1 do doc 08)
```
Implementa os ecrãs de Serviços do doc 08 (cliente: procurar, urgencia, servicos, orcamentos, manutencao;
profissional: agenda, pedidos, perfil, ganhos), cada um fiel à sua função V.serv_* no protótipo.
1) Migração nova com as tabelas de Serviços de docs/03-modelo-dados.md (professionals, service_offers,
   availability_slots, bookings, service_reviews, service_quote_requests, service_proposals, complaints,
   maintenance_items) + catálogos: profissões, divisões e problemas (copiar ROOMS), SERVS e preços de exemplo.
   RLS segundo docs/02-acessos.md com has_role/is_area_admin. Seed com os profissionais de exemplo do protótipo.
2) Estados da marcação: requested → confirmed → on_the_way → done → paid → reviewed (+ cancelled, disputed).
   Atualização em tempo real entre cliente e profissional (Supabase Realtime).
3) Pagamento: Stripe Connect em modo teste com splitServicePayment (@easyhouse/shared); "Confirmar e libertar
   pagamento" só depois de "Trabalho concluído". Garantia de 30 dias ("Usar a garantia" cria complaint).
4) Testes pgTAP para cada regra de acesso nova e um teste E2E (Playwright) do fluxo 1 completo.
```

## Etapa 3 — Backoffice Serviços, Direção e acessos (fluxos 2 e 6)
```
Implementa /admin/servicos/(novas-contas|verificacao|reclamacoes|metricas), /admin/construir/novas-contas,
/admin/direcao/receita-servicos e /admin/acessos, fiéis a V.*_admin_registos, V.serv_admin_* e V.casa_admin_acessos.
Novas contas: checklist por tipo (RCHK), escolher o papel a atribuir, Aprovar (dá o papel em user_area_roles),
Pedir informação (mensagem + email, estado info), Recusar (motivo + email); tudo em audit_log; fluxos 7 e 8 do doc 08.
Receita e acessos só para Direção (SUPER_ONLY).
Acessos: seletor por área, "Entrar como" (só local/staging, via service role no servidor e com audit_log),
pedidos de acesso pendentes, bloco "Como testar". Receita lê bookings pagos + hipóteses editáveis (tabela settings).
Toda a ação de admin escreve em audit_log. Testes E2E dos fluxos 2, 6, 7 e 8.
```

## Etapa 4 — Construir: construtores, simulador e orçamentos (fluxo 3)
```
Implementa família (inicio, construtores, simulador, orcamentos, documentos) e construtor (painel, pedidos,
perfil, ofertas-eco), fiéis a V.casa_familia_* e V.casa_construtor_*.
Migração: builders, builder_documents, portfolio_works, eco_offers, quote_requests, quotes, quote_lines
(20 capítulos fixos com chaves), families, family_members, family_tasks, family_documents (Storage privado).
Simulador com as soluções e apoios do protótipo (valores de exemplo em settings/seed).
"Análise rápida do assistente" pode ser, nesta etapa, uma regra determinística igual à do protótipo.
Teste E2E do fluxo 3.
```

## Etapa 5 — Casa Garantida, fiscal e mediadora (fluxos 4 e 5)
```
Implementa familia/obra, familia/mediadora, fiscal (vistorias, relatorios), mediadora (familias, mensagens, agenda)
e o bloco Casa Garantida do painel do construtor, fiéis às funções V.* correspondentes.
Migração: projects, project_stages (7 etapas), inspections, escrow_movements (SIMULADO), family_messages,
appointments, support_cases. Fluxo: Pedir vistoria → fiscal Aprovar etapa / Pedir correções → etapa paga
(stageFees, mediationFee) → HouseSvg da família avança → mensagem automática → receita.
SOS Obra (SLA 4 h / 48 h). Mensagens em tempo real. Testes E2E dos fluxos 4 e 5.
```

## Etapa 6 — Backoffice Construir e Receita Construir
```
Implementa /admin/construir/(verificacao|eco|casos|moderacao|metricas) e /admin/direcao/receita-construir,
fiéis a V.casa_admin_*. Verificação com checklist (IMPIC, seguro, NIF, chamada) e SLA; ECO/ECO+; casos;
moderação de avaliações; métricas por distrito; receita por obra e por mediadora.
```

## Etapa 7 — App iOS e Android (Expo)
```
Em apps/mobile, implementa os ecrãs marcados ✓ na coluna App do doc 08, com o mesmo visual do protótipo
(cores, tipografia, cartões) adaptado a mobile: barra inferior com os separadores do papel, seletor de área com
cadeado, HouseSvg e RoomsSvg com react-native-svg. Mesmo Supabase (anon/publishable + RLS), mesmas traduções,
mesmos tipos. Pagamentos com @stripe/stripe-react-native usando a API da web (EXPO_PUBLIC_API_URL).
Notificações push (expo-notifications) para: marcação aceite, profissional a caminho, etapa aprovada, nova mensagem.
Explica como testar no Expo Go e como publicar com eas update --channel preview.
```

## Etapa 8 — Assistente IA
```
Cria /api/assistant (route handler, região fra1) com AI_API_KEY só no servidor. Responde só com dados que o
utilizador pode ver (cliente Supabase do utilizador, RLS). Ecrã familia/assistente igual ao protótipo, com
"Passar à Helena" (cria support_case e mensagem à mediadora). Substitui a "Análise rápida" da Etapa 4 por IA.
```

## Etapa 9 — Preparar o piloto
```
Revê a checklist do piloto no LEIA-ME e o doc 08 §5: corre todos os testes E2E, verifica RLS em todas as tabelas,
Sentry, páginas de privacidade/termos PT/EN, apagar conta na app, emails do domínio, backups. Lista o que falta.
```
