import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter, type Href } from "expo-router";
import { supabase } from "./supabase";
import { useMe } from "./session";

// Notificações push (preparadas, Etapa 7). Depois do login a app pede autorização, obtém o token Expo do
// telemóvel e guarda-o em push_tokens (register_push_token). Ao terminar sessão apaga-o. O envio ainda não
// existe: precisa de um remetente no servidor (ver apps/mobile/PUSH.md).
//
// Onde NÃO funciona (e a app segue sem erro):
//   * Expo Go em Android: desde o SDK 53 não recebe push remotas, é preciso uma development build;
//   * emuladores/simuladores e web.
// O módulo expo-notifications só é carregado quando vai ser usado (no Expo Go Android, carregá-lo já avisa).

export type PushStatus = "pending" | "on" | "expoGo" | "simulator" | "denied" | "error" | "off";

const TOKEN_KEY = "easyhouse-push-token";
const OPENED_KEY = "easyhouse-push-opened";
const PushContext = createContext<{ status: PushStatus; retry: () => void }>({ status: "off", retry: () => {} });
export const usePush = () => useContext(PushContext);

function unsupported(): PushStatus | null {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return "off";
  if (!Device.isDevice) return "simulator";
  if (Platform.OS === "android" && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return "expoGo";
  return null;
}

const load = () => import("expo-notifications");

async function register(): Promise<PushStatus> {
  const skip = unsupported();
  if (skip) return skip;
  try {
    const N = await load();
    if (Platform.OS === "android") {
      await N.setNotificationChannelAsync("default", { name: "EasyHouse", importance: N.AndroidImportance.DEFAULT });
    }
    let perm = await N.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await N.requestPermissionsAsync();
    if (!perm.granted) return "denied";
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return "error";
    const token = (await N.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc("register_push_token", { p_token: token, p_platform: Platform.OS });
    if (error) return "error";
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return "on";
  } catch {
    return "error";
  }
}

/** Terminar sessão: primeiro esquece este telemóvel (para não receber notificações da conta), depois sai. */
export async function signOut(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
      await supabase.from("push_tokens").delete().eq("token", token);
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Sem rede: sai na mesma; o token fica até o telemóvel entrar com outra conta ou o remetente o descartar.
  }
  await supabase.auth.signOut();
}

/** Regista o telemóvel depois do login e abre o ecrã indicado em data.url quando se toca numa notificação. */
export function PushProvider({ children }: { children: ReactNode }) {
  const { userId } = useMe();
  const router = useRouter();
  const [status, setStatus] = useState<PushStatus>("off");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) {
      setStatus("off");
      return;
    }
    let alive = true;
    setStatus("pending");
    void register().then((s) => alive && setStatus(s));
    return () => { alive = false; };
  }, [userId, attempt]);

  useEffect(() => {
    if (unsupported()) return;
    let sub: { remove: () => void } | null = null;
    let alive = true;
    // Cada notificação abre o seu ecrã uma só vez (a "última resposta" continua disponível nos arranques seguintes).
    const open = async (r: { notification: { request: { identifier: string; content: { data?: unknown } } } }) => {
      const id = r.notification.request.identifier;
      if ((await AsyncStorage.getItem(OPENED_KEY)) === id) return;
      await AsyncStorage.setItem(OPENED_KEY, id);
      const url = (r.notification.request.content.data as { url?: unknown } | null)?.url;
      if (alive && typeof url === "string" && url.startsWith("/") && !url.startsWith("//")) router.push(url as Href);
    };
    void load().then(async (N) => {
      if (!alive) return;
      N.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
      });
      sub = N.addNotificationResponseReceivedListener((r) => void open(r));
      const last = await N.getLastNotificationResponseAsync();
      if (alive && last) await open(last);
    }).catch(() => {});
    return () => {
      alive = false;
      sub?.remove();
    };
  }, [router]);

  return <PushContext.Provider value={{ status, retry: () => setAttempt((n) => n + 1) }}>{children}</PushContext.Provider>;
}
