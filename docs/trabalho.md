# Trabalho (área `work`)

Encontrar trabalho na construção e contratar com regras claras: quem procura trabalho cria um CV simples
(10 línguas), as empresas e quem trabalha por conta própria publicam ofertas **depois de verificados** pela
EasyHouse, e o contacto só é partilhado quando o trabalhador aceita.

- Web: `/trabalho` (entrada), `/trabalho/comecar` (registo do trabalhador), `/trabalho/procuro/*` (quem procura),
  `/trabalho/empresa` e `/trabalho/recrutar/*` (quem contrata), `/admin/construir/trabalho` (backoffice).
- App: `apps/mobile/app/trabalho/*` (só o lado de quem procura trabalho).
- Línguas: o lado do trabalhador em pt-PT, en, es, fr, ro, uk, hi, ne, bn e pt-BR (`packages/i18n/src/partial`,
  com recurso a pt-PT). A web das empresas e o backoffice só em pt-PT e en. As notas das ofertas não são traduzidas.

## Regras

**Papéis e perfis.** `user_area_roles` tem um papel por área: `worker`, `self_employed` ou `business`. Os acessos
dependem do perfil: quem tem CV usa "Procuro" e quem tem perfil profissional usa "Recrutar". Quem tem os dois vê o
seletor "Estou a usar como…". O papel é sincronizado pela BD (`work_sync_role`). Ninguém muda os próprios acessos.
A única exceção é este gatilho, controlado pela GUC `easyhouse.work_role_sync`.

**Verificação.** Um perfil profissional começa "Em verificação". A administração de Construir ou a Direção
confirma três pontos e cada decisão fica em `audit_log`:
1. o NIF/NIPC confere com a denominação;
2. a habilitação IMPIC é válida e adequada;
3. a apólice de acidentes de trabalho é válida.

Para Verificar é preciso confirmar os três. Rejeitar e Suspender pedem uma nota. A verificação vale
`verification_months` meses (por defeito 6). Mudar a identificação, o IMPIC ou o seguro volta a pôr o perfil em
verificação. A apólice fica no bucket privado `trabalho-docs`, que só o dono e a administração leem.

**Ofertas.**
- Emprego: salário bruto mensal obrigatório, nunca abaixo de `min_wage_monthly_cents`. O mínimo é verificado
  quando a oferta é criada ou o salário muda, por isso mudar o mínimo só afeta ofertas novas ou alteradas.
- Subempreitada: só para quem trabalha por conta própria com IMPIC e verificação em dia.
- Palavras proibidas (lista "Palavras proibidas": dinheiro, documentos, nacionalidade, idade…) mandam a oferta
  para revisão; a administração publica-a ou recusa-a com um motivo.
- Plano grátis: 1 oferta ativa. Plano Pro: até 10 ofertas e "Procurar pessoas". O Pro vem do plano de construtor
  do dono (`builder_members` + `is_builder_pro`).
- Convites: até `work_invites_per_day` (20) por dia, contados na BD. O convite mostra a denominação, o NIPC e o
  IMPIC da empresa.

**Contacto e contratação.**
1. O trabalhador mostra interesse, ou a empresa convida.
2. A empresa vê o cartão sem contactos e carrega em "Quero falar".
3. O trabalhador decide se partilha o telemóvel.
4. A empresa marca "Contratado" ou "Não avançou".
5. O trabalhador confirma que começou.

Com as duas confirmações, e se a empresa tiver gestão de obra, "Juntar à equipa da obra" cria `crew_members`
com a **conta do próprio trabalhador** (nunca uma conta técnica), dá-lhe o papel `site_worker` em Construir e
escreve em `audit_log`.

**Privacidade.**
- A empresa só vê o CV, e apenas pelas funções `work_*`: nome curto, ofícios, zona, anos e recomendações. Nunca
  lê as tabelas, a conta nem os dados de outros papéis.
- A própria oferta nunca aparece a quem a publicou como trabalhador.
- O trabalhador pode descarregar os seus dados (`work_my_data`) e apagar o CV (`work_delete_my_data`); a conta
  continua a existir.
