"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  ACCOUNT_TYPE_INFO,
  DOC_MAX_BYTES,
  DOC_MIME_TYPES,
  REGISTRATION_BUCKET,
  tabsFor,
  requiredDocs,
  validateRegistration,
  type AccountType,
  type RegErrorCode,
} from "@easyhouse/shared";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAccess, getMyAccountRequest } from "@/lib/access";
import { getCatalog } from "@/lib/catalog";

export interface RegisterState {
  error?: RegErrorCode | "exists" | "server";
  /** Pedido enviado para validação (passo 3). */
  sent?: { name: string; type: AccountType; confirmEmail: boolean };
}

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

function validFile(f: FormDataEntryValue | null): f is File {
  return f instanceof File && f.size > 0;
}
function fileOk(f: File): boolean {
  return f.size <= DOC_MAX_BYTES && (DOC_MIME_TYPES as readonly string[]).includes(f.type);
}

/**
 * Registo (regSubmit do protótipo), tudo no servidor:
 * 1. valida (mesmas regras e mensagens do protótipo);
 * 2. cria a conta no Supabase Auth (fica com sessão iniciada);
 * 3. com a service role: dados do perfil, pedido de conta e — só Cliente e Família — o papel na hora.
 *    (A BD não deixa ninguém dar papéis a si próprio; por isso é o servidor que o faz, depois de validar o tipo.)
 * 4. guarda os documentos no bucket privado. Se algo falhar a meio, a conta criada é apagada.
 * Tudo fica em audit_log pelos triggers de account_requests e user_area_roles.
 */
export async function register(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const str = (k: string) => String(formData.get(k) ?? "");
  const type = str("type");
  const extra: Record<string, string> = {};
  for (const k of ["profession", "nif", "years", "company", "licence", "licenceClass", "order", "municipality", "land"]) extra[k] = str(k);
  extra.activity = formData.get("activity") ? "yes" : "no";

  const cat = await getCatalog();
  const v = validateRegistration({
    type,
    name: str("name"),
    email: str("email"),
    phone: str("phone"),
    district: str("district"),
    password: str("password"),
    terms: formData.get("terms") === "on",
    extra,
  }, cat.districts());
  if (!v.ok) return { error: v.error };
  const data = v.data;
  const info = ACCOUNT_TYPE_INFO[data.type];

  const files = requiredDocs(cat, data.type)
    .map((doc) => ({ doc, file: formData.get(`doc_${doc}`) }))
    .filter((x): x is { doc: string; file: File } => validFile(x.file));
  if (files.some((x) => !fileOk(x.file))) return { error: "file" };

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: { data: { name: data.name } },
  });
  if (authError || !auth.user) {
    const exists = authError?.code === "user_already_exists" || /already registered/i.test(authError?.message ?? "");
    return { error: exists ? "exists" : "server" };
  }
  // Com confirmação de email ligada, um email repetido devolve um utilizador sem identidades.
  if (auth.user.identities && auth.user.identities.length === 0) return { error: "exists" };

  const userId = auth.user.id;
  const admin = createServiceClient();
  const uploaded: string[] = [];
  try {
    const { error: pErr } = await admin
      .from("profiles")
      .update({ name: data.name, phone: data.phone, district: data.district, gdpr_consent_at: new Date().toISOString() })
      .eq("id", userId);
    if (pErr) throw pErr;

    const { data: req, error: rErr } = await admin
      .from("account_requests")
      .insert({
        user_id: userId,
        requested_type: data.type,
        area: info.area,
        requested_role: info.role,
        data: data.extra,
        status: info.auto ? "approved" : "pending",
        decided_at: info.auto ? new Date().toISOString() : null,
      })
      .select("id")
      .single();
    if (rErr || !req) throw rErr ?? new Error("account_requests");

    if (info.auto) {
      const { error: roleErr } = await admin.from("user_area_roles").insert({ user_id: userId, area: info.area, role: info.role });
      if (roleErr) throw roleErr;
    }

    for (const { doc, file } of files) {
      const path = `${userId}/${req.id}/${doc}-${Date.now()}.${EXT[file.type]}`;
      const { error: upErr } = await admin.storage.from(REGISTRATION_BUCKET).upload(path, file, { contentType: file.type });
      if (upErr) throw upErr;
      uploaded.push(path);
      const { error: dErr } = await admin
        .from("account_documents")
        .insert({ request_id: req.id, user_id: userId, doc_type: doc, storage_path: path, file_name: file.name.slice(0, 200) });
      if (dErr) throw dErr;
    }
  } catch (e) {
    console.error("registo falhou; a apagar a conta criada", e);
    await supabase.auth.signOut();
    if (uploaded.length) await admin.storage.from(REGISTRATION_BUCKET).remove(uploaded);
    await admin.auth.admin.deleteUser(userId);
    return { error: "server" };
  }

  if (info.auto && auth.session) {
    redirect(tabsFor(info.area, info.role, false)[0]?.href ?? "/");
  }
  return { sent: { name: data.name, type: data.type, confirmEmail: !auth.session } };
}

export interface UploadState {
  ok?: boolean;
  error?: "file" | "server";
}

/**
 * Ecrã de estado: enviar um documento em falta (ou o que a equipa pediu).
 * Usa a sessão do utilizador: o RLS e as políticas do Storage só deixam escrever na sua pasta e
 * no seu pedido em aberto. Se a equipa tinha pedido informação, o pedido volta a "em análise".
 */
export async function uploadDocument(_prev: UploadState, formData: FormData): Promise<UploadState> {
  const me = await getAccess();
  const req = await getMyAccountRequest();
  if (!me || !req || (req.status !== "pending" && req.status !== "info")) return { error: "server" };

  const doc = String(formData.get("doc") ?? "");
  const allowed = [...requiredDocs(await getCatalog(), req.requested_type), "other"];
  const file = formData.get("file");
  if (!allowed.includes(doc) || !validFile(file) || !fileOk(file)) return { error: "file" };

  const supabase = await createClient();
  const path = `${me.userId}/${req.id}/${doc}-${Date.now()}.${EXT[file.type]}`;
  const { error: upErr } = await supabase.storage.from(REGISTRATION_BUCKET).upload(path, file, { contentType: file.type });
  if (upErr) return { error: "server" };
  const { error: dErr } = await supabase
    .from("account_documents")
    .insert({ request_id: req.id, user_id: me.userId, doc_type: doc, storage_path: path, file_name: file.name.slice(0, 200) });
  if (dErr) return { error: "server" };

  if (req.status === "info") {
    const { error: sErr } = await supabase.from("account_requests").update({ status: "pending" }).eq("id", req.id);
    if (sErr) return { error: "server" };
  }
  revalidatePath("/registo/estado");
  return { ok: true };
}
