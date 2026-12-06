# Recomeçar do zero (mantendo o repositório e o histórico)

Use isto quando já tem uma versão a funcionar e quer reconstruir tudo com as novas indicações
(ecrãs fiéis ao protótipo, `docs/08-ecras-do-prototipo.md`, `PROMPTS-PLANO-B.md` por etapas).
A versão atual fica guardada num ramo; o `main` passa a ter o kit novo.

Comandos para **Git Bash**, na pasta do projeto (`/c/easyhouse/easyhouse-planob`).

## 1. Guardar a versão atual

```bash
cd /c/easyhouse/easyhouse-planob
git status                                  # se houver alterações por gravar:
git add . && git commit -m "Versão anterior antes de recomeçar"
git branch arquivo-v1                       # cópia da versão atual
git push -u origin arquivo-v1               # fica guardada no GitHub
```

## 2. Guardar os ficheiros de ambiente (não estão no Git)

```bash
mkdir -p /c/easyhouse/backup-env
cp apps/web/.env.local /c/easyhouse/backup-env/web.env.local 2>/dev/null
cp apps/mobile/.env.local /c/easyhouse/backup-env/mobile.env.local 2>/dev/null
```

## 3. Parar tudo

- Parar a web e a app (Ctrl+C nos terminais).
- Parar a base de dados local: `pnpm db:stop`

## 4. Apagar o conteúdo antigo (fica só o `.git`)

```bash
cd /c/easyhouse/easyhouse-planob
find . -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +
ls -a                                       # deve aparecer só . .. .git
```

## 5. Copiar o kit novo para dentro

Descompactar `easyhouse-planoB.zip` para uma pasta temporária e copiar o conteúdo:

```bash
cd /c/easyhouse
rm -rf kit-novo && mkdir kit-novo
unzip -q easyhouse-planoB.zip -d kit-novo   # ajuste o caminho do zip se estiver em Transferências
cp -r kit-novo/easyhouse-planoB/. easyhouse-planob/
cd easyhouse-planob
cp /c/easyhouse/backup-env/web.env.local apps/web/.env.local
cp /c/easyhouse/backup-env/mobile.env.local apps/mobile/.env.local
```

## 6. Instalar e verificar

```bash
pnpm -v                                     # 9.15.0
pnpm install
pnpm --filter mobile add expo@latest
(cd apps/mobile && pnpm exec expo install --fix)

pnpm db:start                               # Docker Desktop aberto
pnpm db:reset                               # BD do zero + 9 contas de demonstração
pnpm db:types
pnpm test
pnpm dev:web                                # http://localhost:3000/login  (ines@demo.easyhouse.pt / Demo1234!)
```

Se as chaves do Supabase local mudaram, atualize `apps/web/.env.local` com `pnpm supabase status`.

## 7. Gravar o recomeço

```bash
git add .
git commit -m "Recomeço: kit Plano B com ecrãs do protótipo"
git push
```

## 8. Gerar o código, etapa a etapa

```bash
claude
```

1. Colar o prompt da **Etapa 0** de `PROMPTS-PLANO-B.md`.
2. Depois a **Etapa 1** (visual igual ao protótipo). Comparar lado a lado:
   `docs/easyhouse-prototipo.html` aberto no browser ↔ `localhost:3000`.
   Corrigir no mesmo chat com pedidos concretos ("o hero de Procurar tem a planta à esquerda e o texto à direita").
3. Etapas 2 a 9 pela ordem. Uma etapa por ramo:

```bash
git checkout -b etapa-2-servicos
# … Claude Code trabalha, vocês testam …
git add . && git commit -m "Etapa 2: Serviços"
git push -u origin etapa-2-servicos        # PR no GitHub → merge → git checkout main && git pull
```

## Voltar atrás, se precisar

- Ver a versão antiga: `git checkout arquivo-v1` (voltar: `git checkout main`).
- Recuperar um ficheiro antigo: `git checkout arquivo-v1 -- caminho/do/ficheiro`.
