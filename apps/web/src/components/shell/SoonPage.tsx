import { getT } from "@/lib/i18n";
import { EmptyState } from "@/components/ui/EmptyState";
import type { IconName } from "@easyhouse/shared";

/** Separador ainda por construir: título do separador + aviso. Cada fase substitui por page.tsx própria. */
export async function SoonPage({ title, icon }: { title: string; icon: IconName }) {
  const t = await getT();
  return (
    <>
      <h1>{title}</h1>
      <EmptyState icon={icon} level={2} title={t("common.soon.title")} body={t("common.soon.body")} />
    </>
  );
}
