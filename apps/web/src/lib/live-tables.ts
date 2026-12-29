// Tabelas que cada papel ouve em tempo real (LiveRefresh). Ficam num módulo normal, e não no componente
// "use client": um componente de servidor que importe uma constante de um módulo de cliente recebe uma
// referência de cliente e não o array (BUILD_LIVE_TABLES[papel] dava undefined e a família, o construtor,
// a mediadora e a fiscal ficavam a ouvir as tabelas de Serviços).
export const SERVICES_LIVE_TABLES = ["bookings", "service_quote_requests", "service_proposals"];

/** Trabalho: as respostas às ofertas mudam dos dois lados (interesse, pedido de contacto, contratação). */
export const WORK_LIVE_TABLES = ["job_responses", "job_offers"];

/** Construir: só as tabelas que mudam o que cada papel vê (menos subscrições por janela). */
export const BUILD_LIVE_TABLES: Record<"family" | "builder" | "mediator" | "inspector", string[]> = {
  family: ["quote_requests", "quotes", "family_messages", "family_tasks", "appointments", "project_stages", "change_orders"],
  builder: ["quote_requests", "quotes", "project_stages", "site_entries", "time_entries", "change_orders"],
  mediator: ["family_messages", "family_tasks", "appointments", "families", "inspections", "support_cases", "change_orders"],
  inspector: ["inspections", "project_stages", "change_orders"],
};
