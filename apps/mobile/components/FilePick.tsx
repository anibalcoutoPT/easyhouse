import { View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { pickDocument, takePhoto, type PickResult, type PickedFile } from "@/lib/upload";
import { Badge, Button, Row, T, useToast } from "./ui";

/** Escolher um ficheiro (PDF/JPG/PNG) ou tirar uma fotografia; mostra o nome do escolhido. */
export function FilePick({ label, file, onChange }: { label: string; file: PickedFile | null; onChange: (f: PickedFile | null) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const handle = (r: PickResult) => {
    if (r.ok) onChange(r.file);
    else if (r.reason === "file") toast(t("reg.err.file"));
    else if (r.reason === "permission") toast(t("mobile.upload.permission"));
  };
  return (
    <View style={{ gap: 6 }}>
      <T size={14} weight="semibold">{label}</T>
      {file ? (
        <Row>
          <Badge kind="ver" label={file.name.length > 34 ? `${file.name.slice(0, 31)}…` : file.name} />
          <Button small variant="ghost" label={t("mobile.upload.remove")} onPress={() => onChange(null)} />
        </Row>
      ) : (
        <Row>
          <Button small variant="ghost" icon="folder" label={t("mobile.upload.pick")} onPress={() => pickDocument().then(handle)} />
          <Button small variant="ghost" icon="doc" label={t("mobile.upload.photo")} onPress={() => takePhoto().then(handle)} />
        </Row>
      )}
    </View>
  );
}
