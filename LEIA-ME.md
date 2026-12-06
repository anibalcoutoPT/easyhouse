# EasyHouse — Plano B: código próprio na Vercel

**Onde fica cada peça:**

| Peça | Onde corre | Como se publica |
|---|---|---|
| Site público + área de cliente + **backoffice `/admin`** + API (`/api/...`) | **Vercel** (região Frankfurt, `fra1`) | `git push` → deploy automático |
| Base de dados, login, ficheiros | **Supabase** (Frankfurt) | migrações em `supabase/migrations` |
| App iOS e Android | **App Store / Google Play** via **Expo (EAS)** | `eas build` + `eas submit`; correções com `eas update` (OTA) |
| Código | **GitHub** (privado) | — |

A app não é alojada na Vercel (as apps nativas vão para as lojas), mas fala com a API que está na Vercel e com o mesmo Supabase.

---

> **Já tem uma versão a funcionar e quer reconstruir tudo igual ao protótipo?** Siga o `RECOMECAR.md`.
> O mapa de todos os ecrãs está em `docs/08-ecras-do-prototipo.md` e os prompts por etapa em `PROMPTS-PLANO-B.md`.

## 0. O que vem neste kit

```text
easyhouse/
├─ apps/
│  ├─ web/                    Next.js → Vercel
│  │  ├─ vercel.json          região fra1 + comandos de build do monorepo
│  │  ├─ .env.example         variáveis a copiar para .env.local
│  │  └─ src/
│  │     ├─ middleware.ts     sessão + proteção de rotas privadas
│  │     ├─ lib/              clientes Supabase (servidor/browser), acessos, i18n
│  │     ├─ components/       AreaGate (cadeado por área), seletor de idioma
│  │     └─ app/
│  │        ├─ page.tsx, login/, construir/, servicos/
│  │        ├─ admin/         backoffice (layout verifica papel NO SERVIDOR)
│  │        │  ├─ servicos/, construir/, direcao/, acessos/
│  │        └─ api/stripe/webhook/
│  └─ mobile/                 Expo + expo-router → lojas
│     ├─ app.json, eas.json   identificador pt.easyhouse.app, canais OTA
│     ├─ app/                 _layout, index (login), home (áreas com cadeado)
│     └─ lib/                 Supabase, acessos, i18n
├─ packages/
│  ├─ shared/                 regras de acesso, comissões (com testes), tipos da BD
│  └─ i18n/                   pt.json, en.json (+ teste que garante as mesmas chaves)
├─ supabase/
│  ├─ migrations/             20261201000000_foundation.sql (perfis, papéis, auditoria, settings, RLS)
│  ├─ seed.sql                9 contas de demonstração (password Demo1234!)
│  └─ tests/                  testes de acesso (pgTAP)
├─ .github/workflows/         CI, migrações em produção, atualização OTA da app
├─ docs/                      especificação (01–07), 08-ecras-do-prototipo.md (38 ecrãs → rotas) + protótipo HTML
├─ CLAUDE.md                  regras para o Claude Code (e .cursor/rules para o Cursor)
├─ PROMPTS-PLANO-B.md         prompts das etapas 0–9 (fiéis ao protótipo)
├─ RECOMECAR.md               reconstruir do zero mantendo o repositório
└─ package.json, pnpm-workspace.yaml, turbo.json, .npmrc, tsconfig.base.json
```

Já está feito e testado: migração inicial + seed (os 9 utilizadores e papéis entram corretamente; um cliente não consegue dar-se acessos nem dar acessos a outros; ninguém altera os próprios acessos; cada alteração fica em `audit_log`) e os testes de comissões e traduções. O resto (Serviços, Construir, app completa) é gerado com IA, fase a fase.

---

## 1. Contas (fazer já — a Apple pode demorar dias)

| Conta | Notas |
|---|---|
| GitHub | conta `anibalcoutoPT`, repositório privado `easyhouse` |
| **Vercel** | plano Pro para uso comercial; ligar ao GitHub |
| Supabase | plano Pro em produção |
| Expo (expo.dev) | conta da organização |
| Apple Developer Program | como **organização** (precisa de número D-U-N-S) |
| Google Play Console | conta de organização |
| Stripe | conta PT, modo teste, ativar **Connect** |
| Domínio `easyhouse.pt` | no registo .pt de que gostarem |

