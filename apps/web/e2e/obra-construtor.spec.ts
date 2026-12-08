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

// 1×1 PNG: a leitura é simulada (AI_MOCK=1 no servidor dos E2E), por isso o conteúdo não importa.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test("Registar despesa por foto: Pro lê a fatura; Gratuito preenche à mão", async ({ browser }) => {
  const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await paulo.goto("/construir/construtor/gestao");
  await paulo.getByTestId("work-card").filter({ hasText: "Pombal" }).first().click();
  await expect(paulo.getByTestId("work-title")).toContainText("T3 LSF");
  const spent = await paulo.getByTestId("money-spent").innerText();
  await paulo.getByTestId("register-expense").click();
  await paulo.getByTestId("expense-file").setInputFiles({ name: "fatura.png", mimeType: "image/png", buffer: PNG });
  await expect(paulo.getByTestId("expense-note")).toContainText("Lemos a fatura");
  await expect(paulo.getByTestId("expense-total")).toHaveValue("307,50");
  await expect(paulo.getByTestId("expense-nif")).toHaveValue("507123456");
  await expect(paulo.getByTestId("expense-chapter")).toHaveValue("plumbing_gas");
  await paulo.getByTestId("expense-save").click();
  await expect(paulo.getByTestId("money-spent")).not.toHaveText(spent);

  const nuno = await loginAs(browser, "nuno@demo.easyhouse.pt");
  await nuno.goto("/construir/construtor/gestao");
  await nuno.getByTestId("work-card").first().click();
  await nuno.getByTestId("register-expense").click();
  await nuno.getByTestId("expense-file").setInputFiles({ name: "fatura.png", mimeType: "image/png", buffer: PNG });
  await expect(nuno.getByTestId("expense-note")).toContainText("Plano Pro");
  await expect(nuno.getByTestId("expense-total")).toHaveValue("");
});
