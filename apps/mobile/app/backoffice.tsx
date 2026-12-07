import { Redirect } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { PlainFrame } from "@/components/shell/AreaShell";
import { Button, Empty, Loading, Screen } from "@/components/ui";

/** Contas só de administração: o backoffice (/admin) é só na web. */
export default function Backoffice() {
  const { t } = useI18n();
  const me = useMe();
  if (me.loading) return <Loading />;
  if (!me.session) return <Redirect href="/" />;
  return (
    <PlainFrame>
      <Screen>
        <Empty icon="shield" title={t("mobile.backoffice.title")} body={t("mobile.backoffice.body")}>
          <Button label={t("nav.logout")} icon="out" variant="ghost" onPress={() => supabase.auth.signOut()} />
        </Empty>
      </Screen>
    </PlainFrame>
  );
}
