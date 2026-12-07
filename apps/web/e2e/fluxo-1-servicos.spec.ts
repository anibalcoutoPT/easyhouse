import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// docs/08 §5, fluxo 1 — Serviços:
// Carla → Procurar → Cozinha → Torneira a pingar → Miguel → Marcar → Miguel aceita → Estou a caminho →
// Trabalho concluído → Carla confirma e paga → avalia → aparece nos Ganhos do Miguel.
// (A Receita da Direção entra no teste quando existir, na Etapa 3.)
// As duas janelas ficam abertas ao mesmo tempo: os estados chegam à Carla em tempo real, sem recarregar.
test("fluxo 1: marcação de Serviços de ponta a ponta", async ({ browser }) => {
  const tag = `E2E ${Date.now()}`;

  const carla = await loginAs(browser, "carla@demo.easyhouse.pt");
  await carla.goto("/servicos/cliente/procurar");
  await carla.getByRole("button", { name: "Cozinha", exact: true }).click();
  await carla.getByRole("button", { name: /Torneira a pingar/ }).click();
  await carla.locator("article.card", { hasText: "Miguel Santos Canalizações" }).getByRole("button", { name: "Ver e marcar" }).click();

  const dialog = carla.getByRole("dialog");
  await dialog.getByRole("button", { name: "Marcar visita" }).click();
  await expect(dialog.getByRole("radio").first()).toBeChecked();
  const desc = dialog.getByLabel("Descreva o problema");
  await expect(desc).toHaveValue(/Torneira a pingar \(cozinha\)/);
  await desc.fill(`Torneira a pingar (cozinha). Pinga mesmo fechada. ${tag}`);
  await dialog.getByRole("button", { name: "Confirmar marcação" }).click();

  await expect(carla).toHaveURL(/\/servicos\/cliente\/servicos/);
  const booking = carla.getByTestId("booking").filter({ hasText: tag });
  await expect(booking.locator(".bd").first()).toHaveText("Pedido enviado");

  // Miguel, noutra janela
  const miguel = await loginAs(browser, "miguel@demo.easyhouse.pt");
  await miguel.goto("/servicos/profissional/pedidos");
  await miguel.getByTestId("new-booking").filter({ hasText: tag }).getByRole("button", { name: "Aceitar" }).click();
  await expect(booking.locator(".bd").first()).toHaveText("Confirmado"); // tempo real na janela da Carla

  await miguel.goto("/servicos/profissional/agenda");
  const job = miguel.getByTestId("agenda-booking").filter({ hasText: tag });
  await job.getByRole("button", { name: "Estou a caminho" }).click();
  await expect(booking.locator(".bd").first()).toHaveText("A caminho");
  await job.getByRole("button", { name: "Trabalho concluído" }).click();
  await expect(booking.locator(".bd").first()).toHaveText("Trabalho feito");

  // Carla confirma, paga (simulado sem chaves Stripe) e avalia
  await booking.getByRole("button", { name: "Confirmar e libertar pagamento" }).click();
  await expect(booking.locator(".bd").first()).toHaveText("Pago e concluído");
  await booking.getByRole("button", { name: "Avaliar", exact: true }).click();
  await carla.getByRole("dialog").getByRole("button", { name: "Publicar avaliação" }).click();
  await expect(booking.getByText("Avaliado", { exact: true })).toBeVisible();
  await expect(booking.getByRole("button", { name: "Usar a garantia" })).toBeVisible();

  // Aparece nos Ganhos do Miguel
  await miguel.goto("/servicos/profissional/ganhos");
  await expect(miguel.getByTestId("payment-row").filter({ hasText: "Carla Mendes" }).first()).toBeVisible();
});
