// Serviços (V.serv_* do protótipo): estados das marcações, ícones das profissões e formatação.
// Textos em packages/i18n: booking.status.*, profession.*, problem.*, serv.*, urg.*, maint.*.

export const BOOKING_STATUSES = [
  "requested", "confirmed", "on_the_way", "done", "paid", "reviewed", "cancelled", "disputed",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export type BookingKind = "service" | "visit" | "urgent" | "quote";

/** Linha de estado (btrack do protótipo): Pedido enviado → Confirmado → A caminho → Trabalho feito → Pago e concluído. */
export const BOOKING_TRACK = ["requested", "confirmed", "on_the_way", "done", "paid"] as const;

/** Posição na linha de estado ("reviewed" conta como pago; "disputed" fica em "Trabalho feito"). */
export function trackIndex(status: BookingStatus): number {
  if (status === "reviewed") return BOOKING_TRACK.indexOf("paid");
  if (status === "disputed") return BOOKING_TRACK.indexOf("done");
  return (BOOKING_TRACK as readonly string[]).indexOf(status);
}

/** Ações do cliente em "Os meus serviços" para cada estado (V.serv_cliente_marcacoes). */
export function clientActions(status: BookingStatus, guaranteeUntil: string | null, now = new Date()) {
  const inGuarantee = Boolean(guaranteeUntil && new Date(guaranteeUntil) >= now);
  return {
    cancel: status === "requested" || status === "confirmed",
    release: status === "done",
    somethingWrong: status === "done",
    review: status === "paid",
    guarantee: (status === "paid" || status === "reviewed") && inGuarantee,
  };
}

/** Próximo estado que o profissional pode dar (Agenda e Pedidos novos). */
export function professionalNext(status: BookingStatus): BookingStatus | null {
  return status === "confirmed" ? "on_the_way" : status === "on_the_way" ? "done" : null;
}

/** Ícones de traço das profissões (CATS do protótipo, 3.º elemento). */
export const CATEGORY_ICON: Record<string, string> = {
  plumber: "M14.5 3.5a4.5 4.5 0 0 0-4.2 6.1L3.5 16.4l3 3 6.8-6.8a4.5 4.5 0 0 0 6.1-4.2l-2.7 2.7-2.6-.6-.6-2.6z",
  electrician: "M13 2 5 13.5h6L10 22l8-11.5h-6z",
  carpenter: "M3 21l9.5-9.5M14 4l6 6-3 3-6-6zM10.5 7.5l6 6",
  painter: "M4 4h13v5H4zM17 6.5h3v5h-9v3.5M10 15h2v6h-2z",
  mason: "M3 6h18v12H3zM3 12h18M9 6v6M15 12v6",
  locksmith: "M8 15a4 4 0 1 1 3.6-5.7H21v3h-2v2h-3v-2h-4.4A4 4 0 0 1 8 15z",
  hvac: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9",
  glazier: "M4 4h16v16H4zM12 4v16M4 12h16",
  drains: "M12 3c3.2 4.2 6 7.3 6 11a6 6 0 0 1-12 0c0-3.7 2.8-6.8 6-11z",
  cleaning: "M14 3l-3 9M6.5 12h9l2 9h-13z",
  gardening: "M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7",
  handyman: "M3 9h18v11H3zM8 9V5.5h8V9M3 14h18",
};

/** Opções de "Ajuste aos preços fechados" (Perfil e preços). */
export const PRICE_FACTORS = [0.9, 1, 1.1] as const;

/** Preço fechado efetivo: preço × ajuste, em euros inteiros (igual a create_booking na BD). */
export function effectivePrice(priceCents: number, factor: number): number {
  return Math.round((priceCents * factor) / 100) * 100;
}

/** Taxa de serviço paga pelo cliente sobre preço + deslocação (resumo do bookForm). */
export function clientFee(baseCents: number, clientFeePct: number): number {
  return Math.round((baseCents * clientFeePct) / 100);
}

const intlLocale = (locale: string) => (locale === "en" ? "en-GB" : "pt-PT");

/** € como no protótipo: sem cêntimos quando o valor é inteiro. */
export function formatEur(cents: number, locale: string): string {
  const whole = cents % 100 === 0;
  return (cents / 100).toLocaleString(intlLocale(locale), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
}

/** Avaliação "4,9" / "4.9". */
export function formatRating(rating: number, locale: string): string {
  return rating.toLocaleString(intlLocale(locale), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export const SERVICES_TZ = "Europe/Lisbon";

function dayKey(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: SERVICES_TZ }); // AAAA-MM-DD
}

/** Dias de calendário (em Lisboa) entre hoje e a data. */
export function daysFromToday(iso: string, now = new Date()): number {
  const a = Date.parse(dayKey(now));
  const b = Date.parse(dayKey(new Date(iso)));
  return Math.round((b - a) / 86_400_000);
}

/**
 * Partes do rótulo de uma vaga como no protótipo: "Hoje 16:00", "Amanhã 09:00", "Qui 15:00", "18/11 10:00".
 * Devolve { kind, time, day } para a interface traduzir (slot.today / slot.tomorrow / slot.day).
 */
export function slotParts(iso: string, locale: string, now = new Date()) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("pt-PT", { timeZone: SERVICES_TZ, hour: "2-digit", minute: "2-digit" });
  const diff = daysFromToday(iso, now);
  if (diff === 0) return { kind: "today" as const, time, day: "" };
  if (diff === 1) return { kind: "tomorrow" as const, time, day: "" };
  if (diff > 1 && diff < 7) {
    const wd = d.toLocaleDateString(intlLocale(locale), { timeZone: SERVICES_TZ, weekday: "short" }).replace(".", "").slice(0, 3);
    return { kind: "day" as const, time, day: wd.charAt(0).toUpperCase() + wd.slice(1) };
  }
  const day = d.toLocaleDateString("pt-PT", { timeZone: SERVICES_TZ, day: "2-digit", month: "2-digit" });
  return { kind: "day" as const, time, day };
}

/** "Ana Costa" → "Ana C." (avaliações e nomes curtos). */
export function shortName(name: string): string {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]}.` : (first ?? "");
}