## 2. Ferramentas no computador (Windows)

Abrir o **PowerShell** (não precisa de ser como administrador) e instalar:

```powershell
winget install CoreyButler.NVMforWindows       # gestor de versões do Node
winget install Git.Git
winget install Docker.DockerDesktop             # para o Supabase local (reiniciar o PC no fim)
winget install Microsoft.VisualStudioCode       # ou o Cursor
```

**Fechar e voltar a abrir o PowerShell** e depois:

```powershell
nvm install 22
nvm use 22
node -v                                          # v22.x
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned   # permite correr pnpm, eas, etc. (responder Y/S)
corepack enable                                  # ativa o pnpm (no Node 22 vem incluído)
pnpm -v
npm i -g eas-cli vercel @anthropic-ai/claude-code
```

No telemóvel: instalar a app **Expo Go**. Abrir o Docker Desktop uma vez e deixá-lo a correr quando forem usar a base de dados local.

> Regra deste projeto: usar sempre **pnpm** (nunca `npm install` nem `npx` dentro do repositório).

## 3. Criar o repositório e pôr o código no GitHub

### 3.1 Configurar o Git (só a primeira vez neste computador)

```powershell
git config --global user.name "O Vosso Nome"
git config --global user.email "email@usado.no.github"
git config --global init.defaultBranch main
git config --global core.autocrlf true
```

### 3.2 Criar o repositório no GitHub (no browser)

1. Entrar em github.com com a conta `anibalcoutoPT`.
2. Botão **+** (canto superior direito) → **New repository**.
3. Owner: `anibalcoutoPT` · Repository name: `easyhouse` · **Private**.
4. **Não** marcar *Add a README*, *.gitignore* nem *license* (o repositório tem de ficar vazio).
5. **Create repository**. O endereço fica `https://github.com/anibalcoutoPT/easyhouse`.

> Mais tarde podem passar o repositório para uma organização da empresa (Settings → Danger Zone → *Transfer ownership*) sem perder histórico.

### 3.3 Descompactar e instalar

```powershell
cd C:\Easyhouse
Expand-Archive .\easyhouse-planoB.zip -DestinationPath . -Force
cd C:\Easyhouse\easyhouse-planoB

# se ficou lixo de tentativas anteriores com npm:
Remove-Item -Recurse -Force node_modules, apps\web\node_modules, apps\mobile\node_modules -ErrorAction SilentlyContinue
Remove-Item package-lock.json -ErrorAction SilentlyContinue

pnpm install                                     # na RAIZ; cria o pnpm-lock.yaml

# alinhar a app com a versão atual do Expo
pnpm --filter mobile add expo@latest
cd apps\mobile
pnpm exec expo install --fix
cd ..\..
```

### 3.4 Primeiro commit e envio para o GitHub

```powershell
cd C:\Easyhouse\easyhouse-planoB
git init
git add .
git commit -m "EasyHouse: base do monorepo"
git branch -M main
git remote add origin https://github.com/anibalcoutoPT/easyhouse.git
git push -u origin main
```

No primeiro `push` abre-se o browser para iniciar sessão no GitHub (Git Credential Manager); depois fica memorizado.

Se aparecer `remote origin already exists`:

```powershell
git remote remove origin
git remote add origin https://github.com/anibalcoutoPT/easyhouse.git
git push -u origin main
```

### 3.5 Confirmar

- Abrir `https://github.com/anibalcoutoPT/easyhouse` e verificar que estão lá `apps/`, `packages/`, `supabase/`, `docs/`, `pnpm-lock.yaml`.
- Verificar que **não** aparece nenhum `.env.local` (está no `.gitignore`).
- Recomendado: Settings → Branches → **Add rule** para `main` → *Require a pull request before merging* e *Require status checks* (CI). Assim nada chega a produção sem PR.

## 4. Base de dados local (para desenvolver)

```bash
pnpm supabase init        # se perguntar, NÃO substituir a pasta supabase/ existente; cria config.toml
pnpm db:start             # arranca o Supabase em Docker e mostra API URL, anon key e service_role key
pnpm db:reset             # aplica a migração + seed (9 contas)
pnpm db:types             # gera packages/shared/src/database.types.ts
pnpm supabase test db     # corre os testes de acesso
```

