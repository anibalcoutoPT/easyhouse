// Ambiente da aplicação: "local" | "staging" | "production" (NEXT_PUBLIC_APP_ENV).
// Sem valor conta como produção: nada de demonstração por engano.
export const APP_ENV = process.env.NEXT_PUBLIC_APP_ENV ?? "production";

/** Contas de demonstração, "Trocar de utilizador" e a página /ui só em local e staging. */
export const IS_DEMO = APP_ENV === "local" || APP_ENV === "staging";
