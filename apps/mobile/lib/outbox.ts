import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Network from "expo-network";
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { EntryKind } from "@easyhouse/shared";
import { supabase } from "./supabase";

// Fila "por enviar" da obra (funciona sem rede).
// Cada registo (Cheguei/Saí, foto, falta de material, problema) fica guardado no telemóvel com um client_ref único;
// as fotos são reduzidas (1600 px, JPEG) e copiadas para a pasta da app. Quando há ligação, a fila envia pela ordem
// em que foi feita. Reenviar é seguro: a BD ignora o mesmo client_ref (crew_clock) ou devolve 23505 (site_entries),
// e o Storage devolve "já existe" para a mesma foto.

/** uid: dono do registo; a fila só envia os da conta com sessão (outra pessoa no mesmo telemóvel não os envia). */
export type OutboxItem =
  | { ref: string; uid: string; type: "clock"; workId: string; kind: "in" | "out"; at: string; tries: number }
  | { ref: string; uid: string; type: "entry"; workId: string; kind: EntryKind; body: string | null; photo: string | null; at: string; tries: number };

const KEY = "easyhouse-outbox-v1";
const DIR_NAME = "outbox";
type Listener = (items: OutboxItem[]) => void;
const listeners = new Set<Listener>();
let cache: OutboxItem[] | null = null;
let flushing = false;

/** UUID v4 sem depender de crypto.randomUUID (nem sempre existe no Hermes). */
export function newRef(): string {
  const h = "0123456789abcdef";
  let s = "";
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) s += "-";
    else if (i === 14) s += "4";
    else if (i === 19) s += h[(Math.random() * 4) | 8];
    else s += h[(Math.random() * 16) | 0];
  }
  return s;
}

async function load(): Promise<OutboxItem[]> {
  if (cache) return cache;
  try {
    cache = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "[]") as OutboxItem[];
  } catch {
    cache = [];
  }
  return cache;
}

async function save(items: OutboxItem[]) {
  cache = items;
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((l) => l(items));
}

function outboxDir(): Directory {
  const dir = new Directory(Paths.document, DIR_NAME);
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

/** Reduz e guarda a foto na pasta da app (sobrevive a fechar a app). Devolve o URI local. */
export async function keepPhoto(uri: string, ref: string): Promise<string> {
  try {
    const img = await ImageManipulator.manipulate(uri).resize({ width: 1600 }).renderAsync();
    const out = await img.saveAsync({ compress: 0.6, format: SaveFormat.JPEG });
    const dest = new File(outboxDir(), `${ref}.jpg`);
    await new File(out.uri).copy(dest);
    return dest.uri;
  } catch {
    // Sem o manipulador (ex.: web): guarda a original.
    const dest = new File(outboxDir(), `${ref}.jpg`);
    await new File(uri).copy(dest);
    return dest.uri;
  }
}

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
export type NewOutboxItem = DistributiveOmit<OutboxItem, "tries">;

export async function enqueue(item: NewOutboxItem) {
  const items = await load();
  await save([...items, { ...item, tries: 0 } as OutboxItem]);
  void flush();
}

const isDuplicate = (e: { code?: string; message?: string } | null) =>
  Boolean(e && (e.code === "23505" || /duplicate|already exists/i.test(e.message ?? "")));

async function send(item: OutboxItem): Promise<"ok" | "retry" | "drop"> {
  if (item.type === "clock") {
    const { error } = await supabase.rpc("crew_clock", { p_work_id: item.workId, p_kind: item.kind, p_at: item.at, p_client_ref: item.ref });
    if (!error) return "ok";
    // Erros de regra (sem acesso, "ainda não chegou") não se resolvem a reenviar.
    return /site\.err\./.test(error.message) ? "drop" : "retry";
  }
  let path: string | null = null;
  if (item.photo) {
    path = `${item.workId}/${item.ref}.jpg`;
    try {
      const bytes = await new File(item.photo).arrayBuffer();
      const { error } = await supabase.storage.from("fotos-obra").upload(path, bytes, { contentType: "image/jpeg", upsert: false });
      if (error && !isDuplicate(error as { message?: string })) return "retry";
    } catch {
      return "retry";
    }
  }
  const { error } = await supabase.from("site_entries").insert({
    work_id: item.workId, kind: item.kind, body: item.body, photo_path: path, happened_at: item.at, client_ref: item.ref,
  });
  if (!error || isDuplicate(error)) return "ok";
  return error.code === "42501" ? "drop" : "retry";
}

/** Envia o que estiver na fila (um de cada vez, pela ordem). Seguro chamar várias vezes. */
export async function flush(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    const state = await Network.getNetworkStateAsync().catch(() => null);
    if (state && state.isConnected === false) return;
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) return;
    let items = await load();
    for (const item of items.filter((x) => x.uid === uid)) {
      const res = await send(item).catch(() => "retry" as const);
      if (res === "retry") {
        items = items.map((x) => (x.ref === item.ref ? { ...x, tries: x.tries + 1 } : x));
        await save(items);
        break; // mantém a ordem: tenta outra vez mais tarde
      }
      if (item.type === "entry" && item.photo) {
        try { new File(item.photo).delete(); } catch { /* já apagada */ }
      }
      items = items.filter((x) => x.ref !== item.ref);
      await save(items);
    }
  } finally {
    flushing = false;
  }
}

/** Fila atual + estado da rede; volta a tentar ao ganhar rede, ao voltar à app e a cada 30 s. */
export function useOutbox() {
  const [items, setItems] = useState<OutboxItem[]>(cache ?? []);
  const net = Network.useNetworkState();
  const online = net.isConnected !== false && net.isInternetReachable !== false;

  useEffect(() => {
    void load().then(setItems);
    listeners.add(setItems);
    const app = AppState.addEventListener("change", (s) => s === "active" && void flush());
    const timer = setInterval(() => void flush(), 30_000);
    return () => {
      listeners.delete(setItems);
      app.remove();
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (online) void flush();
  }, [online]);

  const retry = useCallback(() => void flush(), []);
  return { items, online, retry };
}

