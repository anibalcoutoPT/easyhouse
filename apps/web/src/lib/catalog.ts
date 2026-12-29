import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createCatalog, createCatalogLoader, type Catalog, type CatalogSnapshot } from "@easyhouse/shared";
import { getLocale } from "@/lib/i18n";

// Listas da plataforma no servidor: um snapshot (catalog_snapshot) partilhado por todos os pedidos, com cache de 10 minutos.
// Não depende da sessão: os nomes e valores das listas são iguais para toda a gente.
const loadSnapshot = createCatalogLoader(async () => {
  const supabase = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc("catalog_snapshot");
  if (error || !data) throw new Error(error?.message ?? "catalog_snapshot");
  return data as unknown as CatalogSnapshot;
});

export async function getCatalogSnapshot(): Promise<CatalogSnapshot> {
  return loadSnapshot();
}

/** const cat = await getCatalog(); cat.label("typologies", "t2") — na língua de quem pede. */
export async function getCatalog(): Promise<Catalog> {
  const [snapshot, locale] = await Promise.all([loadSnapshot(), getLocale()]);
  return createCatalog(snapshot, locale);
}

/** Depois de alterar uma lista no backoffice: este servidor volta a ler a BD no próximo pedido. */
export function invalidateCatalog() {
  loadSnapshot.invalidate();
}
