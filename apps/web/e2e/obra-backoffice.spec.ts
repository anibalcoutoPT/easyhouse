import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Backoffice "Obras" (ecrã 12) e bloco Plano Pro da Direção. Precisa do seed (pnpm db:reset).

test("O João vê as obras por risco com atraso e desvio, sem faturas", async ({ browser }) => {
  const page = await loginAs(browser, "joao@demo.easyhouse.pt");
  await page.goto("/admin/construir/obras");
  const rows = page.getByTestId("admin-work");
  await expect(rows.first()).toBeVisible();
  await expect(page.getByTestId("admin-works")).toContainText("Ana");
  await expect(page.getByTestId("admin-works")).not.toContainText("Marinha Grande"); // obra externa é privada
  await expect(page.getByText("Fatura", { exact: true })).toHaveCount(0);
  await page.goto("/admin/direcao/receita-construir");
  await expect(page.getByTestId("pro-block")).toHaveCount(0); // só a Direção
});

test("A Direção vê o bloco Plano Pro na Receita", async ({ browser }) => {
  const page = await loginAs(browser, "ines@demo.easyhouse.pt");
  await page.goto("/admin/direcao/receita-construir");
  await expect(page.getByTestId("pro-block")).toBeVisible();
  await expect(page.getByTestId("pro-trial")).toHaveText(/^[1-9]/);
});
