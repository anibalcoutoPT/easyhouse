import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "Demo1234!";

// Janelas abertas pelo teste em curso. O browser vive o worker inteiro: sem isto, as janelas dos testes
// anteriores ficavam abertas, ligadas ao Realtime e a pedir a página a cada alteração da BD.
let openContexts: { testId: string; context: BrowserContext }[] = [];

/** Abre um contexto novo (como outra janela) e entra com uma conta de demonstração. */
export async function loginAs(browser: Browser, email: string): Promise<Page> {
  const testId = test.info().testId;
  const stale = openContexts.filter((c) => c.testId !== testId);
  openContexts = openContexts.filter((c) => c.testId === testId);
  await Promise.all(stale.map((c) => c.context.close().catch(() => undefined)));
  const context = await browser.newContext();
  openContexts.push({ testId, context });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Palavra-passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  // Em desenvolvimento, a primeira entrada compila a página de destino: dá-lhe tempo.
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });
  return page;
}

/** Variáveis públicas do Supabase (URL e chave anónima) lidas de .env.local, para consultas com RLS. */
export function publicSupabaseEnv(): { url: string; anonKey: string } {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require("node:fs") as typeof import("node:fs");
  const env: Record<string, string> = {};
  try {
    for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m) env[m[1]!] = m[2]!.trim();
    }
  } catch {
    // sem .env.local: usa as variáveis do ambiente
  }
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  };
}