- O CSV do IEFP não leva dados das pessoas contratadas.

**Tarefas diárias (pg_cron).**
- `work-daily-digest` (08:00): resumo das ofertas novas, no máximo um por dia.
- `work-daily-maintenance` (03:30), função `work_daily_maintenance()`:
  1. as verificações fora de prazo expiram e as ofertas dessas empresas ficam em pausa;
  2. aviso 30 dias antes de uma verificação expirar (uma vez por verificação);
  3. CV sem uso há 24 meses: aviso, e 30 dias depois, se continuar sem uso, o CV é apagado. Só os dados de
     trabalhador; a conta fica e o apagamento fica em `audit_log`. Os ficheiros vão para `work_file_cleanup` e o
     backoffice apaga-os do Storage (service role, só no servidor);
  4. as ofertas com início há mais de 60 dias são fechadas.

## Tabelas
| Tabela | Para quê |
|---|---|
| `worker_profiles`, `worker_trades`, `worker_areas`, `worker_photos` | CV: ofícios e anos, concelhos (ou distrito inteiro), fotos de trabalhos |
| `business_profiles` | Perfil profissional (empresa ou por conta própria), IMPIC, seguro, estado da verificação |
| `job_offers`, `job_offer_trades`, `job_offer_includes` | Ofertas, ofícios e o que inclui (alojamento, refeições…) |
| `job_responses` | Interesse ou convite, contacto, contratação e confirmação |
| `work_references` | Recomendações entre quem trabalhou junto |
| `reports` | Denúncias de ofertas e perfis |
| `work_file_cleanup` | Ficheiros a apagar do Storage depois de apagar um CV inativo |

Configuração em `settings`: `min_wage_monthly_cents`, `verification_months`, `work_free_max_offers`,
`work_pro_max_offers` e `work_invites_per_day`. Os dois primeiros mudam-se no backoffice, com motivo e registo.
As listas (ofícios, requisitos, palavras proibidas, motivos de denúncia) estão em `catalog_items`, no backoffice
"Listas".

Migrações:
- `20261229100000_work.sql`: base;
- `20261229200000_work_worker.sql`: lado de quem procura;
- `20261230100000_work_business.sql`: Recrutar;
- `20261230200000_work_admin.sql`: backoffice e tarefas diárias.

## Como testar
- Base de dados: `pnpm db:reset` e depois `pnpm exec supabase test db`. Os testes estão em
  `supabase/tests/work*.test.sql`.
- Web: `cd apps/web && pnpm exec playwright test e2e/trabalho-procuro.spec.ts e2e/trabalho-recrutar.spec.ts e2e/trabalho-admin.spec.ts`.
  Antes de repetir, faça `pnpm db:reset`: os testes criam ofertas e respostas.
- À mão (password `Demo1234!`):
  1. `andrei@demo.easyhouse.pt` (trabalhador): Ofertas para mim → Tenho interesse.
  2. `paulo@demo.easyhouse.pt` (Ribeiro & Filhos, Pro): Recrutar → oferta → Quero falar.
  3. Andrei: Candidaturas → partilhar o número.
  4. Paulo: vê o número → Contratado.
  5. Andrei confirma → Paulo: Juntar à equipa da obra.
  6. `rogerio@demo.easyhouse.pt`: não publica enquanto está em verificação.
  7. `joao@demo.easyhouse.pt`: Backoffice → Construir → Trabalho → checklist → Verificar. Depois o Rogério já
     publica.
  8. `miguel@demo.easyhouse.pt` tem CV e perfil por conta própria: vê o seletor "Estou a usar como…" e o filtro
     Emprego / Subempreitada.

## Fica para depois
- Conversa (chat) entre empresa e trabalhador dentro da plataforma.
- Mapa das ofertas e da zona de trabalho.
- Tradução automática das notas das ofertas.
- Avaliações detalhadas (hoje só há recomendações "trabalharia outra vez").
- Lado de quem contrata na app (hoje só na web).
- Campos oficiais do relatório IEFP: confirmar com o IEFP. Se pedirem dados das pessoas contratadas, é preciso
  primeiro o consentimento de cada uma (RGPD).
