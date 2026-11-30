# 07 — Plano de construção (fases e textos para o Agent)

Colar um texto de cada vez no Agent. Só avançar quando a fase estiver testada.

---

## Fase 0 — Fundações
> Lê o `replit.md` e todos os ficheiros em `docs/`. Abre o protótipo `prototipo/easyhouse-prototipo.html` para perceber o estilo e o comportamento.
> Cria a base do projeto: web app fullstack em TypeScript, base de dados PostgreSQL com migrações, autenticação (email e Google), o modelo de utilizadores e acessos de `docs/02-acessos.md` (tabelas `users`, `user_area_roles`, `audit_log`, `settings`), middleware de autorização por área e papel, i18n PT/EN conforme `docs/05-ui-e-i18n.md`, o layout (barra de ícones, seletor de área com cadeado, idioma, utilizador, botão de ajuda) e os dados de demonstração das 9 contas. Ainda sem funcionalidades de negócio. Escreve os testes de acessos da base. No fim, explica como entrar com cada conta.

## Fase 1 — Serviços (cliente e profissional)
> Implementa a área Serviços: critérios 1 a 10 de `docs/04-funcionalidades-mvp.md`, com as tabelas de `docs/03-modelo-dados.md` e os catálogos (12 profissões, 7 divisões e problemas, urgências) como no protótipo. Inclui a casa em corte em SVG como componente reutilizável. Pagamentos com Stripe em modo de teste conforme `docs/06-pagamentos-e-integracoes.md`. Respeita a matriz de acessos e escreve os testes da fase.

## Fase 2 — Administração dos Serviços
> Implementa o critério 11 (verificação de profissionais, reclamações e garantia, métricas) e o registo em auditoria das decisões.

## Fase 3 — Construir: construtores, simulador e orçamentos
> Implementa os critérios 12, 13, 14 e 19: explorar construtores com mapa esquemático e comparação, perfis, simulador ECO, orçamentos normalizados de 20 capítulos e ofertas ECO.

## Fase 4 — Construir: família e mediadora
> Implementa os critérios 15 e 16: início da família (percurso, tarefas, marcações, resumo da obra), carteira da mediadora, tarefas, mensagens com contagem de não lidas, agenda e documentos.

## Fase 5 — Casa Garantida, fiscal e SOS
> Implementa os critérios 17 e 18: obra em 7 etapas, pedido de vistoria, checklist da fiscal, aprovação e correções, caução simulada, mensagens automáticas à família, SOS Obra. Inclui a "casa que se constrói" em SVG ligada às etapas pagas.

## Fase 6 — Admin Construir e Direção
> Implementa os critérios 20, 21 e 22: verificação de construtores, validação ECO, casos de apoio, moderação; utilizadores e acessos; receita com hipóteses editáveis em `settings`.

## Fase 7 — App móvel (Expo)
> Adiciona uma app móvel a este projeto, ligada ao mesmo backend. Ecrãs: cliente/família (procurar com casa em corte, marcar, os meus serviços, acompanhar a obra, mensagens com a mediadora, SOS), profissional (agenda, pedidos, a caminho/concluído, ganhos) e fiscal (vistorias com câmara e checklist). Mesmo i18n PT/EN e mesmas regras de acesso. Notificações push para mudanças de estado e mensagens.

## Fase 8 — Assistente IA
> Implementa o critério 23 com uma base de conhecimento própria, limite de gasto e passagem a uma pessoa.

## Fase 9 — Preparar o piloto
> Revê a segurança (acessos, validação, ficheiros), o RGPD (consentimento, exportar e apagar conta), desempenho e erros. Prepara a publicação na geografia Europe (EU) e a submissão da app ao TestFlight e ao teste interno do Google Play. Lista o que falta para passar o Stripe para modo real.

---

## Depois de cada fase, pedir sempre
> Faz um resumo do que mudou, corre todos os testes e mostra o resultado, e diz-me como testar à mão com as contas de demonstração.
