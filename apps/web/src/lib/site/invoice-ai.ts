import "server-only";
import { normalizeInvoiceReading, type InvoiceReading } from "@easyhouse/shared";
import { getCatalog } from "@/lib/catalog";

// Leitura de faturas com o Claude (API da Anthropic), só no servidor. A chave é AI_API_KEY e nunca sai daqui.
// Pedido HTTP direto (sem o SDK, para não juntar dependências sem autorização).
// Saída JSON garantida com output_config.format (json_schema); o resultado volta a ser validado com zod
// (normalizeInvoiceReading) antes de chegar ao formulário — o construtor confirma ou corrige sempre.
// AI_MOCK=1 (só fora de produção) devolve uma leitura fixa, para os testes E2E não chamarem a API.

const MODEL = process.env.AI_MODEL || "claude-opus-5-5";
const API = "https://api.anthropic.com/v1/messages";

const nullable = (type: "string" | "integer") => ({ anyOf: [{ type }, { type: "null" }] });
// Os capítulos possíveis vêm da lista "Capítulos do orçamento" (só os ativos).
const schemaFor = (chapters: string[]) => ({
  type: "object",
  additionalProperties: false,
  required: ["supplier", "supplier_nif", "date", "net_cents", "vat_cents", "total_cents", "chapter_key"],
  properties: {
    supplier: nullable("string"),
    supplier_nif: nullable("string"),
    date: nullable("string"),
    net_cents: nullable("integer"),
    vat_cents: nullable("integer"),
    total_cents: nullable("integer"),
    chapter_key: { anyOf: [{ type: "string", enum: chapters }, { type: "null" }] },
  },
});

const promptFor = (chapters: string[]) => `Esta é a foto ou o PDF de uma fatura portuguesa de uma obra de construção de uma casa.
Extrai: nome do fornecedor (supplier), NIF do fornecedor com 9 dígitos (supplier_nif, não o NIF do cliente),
data da fatura em AAAA-MM-DD (date), valor sem IVA, IVA e total em cêntimos de euro, como inteiros
(net_cents, vat_cents, total_cents; por exemplo 123,45 € = 12345).
Sugere o capítulo da obra (chapter_key) a que a despesa pertence, pelo que foi comprado:
${chapters.join(", ")}.
Usa null em qualquer campo que não consigas ler com segurança. Não inventes valores.`;

export type ReadResult =
  | { reading: InvoiceReading; mode: "ai" | "mock"; reason?: undefined }
  | { reading: null; mode: "manual"; reason: "nokey" | "pro" | "unreadable" | "error" | "type" };

export function aiMode(): "mock" | "ai" | "off" {
  if (process.env.AI_MOCK === "1" && process.env.NODE_ENV !== "production") return "mock";
  return process.env.AI_API_KEY ? "ai" : "off";
}

export const MOCK_READING: InvoiceReading = {
  supplier: "Materiais Leiria, Lda.", supplier_nif: "507123456", date: new Date().toISOString().slice(0, 10),
  net_cents: 25000, vat_cents: 5750, total_cents: 30750, chapter_key: "plumbing_gas",
};

const MEDIA: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

export function mediaTypeFor(path: string): string | null {
  return MEDIA[path.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

interface ApiResponse {
  stop_reason?: string;
  content?: { type: string; text?: string }[];
}

export async function readInvoice(bytes: ArrayBuffer, mediaType: string): Promise<ReadResult> {
  const mode = aiMode();
  if (mode === "mock") return { reading: MOCK_READING, mode: "mock" };
  if (mode === "off") return { reading: null, mode: "manual", reason: "nokey" };

  const chapters = (await getCatalog()).keys("quote_chapters");
  const data = Buffer.from(bytes).toString("base64");
  const file = mediaType === "application/pdf"
    ? { type: "document", source: { type: "base64", media_type: mediaType, data } }
    : { type: "image", source: { type: "base64", media_type: mediaType, data } };
  try {
    const res = await fetch(API, {
      method: "POST",
      signal: AbortSignal.timeout(60_000),
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.AI_API_KEY!,
        "anthropic-version": "2026-10-21",
        // Se o modelo recusar por engano, a API volta a tentar noutro modelo dentro do mesmo pedido.
        "anthropic-beta": "server-side-fallback-2026-07-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        fallbacks: "default",
        output_config: { effort: "low", format: { type: "json_schema", schema: schemaFor(chapters) } },
        messages: [{ role: "user", content: [file, { type: "text", text: promptFor(chapters) }] }],
      }),
    });
    if (!res.ok) {
      console.error("ler-fatura: a API respondeu", res.status);
      return { reading: null, mode: "manual", reason: "error" };
    }
    const body = (await res.json()) as ApiResponse;
    if (body.stop_reason !== "end_turn") return { reading: null, mode: "manual", reason: "unreadable" };
    const text = body.content?.find((b) => b.type === "text")?.text;
    const reading = text ? normalizeInvoiceReading(JSON.parse(text), chapters) : null;
    return reading ? { reading, mode: "ai" } : { reading: null, mode: "manual", reason: "unreadable" };
  } catch (e) {
    console.error("ler-fatura:", e instanceof Error ? e.name : "erro");
    return { reading: null, mode: "manual", reason: "error" };
  }
}
