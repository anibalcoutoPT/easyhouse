import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CATALOG_TTL_MS, createCatalog, createCatalogLoader, EMPTY_SNAPSHOT, type Catalog, type CatalogSnapshot } from "@easyhouse/shared";
import { supabase } from "./supabase";
import { useI18n } from "./i18n";

// Listas da plataforma na app: o mesmo snapshot da web (catalog_snapshot), com cache de 10 minutos.
// A última cópia fica no telemóvel, para os ecrãs abrirem logo (e sem rede).
const KEY = "easyhouse-catalog";

const loadSnapshot = createCatalogLoader(async () => {
  const { data, error } = await supabase.rpc("catalog_snapshot");
  if (error || !data) throw new Error(error?.message ?? "catalog_snapshot");
  const snap = data as unknown as CatalogSnapshot;
  AsyncStorage.setItem(KEY, JSON.stringify(snap)).catch(() => {});
  return snap;
});

const SnapshotCtx = createContext<CatalogSnapshot>(EMPTY_SNAPSHOT);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<CatalogSnapshot>(EMPTY_SNAPSHOT);

  useEffect(() => {
    let alive = true;
    const refresh = () => loadSnapshot().then((s) => alive && setSnapshot(s)).catch(() => {});
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (alive && v) setSnapshot((cur) => (cur.items.length ? cur : (JSON.parse(v) as CatalogSnapshot)));
      })
      .catch(() => {})
      .finally(refresh);
    const timer = setInterval(refresh, CATALOG_TTL_MS);
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  return <SnapshotCtx.Provider value={snapshot}>{children}</SnapshotCtx.Provider>;
}

/** const cat = useCatalog(); cat.label("service_categories", key) — na língua da interface. */
export function useCatalog(): Catalog {
  const snapshot = useContext(SnapshotCtx);
  const { locale } = useI18n();
  return useMemo(() => createCatalog(snapshot, locale), [snapshot, locale]);
}
