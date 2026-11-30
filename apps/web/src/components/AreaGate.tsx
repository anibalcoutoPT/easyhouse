import { redirect } from "next/navigation";
import { canOpenArea, type Area } from "@easyhouse/shared";
import { getAccess } from "@/lib/access";
import { getT } from "@/lib/i18n";

/** Mostra o conteúdo só a quem tem papel na área; caso contrário, o ecrã "sem acesso" (cadeado). */
export async function AreaGate({ area, children }: { area: Area; children: React.ReactNode }) {
  const me = await getAccess();
  if (!me) redirect("/login");
  if (!canOpenArea(me.access, area)) {
    const t = await getT();
    return (
      <div className="mt-12 rounded-3xl bg-white p-8">
        <h1 className="text-2xl font-bold">🔒 {t("area.locked.title")}</h1>
        <p className="mt-2">{t("area.locked.body")}</p>
      </div>
    );
  }
  return <>{children}</>;
}
