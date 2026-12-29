import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n";
import { districtsList, getMyWorkerProfile, municipalities } from "@/lib/work/data";
import { CvEditor } from "./CvEditor";

// /trabalho/procuro/cv — O meu CV.
export default async function Page() {
  const [t, profile, districts, concelhos] = await Promise.all([getT(), getMyWorkerProfile(), districtsList(), municipalities()]);
  if (!profile) redirect("/trabalho/comecar");
  return (
    <>
      <h1>{t("tab.work.worker.cv")}</h1>
      <p className="sub">{t("work.cv.sub", { name: profile.display_name })}</p>
      <CvEditor profile={profile} districts={districts} municipalities={concelhos} />
    </>
  );
}
