import { redirect } from "next/navigation";
import { getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { getServicesCatalog, getFees, listProfessionalCards } from "@/lib/services/data";
import { SearchView } from "./SearchView";

// /servicos/cliente/procurar — V.serv_cliente_procurar
export default async function Page({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const me = await getAccess();
  if (!me) redirect("/login");
  const { cat } = await searchParams;
  const supabase = await createClient();
  const [catalog, pros, fees, { data: profile }] = await Promise.all([
    getServicesCatalog(),
    listProfessionalCards(),
    getFees(),
    supabase.from("profiles").select("district").eq("id", me.userId).maybeSingle(),
  ]);
  const district = profile?.district && pros.some((p) => p.district === profile.district) ? profile.district : "all";
  return (
    <SearchView
      firstName={me.name.split(" ")[0] ?? ""}
      catalog={catalog}
      pros={pros}
      feePct={fees.servicesClientFeePct}
      userId={me.userId}
      initialCategory={cat && catalog.categories.includes(cat) ? cat : ""}
      initialDistrict={district}
    />
  );
}
