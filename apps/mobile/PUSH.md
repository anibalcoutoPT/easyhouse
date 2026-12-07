# Notificações push na app

Estado: **preparadas, sem envio**. A app regista o telemóvel e reage a um toque na notificação. Ainda falta quem as envie.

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

## O que falta: o remetente

O envio tem de ficar no servidor, porque a app não deve enviar notificações a outras pessoas. Hipóteses:

- **Edge Function `send-push`:**
  - lê `push_tokens` com a service role (só no servidor);
  - envia em lotes de até 100 para `https://exp.host/--/api/v2/push/send`;
  - apaga os tokens que voltam com `DeviceNotRegistered`.
- **Quem a chama:** triggers com `pg_net`, ou Database Webhooks, nos eventos que interessam. Por exemplo:
  - nova mensagem em `family_messages`;
  - vistoria aprovada ou com correções;
  - novo pedido de orçamento para o construtor;
  - nova marcação para o profissional;
  - conta aprovada.
- **Textos:** em PT e EN, com o idioma da pessoa guardado no perfil. O `data.url` aponta para o ecrã certo.
- **Segurança:** se `EXPO_ACCESS_TOKEN` for usado no envio, fica como segredo da função e nunca no repositório.
