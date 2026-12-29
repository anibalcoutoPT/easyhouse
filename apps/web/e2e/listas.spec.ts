import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Backoffice "Listas" (mockup 12): cada admin vê as suas listas; item novo numa lista editável; numa lista
// "Com regras" a alteração pede confirmação e motivo.

test("João (admin de Construir) gere as listas de Construir", async ({ browser }) => {
  const joao = await loginAs(browser, "joao@demo.easyhouse.pt");
  await joao.goto("/admin/construir/listas?l=typologies");
  await expect(joao.getByTestId("list-link-cg_stages")).toBeVisible();
  await expect(joao.getByTestId("list-link-service_categories")).toHaveCount(0);
  await expect(joao.getByTestId("list-kind")).toHaveText("Editável");
  await expect(joao.getByTestId("list-kinds-help")).toContainText("Com regras");

  // Novo item numa lista editável, e apagá-lo (nunca foi usado).
  await joao.getByTestId("list-new").click();
  await joao.getByTestId("item-pt").fill("T7 de teste");
  await joao.getByTestId("item-save").click();
  const row = joao.getByTestId("list-item").filter({ hasText: "T7 de teste" });
  await expect(row).toBeVisible();
  await expect(row.getByTestId("list-translations")).toHaveText("1 de 10");
  await row.getByRole("button", { name: "Apagar" }).click();
  await joao.getByRole("dialog").getByRole("button", { name: "Apagar" }).click();
  await expect(row).toHaveCount(0);

  // Lista com regras: desativar pede motivo; sem motivo o botão fica desligado.
  await joao.goto("/admin/construir/listas?l=finishes");
  await expect(joao.getByTestId("list-kind")).toHaveText("Com regras");
  const superior = joao.getByTestId("list-item").filter({ hasText: "Superior" });
  await superior.getByTestId("list-active").click();
  await expect(joao.getByText("Esta alteração só vale para registos novos")).toBeVisible();
  await expect(joao.getByTestId("rules-confirm")).toBeDisabled();
  await joao.getByTestId("rules-reason").fill("Teste E2E");
  await joao.getByTestId("rules-confirm").click();
  await expect(superior.getByTestId("list-active")).not.toBeChecked();
  // Volta a ativar (deixa a BD como estava).
  await superior.getByTestId("list-active").click();
  await joao.getByTestId("rules-reason").fill("Fim do teste E2E");
  await joao.getByTestId("rules-confirm").click();
  await expect(superior.getByTestId("list-active")).toBeChecked();
});

test("Marta (admin de Serviços) não vê as listas de Construir", async ({ browser }) => {
  const marta = await loginAs(browser, "marta@demo.easyhouse.pt");
  await marta.goto("/admin/servicos/listas");
  await expect(marta.getByTestId("list-link-service_categories")).toBeVisible();
  await expect(marta.getByTestId("list-link-typologies")).toHaveCount(0);
});
