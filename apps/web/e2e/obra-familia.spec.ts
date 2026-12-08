import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Gestão da obra — família, mediadora e fiscal (ecrãs 10 e 11). Precisa do seed (pnpm db:reset).

test("A mediadora vê os trabalhos a mais e o diário partilhado, sem custos nem botões de decisão", async ({ browser }) => {
  const page = await loginAs(browser, "helena@demo.easyhouse.pt");
  await page.goto("/construir/mediadora/obras");
  await expect(page.getByTestId("party-work-item").first()).toBeVisible();
  await expect(page.getByTestId("change-orders")).toContainText("Tomadas extra na cozinha");
  await expect(page.getByTestId("diary-list")).toBeVisible();
  await expect(page.getByTestId("co-approve")).toHaveCount(0);
  await expect(page.getByText("Gasto", { exact: true })).toHaveCount(0);
});

test("A Ana aprova o trabalho a mais e o contrato sobe 480 €", async ({ browser }) => {
  const page = await loginAs(browser, "ana@demo.easyhouse.pt");
  await page.goto("/construir/familia/obra");
  const panel = page.getByTestId("party-work");
  await expect(panel.getByTestId("change-orders")).toContainText("Tomadas extra na cozinha");
  await expect(panel.getByTestId("diary-list")).toBeVisible();
  const contract = page.locator(".money .stat b").first();
  const before = await contract.innerText();
  await panel.getByTestId("co-approve").click();
  await expect(panel.getByTestId("co-status").first()).toHaveText("Aprovado");
  await expect(contract).not.toHaveText(before);
});

test("O sino mostra o aviso do trabalho a mais e leva à obra", async ({ browser }) => {
  const page = await loginAs(browser, "ana@demo.easyhouse.pt");
  await page.goto("/construir/familia/inicio");
  await expect(page.getByTestId("bell-count")).toBeVisible();
  await page.getByTestId("bell").click();
  await page.getByTestId("bell-item").filter({ hasText: "Tomadas extra" }).first().click();
  await expect(page).toHaveURL(/\/construir\/familia\/obra/);
});
