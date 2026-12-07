import { getT } from "@/lib/i18n";
import { SoonPage } from "@/components/shell/SoonPage";

export default async function Page() {
  const t = await getT();
  return <SoonPage title={t("tab.services.admin.receita")} icon="euro" />;
}
