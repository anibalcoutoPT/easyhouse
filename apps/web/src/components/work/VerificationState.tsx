import { getLocale, getT } from "@/lib/i18n";
import type { BusinessProfile } from "@/lib/work/data";
import { verificationState } from "@/lib/work/business";
import { Note } from "@/components/ui/Note";

/** Em verificação / Verificado até <data> / Expira em breve / Expirado / Recusado / Suspenso (com a nota da EasyHouse). */
export async function VerificationState({ profile }: { profile: BusinessProfile }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const state = verificationState(profile);
  const date = profile.expires_at ? new Date(profile.expires_at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) : "";
  const tone = state === "verified" ? "note" : state === "pending" || state === "expiring" ? "warning" : "error";
  return (
    <div data-testid="verification-state" data-state={state}>
      <Note tone={tone}>
        <b>{t(`work.biz.state.${state}`, { date })}</b> {t(`work.biz.state.${state}.body`)}
        {profile.verification_notes && (state === "rejected" || state === "suspended") ? <> — {profile.verification_notes}</> : null}
      </Note>
    </div>
  );
}
