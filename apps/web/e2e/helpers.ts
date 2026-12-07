import { expect, type Browser, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "Demo1234!";

/** Abre um contexto novo (como outra janela) e entra com uma conta de demonstração. */
export async function loginAs(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Palavra-passe").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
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
