import { getT } from "@/lib/i18n";
import { getMyFamily, listFamilyDocuments } from "@/lib/build/data";
import { EmptyState } from "@/components/ui/EmptyState";
import { UploadForm } from "./UploadForm";

// /construir/familia/documentos — V.casa_familia_documentos. Ficheiros no bucket privado documentos-familia.
const TONE = { validated: "eco", sent: "ver", pending: "warn" } as const;

export default async function Page() {
  const [t, family] = await Promise.all([getT(), getMyFamily()]);
  if (!family) return <EmptyState icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} />;
  const docs = await listFamilyDocuments(family.id);
  const mediatorFirst = family.mediator?.name.split(" ")[0] ?? "";
  return (
    <>
      <h1>{t("build.docs.title")}</h1>
      <p className="sub">{t("build.docs.sub")}</p>
      <div className="list" data-testid="family-docs">
        {docs.map((d) => (
          <div className="item" key={d.id}>
            <div className="tx">
              <b>{t(`build.docType.${d.type_key}`)}</b>
              <div className="meta">
                {t(`build.docMeta.${d.status}`, { name: mediatorFirst })}
                {d.file_name && ` · ${d.file_name}`}
              </div>
            </div>
            <span className={`bd ${TONE[d.status]}`}>{t(`build.docStatus.${d.status}`)}</span>
          </div>
        ))}
      </div>
      <UploadForm familyId={family.id} types={[...new Set([...docs.filter((d) => d.status !== "validated").map((d) => d.type_key), "other"])]} />
    </>
  );
}
