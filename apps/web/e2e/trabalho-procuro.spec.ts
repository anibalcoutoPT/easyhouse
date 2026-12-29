import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

// Trabalho (Parte 3): uma pessoa nova faz o percurso todo — registo → ofertas → interesse — em pt-PT e em romeno.
// A parte da empresa (pedir para falar, contratar) está em trabalho-recrutar.spec.ts (Parte 4).

type Texts = {
  lang: string; trade: string; years: string; next: string; district: string; whole?: never; concelho: string;
  now: string; name: string; email: string; password: string; consent: RegExp; submit: string; interest: string;
  sent: RegExp; offersTitle: string; applications: string; stateSent: string;
};

const PT: Texts = {
  lang: "Português", trade: "Pedreiro", years: "3–5 anos", next: "Continuar", district: "Distrito", concelho: "Gondomar",
  now: "Já", name: "Nome", email: "Email", password: "Palavra-passe", consent: /Aceito que a EasyHouse guarde/,
  submit: "Ver ofertas para mim", interest: "Tenho interesse", sent: /Enviado\. A Ribeiro & Filhos/,
  offersTitle: "Ofertas para mim", applications: "As minhas candidaturas", stateSent: "Enviado",
};
const RO: Texts = {
  lang: "Română", trade: "Zidar", years: "3–5 ani", next: "Continuă", district: "District", concelho: "Gondomar",
  now: "Imediat", name: "Nume", email: "E-mail", password: "Parolă", consent: /Sunt de acord ca EasyHouse/,
  submit: "Vezi ofertele pentru mine", interest: "Sunt interesat", sent: /Trimis\. Ribeiro & Filhos/,
  offersTitle: "Oferte pentru mine", applications: "Candidaturile mele", stateSent: "Trimis",
};

async function journey(page: Page, x: Texts, email: string) {
  await page.goto("/trabalho/comecar");
  await page.getByRole("button", { name: x.lang, exact: true }).click();
  await page.getByLabel(x.trade, { exact: true }).check();
  await page.getByRole("button", { name: x.years }).click();
  await page.getByRole("button", { name: x.next }).click();
  await page.getByLabel(x.district).selectOption({ label: "Porto" });
  await page.getByLabel(x.concelho, { exact: true }).check();
  await page.getByRole("button", { name: x.next }).click();
  await page.getByRole("button", { name: x.now, exact: true }).click();
  await page.getByRole("button", { name: x.next }).click();
  await page.getByLabel(x.name, { exact: true }).fill("Teste Trabalho");
  await page.getByLabel(x.email, { exact: true }).fill(email);
  await page.getByLabel(x.password, { exact: true }).fill("Teste1234!");
  await page.getByLabel(x.consent).check();
  await page.getByRole("button", { name: x.submit }).click();

  await expect(page).toHaveURL(/\/trabalho\/procuro\/ofertas/);
  await expect(page.getByRole("heading", { name: x.offersTitle })).toBeVisible();
  const card = page.getByTestId("work-offer").filter({ hasText: x.trade });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("1.450–1.650");
  await expect(page.getByTestId("work-offer").and(page.locator('[data-kind="subcontract"]'))).toHaveCount(0);

  await card.click();
  // A primeira abertura do detalhe compila a rota no modo de desenvolvimento.
  await expect(page).toHaveURL(/\/trabalho\/procuro\/ofertas\/[0-9a-f-]{36}/, { timeout: 60_000 });
  await expect(page.getByTestId("company-block")).toContainText("508123456");
  await page.getByRole("button", { name: x.interest }).click();
  await expect(page.getByText(x.sent)).toBeVisible();

  await page.goto("/trabalho/procuro/candidaturas");
  await expect(page.getByTestId("work-application")).toHaveAttribute("data-state", "sent");
  await expect(page.getByTestId("work-application")).toContainText(x.stateSent);
}

for (const [name, x] of [["pt-PT", PT], ["ro", RO]] as const) {
  test(`trabalhador novo: registo → ofertas → interesse (${name})`, async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await journey(page, x, `trabalho-${name.toLowerCase()}-${Date.now()}@demo.easyhouse.pt`);
    await context.close();
  });
}

test("trabalhar legalmente: links oficiais e nada guardado", async ({ browser }) => {
  const page = await loginAs(browser, "andrei@demo.easyhouse.pt");
  await page.goto("/trabalho/procuro/legal");
  await expect(page.getByRole("link", { name: "Portal das Finanças" })).toHaveAttribute("href", "https://www.portaldasfinancas.gov.pt/");
  await expect(page.getByText("Sinais de alerta")).toBeVisible();
});
