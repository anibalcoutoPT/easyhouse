import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";

export default async function AdminHome() {
  const me = await getAccess();
  const t = await getT();
  return (
    <div>
      <h1 className="text-2xl font-bold">{t("admin.title")}</h1>
      <p className="mt-2 text-sm opacity-70">{me?.email}</p>
      {/* Fase 2 e Fase 6: indicadores (pedidos, disputas, receita) entram aqui. */}
    </div>
  );
}
