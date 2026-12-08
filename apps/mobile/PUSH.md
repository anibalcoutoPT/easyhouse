# Notificações push na app

Estado: **ativas** para os avisos da gestão da obra. A app regista o telemóvel, o servidor envia e um toque na notificação abre o ecrã certo. Dentro da app há também um sino com contador em tempo real.

## O que já existe

- **Tabela `push_tokens`** (migração `20261211300000_push_tokens.sql`):
  - guarda um token Expo por telemóvel e o utilizador a quem pertence;
  - RLS: cada pessoa só vê e apaga os seus tokens;
  - inserir ou alterar só pela função `register_push_token`, com `auth.uid()`.
- **`apps/mobile/lib/push.tsx`**, depois do login:
  1. pede autorização;
  2. cria o canal Android "default";
  3. obtém o token com o `projectId` do EAS e grava-o.
  - Ao terminar sessão, apaga o token deste telemóvel.
  - Um toque numa notificação com `data.url` (ex.: `"/construir/familia/mediadora"`) abre esse ecrã.
- **Menu da conta:** mostra o estado das notificações (ativas, desativadas nas definições, Expo Go, emulador ou erro).
- **`app.json`:** plugin `expo-notifications`.

## Onde não funciona

- **Expo Go em Android:** desde o SDK 53 não recebe notificações push remotas. A app não faz nada e diz isso no menu da conta.
- **Emuladores e simuladores:** não têm token push.
- **Expo Go em iOS:** consegue receber notificações, mas o token fica associado ao Expo Go e não à app EasyHouse. Serve só para experimentar.

Para testar a sério é preciso uma app instalada a partir de um build EAS.

## Para receber notificações (build EAS)

1. **Credenciais** (uma vez):
   - **Android, FCM v1:**
     1. criar a app Android `pt.easyhouse.app` no Firebase;
     2. carregar a chave da conta de serviço com `eas credentials` (Android → Push Notifications: FCM V1);
     3. pôr o `google-services.json` na app e indicar `"android": { "googleServicesFile": "./google-services.json" }` no `app.json`. Não tem segredos, mas confirmar antes de o pôr no repositório.
   - **iOS:** chave APNs. O `eas credentials` cria-a, com a conta Apple Developer paga.
2. **Build:**
   - **Mais simples:** `eas build --profile preview --platform android`. Gera um APK de distribuição interna que recebe as atualizações do canal `preview` (`eas update --channel preview`).
   - **Para desenvolver com Metro:** o perfil `development` precisa de `expo-dev-client`. Instalar com `pnpm exec expo install expo-dev-client` em `apps/mobile` e depois correr `eas build --profile development --platform android`.
3. Instalar o build no telemóvel, entrar e confirmar no menu da conta: "Notificações: Ativas neste telemóvel."
4. **Teste manual de envio**, com o token tirado da tabela `push_tokens` no Supabase:
   ```sh
   curl -H "Content-Type: application/json" -X POST https://exp.host/--/api/v2/push/send \
     -d '{"to":"ExponentPushToken[...]","title":"EasyHouse","body":"Teste","data":{"url":"/construir/familia/inicio"}}'
   ```

## Como funciona o envio

1. Um trigger da gestão da obra escreve o aviso em `public.notifications`: tipo (`notif.*`), parâmetros e `url`.
2. O trigger `notifications_push` chama, com `pg_net`, a rota `POST /api/push/enviar` da web. Envia o cabeçalho `x-push-secret`.
3. A rota (`apps/web/src/lib/site/push.ts`, com a service role, só no servidor):
   - reclama os avisos com `push_sent_at` vazio;
   - traduz cada um para o idioma da pessoa (`profiles.locale`, chaves `notif.*`);
   - envia para `https://exp.host/--/api/v2/push/send` em lotes de 100;
   - apaga os tokens que voltam com `DeviceNotRegistered`.
4. O `pg_cron` repete o passo 2 de 5 em 5 minutos, para que nada se perca se a web esteve em baixo. Às 9h (UTC) corre `remind_stale_change_orders()`: avisa a mediadora dos trabalhos a mais sem resposta há 3 dias.
5. **Contador dentro da app** (web e app): sino na barra de cima, com Supabase Realtime filtrado pelo próprio utilizador. Funciona em todo o lado, Expo Go incluído.

### Avisos enviados

| Aviso | Para quem |
|---|---|
| Falta de material / Há um problema | Construtor |
| Trabalho a mais enviado | Família |
| Trabalho a mais aprovado / recusado | Construtor |
| Trabalho a mais sem resposta há 3 dias | Mediadora |
| Pagamento Pro falhado | Construtor |

### Configuração

- **Local:** o `seed.sql` grava em `private.push_config` o endereço `http://host.docker.internal:3000/api/push/enviar` e um segredo de demonstração. Fora de produção, a rota aceita esse segredo sem variável nenhuma.
- **Produção (Supabase + Vercel):**
  1. Na Vercel, definir `PUSH_WEBHOOK_SECRET` com um valor longo e aleatório. `EXPO_ACCESS_TOKEN` é opcional; só é preciso se ativar "push security" na Expo.
  2. No SQL Editor do Supabase (uma vez, nunca no repositório):
     ```sql
     insert into private.push_config (url, secret) values ('https://<domínio>/api/push/enviar', '<o mesmo segredo>')
     on conflict (id) do update set url = excluded.url, secret = excluded.secret;
     ```
  3. A migração ativa as extensões `pg_net` e `pg_cron`.

## Expo Go ou development build

| | Expo Go (Android) | Expo Go (iOS) | Build EAS (preview/development) |
|---|---|---|---|
| Sino e contador em tempo real | sim | sim | sim |
| Receber push | **não** (desde o SDK 53) | sim, mas o token é do Expo Go | **sim** |
| Toque na notificação abre o ecrã | não | sim | sim |

Para testar a sério as notificações push, é preciso uma app instalada a partir de um build EAS (secção acima).
