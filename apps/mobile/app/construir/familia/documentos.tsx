import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { getMyFamily, listFamilyDocuments } from "@/lib/data/build";
import { attachDocument } from "@/lib/actions/build";
import { uniqueName, uploadFile, type PickedFile } from "@/lib/upload";
import { FilePick } from "@/components/FilePick";
import { Select } from "@/components/Select";
import { Badge, Button, Empty, H1, Item, List, Loading, Note, Panel, Screen, T, useToast } from "@/components/ui";

// /construir/familia/documentos — V.casa_familia_documentos: passaporte digital da casa e "Carregar um documento"
// (bucket privado documentos-familia, pasta da família; o RLS do Storage confirma).
const KIND = { validated: "eco", sent: "ver", pending: "warn" } as const;

export default function Documents() {
  const { t } = useI18n();
  const toast = useToast();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const family = await getMyFamily();
    return family ? { family, docs: await listFamilyDocuments(family.id) } : null;
  });
  const [type, setType] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading || error) return <Loading error={error} onRetry={reload} />;
  if (!data) return <Screen><Empty icon="home" title={t("build.noFamily")} body={t("build.noFamilyBody")} /></Screen>;
  const { family, docs } = data;
  const mediatorFirst = family.mediator?.name.split(" ")[0] ?? "";
  const types = [...new Set([...docs.filter((d) => d.status !== "validated").map((d) => d.type_key), "other"])];
  const chosenType = type || types[0] || "other";

  const upload = async () => {
    setErr("");
    if (!file) return setErr(t("build.err.chooseFile"));
    setBusy(true);
    const safe = file.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
    const key = `${family.id}/${uniqueName("x").replace(/\.x$/, "")}-${safe}`;
    const upErr = await uploadFile("documentos-familia", key, file);
    if (upErr) {
      setBusy(false);
      return setErr(t(upErr === "file" ? "build.err.fileTooBig" : "build.err.upload"));
    }
    const res = await attachDocument(chosenType, key, file.name);
    setBusy(false);
    if (!res.ok) return setErr(t(res.error));
    setFile(null);
    toast(t("build.toast.docSent"));
    reload();
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <H1>{t("build.docs.title")}</H1>
      <T tone="mut">{t("build.docs.sub")}</T>
      <List>
        {docs.map((d, i) => (
          <Item key={d.id} last={i === docs.length - 1}>
            <T weight="bold">{t(`build.docType.${d.type_key}`)}</T>
            <Note>{t(`build.docMeta.${d.status}`, { name: mediatorFirst })}{d.file_name ? ` · ${d.file_name}` : ""}</Note>
            <Badge kind={KIND[d.status]} label={t(`build.docStatus.${d.status}`)} />
          </Item>
        ))}
      </List>
      <Panel title={t("build.docs.upload")}>
        <Select label={t("build.docs.type")} value={chosenType} onChange={setType} options={types.map((k) => ({ value: k, label: t(`build.docType.${k}`) }))} />
        <FilePick label={t("build.docs.file")} file={file} onChange={setFile} />
        {err ? <T tone="bad">{err}</T> : null}
        <Button label={t("build.docs.send")} busy={busy} onPress={upload} style={{ alignSelf: "flex-start" }} />
        <Note>{t("build.docs.note")}</Note>
      </Panel>
    </Screen>
  );
}
