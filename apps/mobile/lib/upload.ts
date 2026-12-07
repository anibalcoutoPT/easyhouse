import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { DOC_MAX_BYTES, DOC_MIME_TYPES } from "@easyhouse/shared";
import { supabase } from "./supabase";

// Escolha e envio de ficheiros para o Supabase Storage (buckets privados; as políticas de cada bucket
// só deixam escrever na pasta do próprio / da sua obra). Mesmos limites da web: PDF, JPG ou PNG até 10 MB.

export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number | null;
}

export const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export type PickResult = { ok: true; file: PickedFile } | { ok: false; reason: "cancel" | "file" | "permission" };

function check(file: PickedFile): PickResult {
  if (!(DOC_MIME_TYPES as readonly string[]).includes(file.mimeType)) return { ok: false, reason: "file" };
  if (file.size !== null && file.size > DOC_MAX_BYTES) return { ok: false, reason: "file" };
  return { ok: true, file };
}

/** PDF ou imagem a partir dos ficheiros do telemóvel. */
export async function pickDocument(): Promise<PickResult> {
  const res = await DocumentPicker.getDocumentAsync({ type: [...DOC_MIME_TYPES], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets[0]) return { ok: false, reason: "cancel" };
  const a = res.assets[0];
  return check({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? "", size: a.size ?? null });
}

/** Fotografia tirada agora com a câmara (documentos, fotos da vistoria). */
export async function takePhoto(): Promise<PickResult> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: "permission" };
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6, exif: false });
  if (res.canceled || !res.assets[0]) return { ok: false, reason: "cancel" };
  const a = res.assets[0];
  const mimeType = a.mimeType ?? "image/jpeg";
  return check({ uri: a.uri, name: a.fileName ?? `foto-${Date.now()}.${EXT[mimeType] ?? "jpg"}`, mimeType, size: a.fileSize ?? null });
}

/** Várias fotografias da galeria (ex.: fotos do problema numa marcação). */
export async function pickImages(max: number): Promise<PickedFile[]> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: max, quality: 0.6 });
  if (res.canceled) return [];
  return res.assets.slice(0, max).map((a) => {
    const mimeType = a.mimeType ?? "image/jpeg";
    return { uri: a.uri, name: a.fileName ?? `foto.${EXT[mimeType] ?? "jpg"}`, mimeType, size: a.fileSize ?? null };
  }).filter((f) => check(f).ok);
}

/** Nome único para um ficheiro novo (sem depender de crypto.randomUUID). */
export const uniqueName = (ext: string) => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${ext}`;

/** Envia o ficheiro para bucket/path. Devolve o erro do Storage (ou de leitura) como texto, ou null. */
export async function uploadFile(bucket: string, path: string, file: PickedFile): Promise<string | null> {
  try {
    const bytes = await new File(file.uri).arrayBuffer();
    if (bytes.byteLength > DOC_MAX_BYTES) return "file";
    const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: file.mimeType, upsert: false });
    return error ? error.message : null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
