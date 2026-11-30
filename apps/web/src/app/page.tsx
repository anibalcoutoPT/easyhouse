import Link from "next/link";
import { getT } from "@/lib/i18n";

export default async function Home() {
  const t = await getT();
  return (
    <section className="py-12">
      <h1 className="max-w-3xl text-4xl font-extrabold leading-tight">{t("app.tagline")}</h1>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Link href="/construir" className="rounded-3xl bg-build p-8 text-white">
          <h2 className="text-2xl font-bold">{t("home.build.title")}</h2>
          <p className="mt-3 opacity-90">{t("home.build.body")}</p>
        </Link>
        <Link href="/servicos" className="rounded-3xl bg-services p-8 text-white">
          <h2 className="text-2xl font-bold">{t("home.services.title")}</h2>
          <p className="mt-3 opacity-90">{t("home.services.body")}</p>
        </Link>
      </div>
    </section>
  );
}
