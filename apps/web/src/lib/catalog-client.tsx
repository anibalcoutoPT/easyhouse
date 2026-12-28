"use client";
import { createContext, useContext, useMemo } from "react";
import { createCatalog, EMPTY_SNAPSHOT, type Catalog, type CatalogSnapshot } from "@easyhouse/shared";
import { useLocale } from "@/lib/i18n-client";

// Listas da plataforma nos componentes de cliente. O snapshot vem do servidor (layout raiz, cache de 10 minutos).
const SnapshotCtx = createContext<CatalogSnapshot>(EMPTY_SNAPSHOT);

export function CatalogProvider({ snapshot, children }: { snapshot: CatalogSnapshot; children: React.ReactNode }) {
  return <SnapshotCtx.Provider value={snapshot}>{children}</SnapshotCtx.Provider>;
}

/** const cat = useCatalog(); cat.label("service_categories", key) — na língua da interface. */
export function useCatalog(): Catalog {
  const snapshot = useContext(SnapshotCtx);
  const locale = useLocale();
  return useMemo(() => createCatalog(snapshot, locale), [snapshot, locale]);
}