> **Se aparecer `Command "supabase" not found`:** o pnpm bloqueou o script que instala o Supabase CLI. Confirmar que o `package.json` da raiz tem o bloco `"pnpm": { "onlyBuiltDependencies": [...] }` com `"supabase"` e correr `pnpm install && pnpm rebuild supabase` (ou `pnpm approve-builds` e marcar `supabase`). O `pnpm db:start` precisa do **Docker Desktop aberto**.

Copiar `apps/web/.env.example` para `apps/web/.env.local` e colar a URL e as chaves que o `db:start` mostrou. Depois:

```bash
pnpm dev:web              # http://localhost:3000
```

Entrar em `/login` com, por exemplo, `ines@demo.easyhouse.pt` / `Demo1234!` (Direção: vê `/admin` completo) e `carla@demo.easyhouse.pt` (cliente: vê Construir com cadeado e não entra no backoffice).

## 5. Supabase na cloud (staging e produção)

1. Criar dois projetos, região **Central EU (Frankfurt)**: `easyhouse-staging` e `easyhouse-prod`. Guardar as passwords da BD.
2. Aplicar a migração ao staging:
   ```bash
   pnpm supabase link --project-ref <ref-staging>
   pnpm db:push
   ```
3. Contas de demonstração **só no staging**: Supabase → SQL Editor → colar `supabase/seed.sql` → Run. **Nunca em produção.**
4. Produção: `pnpm supabase link --project-ref <ref-prod>` e `pnpm db:push` (depois passa a ser automático pelo GitHub Actions, passo 8).
5. Em cada projeto → **Authentication → URL Configuration**:
   - Site URL: `https://easyhouse.pt` (prod) / URL da Vercel de preview (staging)
   - Redirect URLs: `https://easyhouse.pt/**`, `https://*-easyhouse.vercel.app/**`, `easyhouse://**`
6. Authentication → Emails: traduzir os templates para PT. Mais tarde, ligar SMTP próprio (Resend/Postmark) com o domínio.

## 6. Publicar na Vercel (site + backoffice + API)

1. vercel.com → **Add New… → Project** → importar `anibalcoutoPT/easyhouse` do GitHub (autorizar a Vercel a ver este repositório, se pedir).
2. **Root Directory: `apps/web`** (botão *Edit*). Framework: Next.js (detetado). Deixar ativo *Include files outside the root directory* — o `vercel.json` já trata do `pnpm install` na raiz do monorepo e do build só da web.
3. **Environment Variables** (Settings → Environment Variables):

   | Variável | Production (→ `easyhouse-prod`) | Preview (→ `easyhouse-staging`) |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL prod | URL staging |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon prod | anon staging |
   | `SUPABASE_SERVICE_ROLE_KEY` | service role prod | service role staging |
   | `STRIPE_SECRET_KEY` | `sk_test_…` até ao piloto, depois `sk_live_…` | `sk_test_…` |
   | `STRIPE_WEBHOOK_SECRET` | do endpoint de produção | do endpoint de staging |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_…` | `pk_test_…` |
   | `AI_API_KEY` | chave de IA | chave de IA (limite baixo) |
   | `NEXT_PUBLIC_SITE_URL` | `https://easyhouse.pt` | (vazio) |

4. **Deploy.** A região das funções fica em `fra1` (Frankfurt) pelo `vercel.json` — confirmar em Settings → Functions.
5. **Domínio:** Settings → Domains → `easyhouse.pt` e `www.easyhouse.pt`; criar no DNS os registos que a Vercel indicar. O backoffice fica em `https://easyhouse.pt/admin`.
6. **Stripe:** Developers → Webhooks → endpoint `https://easyhouse.pt/api/stripe/webhook` (eventos `payment_intent.succeeded`, `account.updated`) → copiar o *signing secret* para `STRIPE_WEBHOOK_SECRET` → *Redeploy*.
7. A partir daqui:
   - **Pull Request** → a Vercel cria um URL de pré-visualização (ligado ao staging).
   - **Merge em `main`** → produção atualizada em ~1–2 minutos.
   - Algo correu mal → Vercel → Deployments → **Instant Rollback**.

