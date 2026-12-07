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
