import { Redirect } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { landingHref } from "@/lib/tabs";
import { PlainFrame } from "@/components/shell/AreaShell";
import { Button, Empty, Loading, Screen } from "@/components/ui";

/** Estado da conta (provisório; o ecrã completo chega com o registo). */
export default function AccountStatus() {
  const { t } = useI18n();
  const me = useMe();
  if (me.loading || (me.session && !me.access)) return <Loading />;
  if (!me.session || !me.access) return <Redirect href="/" />;
  if (me.access.roles.length > 0 || me.access.isSuperadmin) return <Redirect href={landingHref(me.access)} />;
  return (
    <PlainFrame>
      <Screen onRefresh={me.reload}>
        <Empty icon="shield" title={t("shell.pending")} body={t("noaccess.bodyNone")}>
          <Button label={t("nav.logout")} icon="out" variant="ghost" onPress={() => supabase.auth.signOut()} />
        </Empty>
      </Screen>
    </PlainFrame>
  );
}
