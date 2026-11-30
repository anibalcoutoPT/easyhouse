import { getT } from "@/lib/i18n";
import { signIn } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const t = await getT();
  const { next, error } = await searchParams;
  return (
    <section className="mx-auto mt-12 max-w-sm rounded-3xl bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold">{t("auth.title")}</h1>
      <form action={signIn} className="mt-6 grid gap-4">
        <input type="hidden" name="next" value={next ?? "/"} />
        <label className="grid gap-1 text-sm font-semibold">
          {t("auth.email")}
          <input name="email" type="email" required className="rounded-xl border px-3 py-2 font-normal" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {t("auth.password")}
          <input name="password" type="password" required className="rounded-xl border px-3 py-2 font-normal" />
        </label>
        {error && <p className="text-sm text-services">{t("auth.error")}</p>}
        <button className="rounded-full bg-ink py-3 font-semibold text-white">{t("auth.submit")}</button>
      </form>
    </section>
  );
}