## 7. App iOS e Android (Expo / EAS)

```bash
cd apps/mobile
cp .env.example .env.local       # usar o IP do computador na rede, não "localhost"
pnpm start                        # ler o QR code com o Expo Go
eas login
eas init                          # liga ao projeto Expo e grava o projectId no app.json
eas update:configure
```

Variáveis da app em cada ambiente (ficam guardadas na Expo e são usadas nas builds e nas atualizações):

```bash
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref-prod>.supabase.co --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-prod> --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_API_URL --value https://easyhouse.pt --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY --value <pk> --visibility plaintext
# repetir com --environment preview e os valores do staging / URL de preview da Vercel
```

Primeira publicação nas lojas:

```bash
eas build --platform all --profile production
eas submit --platform ios        # → TestFlight (preencher ascAppId no eas.json, ou deixar o EAS perguntar)
eas submit --platform android    # → Play Console, faixa de teste interno
```

Na App Store Connect e na Play Console: nome, descrições PT/EN, capturas de ecrã, política de privacidade (`https://easyhouse.pt/privacidade`), questionário de dados, **conta de demonstração para os revisores**, opção de apagar conta dentro da app (obrigatória na Apple).

Depois, alterações só de ecrãs/lógica chegam aos telemóveis em minutos:

```bash
pnpm --filter mobile update:production -- --message "Corrige filtro de zona"
```

Nova build (`eas build` + `eas submit`) só quando mudam permissões, módulos nativos, ícone ou a versão do Expo.

## 8. Automatizar (GitHub → Settings → Secrets and variables → Actions)

| Segredo | Para quê |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | supabase.com → Account → Access Tokens |
| `SUPABASE_DB_PASSWORD` | password da BD de produção |
| `SUPABASE_PROJECT_REF` | ref do `easyhouse-prod` |
| `EXPO_TOKEN` | expo.dev → Access tokens |

E em Settings → Environments → criar `production` com *Required reviewers* (alguém aprova antes de migrar a BD de produção).

Fluxos incluídos:
- `ci.yml` — lint, tipos, testes e testes de acesso da BD em cada PR.
- `db-migrate.yml` — aplica migrações novas à produção depois de aprovação.
- `mobile-update.yml` — publica OTA da app quando `apps/mobile` ou `packages` mudam em `main`.
- A web não precisa de workflow: a Vercel faz o deploy sozinha.

## 9. Começar a gerar com IA

```bash
claude            # na raiz do repositório (lê o CLAUDE.md)
```

Colar o prompt da **Etapa 0** de `PROMPTS-PLANO-B.md`, depois a **Etapa 1** (visual igual ao protótipo), 2, 3, … Uma etapa por ramo e Pull Request:

```bash
git checkout -b fase-1-servicos
# … IA trabalha, testam no localhost e no Expo Go …
git push -u origin fase-1-servicos     # abrir PR → pré-visualização na Vercel → merge
```

## 10. Dia a dia: editar e publicar

| Quero mudar… | Faço | Chega aos utilizadores |
|---|---|---|
| Texto, página ou backoffice | editar → PR → merge | Vercel, 1–2 min |
| Tradução / novo idioma | `packages/i18n/xx.json` → merge | web: 1–2 min; app: OTA |
| Tabela ou campo | `pnpm db:new nome` → SQL → `db:reset` → `db:types` → PR | após aprovação no Actions |
| Ecrã da app | editar `apps/mobile` → merge | OTA automático, minutos |
| Permissão/módulo nativo da app | `eas build` + `eas submit` | 1–3 dias (revisão) |

## Checklist antes do piloto
- [ ] RLS em todas as tabelas + testes pgTAP por linha da matriz de acessos
- [ ] Produção sem contas de demonstração; Stripe `live` só depois do parecer jurídico
- [ ] Backups da BD (Supabase Pro) e um restauro testado
- [ ] Privacidade, termos e cookies (RGPD) em PT/EN
- [ ] Sentry na web e na app
- [ ] Emails a sair de `@easyhouse.pt` (SPF/DKIM)
- [ ] App no TestFlight e teste interno da Play Store com 5–10 pessoas
