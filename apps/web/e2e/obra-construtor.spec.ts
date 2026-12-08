import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Gestão da obra — web do construtor (ecrãs 5, 7, 8 e 9). Precisa do seed (pnpm db:reset).
// Não altera dados partilhados com outros testes além de uma despesa nova na obra da Ana.

test("Paulo vê as obras, o orçamentado vs real e regista uma despesa à mão", async ({ browser }) => {
  const page = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await page.goto("/construir/construtor/gestao");
  const cards = page.getByTestId("work-card");
  await expect(cards).toHaveCount(2); // obra da Ana + obra externa (Pro em teste)
  await expect(page.getByTestId("new-external")).toBeVisible();

  await cards.filter({ hasText: "Pombal" }).first().click();
  await expect(page.getByTestId("work-title")).toContainText("T3 LSF");
  await expect(page.getByTestId("work-light")).toBeVisible();
  await expect(page.getByTestId("bvr-foundations")).toBeVisible();
  const spentBefore = await page.getByTestId("money-spent").innerText();

  await page.getByTestId("register-expense").click();
  await page.getByTestId("expense-total").fill("123,45");
  await page.getByTestId("expense-supplier").fill("Drogaria do Teste");
  await page.getByTestId("expense-chapter").selectOption("plumbing_gas");
  await page.getByTestId("expense-save").click();
  await expect(page.getByTestId("money-spent")).not.toHaveText(spentBefore);

  await page.getByTestId("view-despesas").click();
  await expect(page.getByTestId("expense-list")).toContainText("Drogaria do Teste");
  await expect(page.getByTestId("export-csv")).toBeVisible();

  await page.getByTestId("view-hoje").click();
  await expect(page.getByTestId("entry-missing_material").first()).toBeVisible();
  await expect(page.getByTestId("diary-form")).toBeVisible();

  await page.getByTestId("view-extra").click();
  await expect(page.getByTestId("change-orders")).toContainText("Tomadas extra na cozinha");

  await page.goto("/construir/construtor/gestao/equipa");
  await expect(page.getByTestId("team-code")).toHaveText("RIB-4821");
  await expect(page.getByText("Tiago Marques")).toBeVisible();
});

test("Construtor Gratuito não cria obras externas nem exporta CSV", async ({ browser }) => {
  const page = await loginAs(browser, "nuno@demo.easyhouse.pt");
  await page.goto("/construir/construtor/gestao");
  await expect(page.getByTestId("work-card")).toHaveCount(2);
  await expect(page.getByTestId("new-external")).toHaveCount(0);
  await page.goto("/construir/construtor/gestao/nova");
  await expect(page.getByTestId("pro-notice")).toBeVisible();
  await page.goto("/construir/construtor/gestao");
  await page.getByTestId("work-card").first().click();
  await page.getByTestId("view-despesas").click();
  await expect(page.getByTestId("export-csv")).toHaveCount(0);
});
