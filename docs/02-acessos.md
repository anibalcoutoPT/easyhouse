# 02 — Utilizadores, papéis e acessos

## Modelo
- Uma pessoa = um `user`.
- Acesso por área através de `user_area_roles (user_id, area, role)` — no máximo um papel por área.
  - `area`: `build` (Construir) | `services` (Serviços)
  - `role` em build: `family`, `mediator`, `builder`, `inspector`, `admin`, `site_worker` (equipa de obra; `crew_members.lead` = encarregado)
  - `role` em services: `client`, `professional`, `admin`
- `users.is_superadmin` (Direção): gere acessos, vê receita e configuração.
- Utilizadores de empresa (construtor, profissional) ligam-se à respetiva entidade (`builder_members`, `professional_id`).
- A equipa de obra entra com o código do construtor (ex.: RIB-4821) e um PIN de 6 dígitos; a conta técnica (`w-<id>@equipa.easyhouse.invalid`) é criada pelo servidor (service role) a pedido de um gestor do construtor.
- Sem papel numa área → a área aparece bloqueada (cadeado) com explicação; clientes de Serviços veem "Quero uma mediadora".

## Matriz de acessos (o backend tem de impor isto em todas as rotas)

| Recurso | Família | Mediadora | Construtor | Fiscal | Admin Construir | Cliente | Profissional | Admin Serviços | Direção |
|---|---|---|---|---|---|---|---|---|---|
| Construtores ativos (lista/perfil) | ler | ler | o seu perfil: editar | ler | tudo | — | — | — | ler |
| Pedidos de orçamento (obra) | os seus | das suas famílias | dirigidos a si | — | tudo | — | — | — | ler |
| Orçamentos | os seus | das suas famílias | os seus | — | tudo | — | — | — | ler |
| Família: tarefas, mensagens, marcações, documentos | a sua | das suas famílias | — | — | ler | — | — | — | ler |
| Obra Casa Garantida, etapas | a sua | das suas famílias | as suas obras | obras atribuídas | tudo | — | — | — | ler |
| Vistorias | ler as suas | ler | ler as suas, pedir | criar/aprovar nas atribuídas | tudo | — | — | — | ler |
| Ofertas ECO | ler | ler | as suas: criar | — | validar | — | — | — | ler |
| Profissionais ativos | — | — | — | — | — | ler | o seu: editar | tudo | ler |
| Marcações (serviços) | — | — | — | — | — | as suas | as suas | tudo | ler |
| Pedidos de orçamento (serviços) e propostas | — | — | — | — | — | os seus | dirigidos a si | tudo | ler |
| Avaliações | escrever nas suas obras | — | responder | — | moderar | escrever nas suas marcações | responder | moderar | ler |
| Casos de apoio / reclamações | criar | ver das suas famílias | — | — | gerir (Construir) | criar | — | gerir (Serviços) | ler |
| Utilizadores e acessos | — | — | — | — | — | — | — | — | gerir |
| Receita e configuração | — | — | — | — | — | — | — | — | gerir |

### Gestão da obra e Plano Pro

| Recurso | Família | Mediadora | Construtor | Fiscal | Equipa de obra | Admin Construir | Direção |
|---|---|---|---|---|---|---|---|
| Custos: despesas, faturas, plano de custos, custo/hora, orçamentado vs real, Recebido/Gasto | — | — | as suas obras | — | — | — | — |
| Presenças, fotos, faltas de material, problemas | — | — | ler, marcar visto/resolvido | — | as suas, na obra associada | — | — |
| Diário da obra | partilhado | partilhado | escrever | partilhado | — | — | — |
| Fotos do diário / trabalhos a mais | as partilhadas | as partilhadas | todas | as partilhadas | as suas | — | — |
| Trabalhos a mais | ler enviados, **aprovar/recusar** | ler enviados | criar e enviar | ler enviados | — | — | — |
| Obras externas (Pro) | — | — | as suas | — | a associada (sem valores) | — | — |
| Indicadores da obra (atraso, desvio %, semáforo) | — | — | as suas | — | — | todas as EasyHouse | todas as EasyHouse |
| Subscrição Pro | — | — | a sua | — | — | — | todas + receita |

Notas: o plano Gratuito limita a 2 obras ativas e 3 pessoas (as obras a mais ficam só de leitura, nada se perde);
`is_builder_pro` decide no servidor e na BD. Testes: `supabase/tests/site_management.test.sql`.

Regras extra:
- Ninguém altera os próprios acessos.
- Toda a alteração de acessos, aprovação, pagamento ou decisão de moderação fica em `audit_log` (quem, quando, o quê, antes/depois).
- "Entrar como" (impersonation) só para Direção e apenas em ambiente de desenvolvimento/demonstração.

## Contas de demonstração (seed, só em desenvolvimento)
| Pessoa | Construir | Serviços | Direção |
|---|---|---|---|
| Ana Costa | family | client | não |
| Carla Mendes | — | client | não |
| Helena Duarte | mediator | — | não |
| Paulo Ribeiro (Ribeiro & Filhos, Pro em teste, código RIB-4821) | builder | — | não |
| Rui Pereira (encarregado, PIN 482915) e Tiago Marques (PIN 123456) | site_worker | — | não |
| Nuno Pires (Porto Steel Homes, Gratuito no limite, POR-3307) | builder | — | não |
| Sofia Matos | inspector | — | não |
| Miguel Santos | — | professional | não |
| João Faria | admin | — | não |
| Marta Lopes | — | admin | não |
| Inês Carvalho | admin | admin | sim |

## Testes obrigatórios
Para cada linha da matriz: um teste que confirma o acesso permitido e um que confirma o bloqueio (403) para um papel sem acesso, e um teste de que um utilizador não vê dados de outro utilizador com o mesmo papel.
