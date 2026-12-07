import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// docs/08 §5, fluxo 5 — Mediadora: Helena cria tarefa para a Ana → aparece em Próximos passos e no badge
// do Início. Inclui também a conversa em tempo real nos dois sentidos e o SOS Obra a chegar à carteira.
test("fluxo 5: tarefa da mediadora, mensagens em tempo real e SOS Obra", async ({ browser }) => {
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/inicio");
  const homeTab = ana.locator("nav").getByRole("link", { name: /Início/ });
  const before = Number((await homeTab.locator("em").textContent().catch(() => "0")) || 0);

  const helena = await loginAs(browser, "helena@demo.easyhouse.pt");
  await helena.goto("/construir/mediadora/familias");
  const card = helena.getByTestId("family-card").filter({ hasText: "Ana e Rui Costa" });
  await card.getByRole("button", { name: "Nova tarefa" }).click();
  const dialog = helena.getByRole("dialog");
  const title = `Escolher a cor da caixilharia ${Date.now() % 10000}`;
  await dialog.getByLabel("Tarefa").fill(title);
  await dialog.getByLabel("Quem faz").selectOption("family");
  const due = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
  await dialog.getByLabel("Prazo").fill(due);
  await dialog.getByRole("button", { name: "Adicionar" }).click();
  await expect(helena.getByText("Tarefa adicionada para Ana e Rui Costa")).toBeVisible();

  // Ana, em tempo real: Próximos passos e badge do Início
  await expect(ana.getByText(title)).toBeVisible();
  await expect(homeTab.locator("em")).toHaveText(String(before + 1));

  // Conversa: Ana escreve, Helena vê e responde com uma resposta rápida
  const msg = `Helena, podemos mudar a data da visita? ${Date.now() % 10000}`;
  await ana.goto("/construir/familia/mediadora");
  await ana.getByLabel("Mensagem").fill(msg);
  await ana.getByRole("button", { name: "Enviar" }).click();
  await expect(ana.getByTestId("chat")).toContainText(msg);

  await helena.goto("/construir/mediadora/mensagens");
  await expect(helena.getByTestId("chat")).toContainText(msg);
  await helena.getByRole("button", { name: "Podemos falar amanhã às 10h?" }).click();
  await expect(ana.getByTestId("chat")).toContainText("Podemos falar amanhã às 10h?");

  // SOS Obra → alerta na carteira → Marcar alerta tratado
  await ana.goto("/construir/familia/obra");
  await ana.getByRole("button", { name: "SOS Obra" }).click();
  await ana.getByRole("dialog").getByLabel("O que se passa?").fill("A equipa não aparece em obra há uma semana.");
  await ana.getByRole("dialog").getByRole("button", { name: "Enviar" }).click();
  await expect(ana.getByText(/SOS S-\d+ enviado à Helena e à equipa/)).toBeVisible();

  await helena.goto("/construir/mediadora/familias");
  await expect(card.getByText("SOS Obra aberto")).toBeVisible();
  await card.getByRole("button", { name: "Marcar alerta tratado" }).click();
  await expect(helena.getByText("Alerta tratado", { exact: true })).toBeVisible();
  await expect(card.getByText("SOS Obra aberto")).toHaveCount(0);

  // Avançar fase e agenda
  await helena.goto("/construir/mediadora/agenda");
  await expect(helena.getByTestId("agenda-item").first()).toBeVisible();
});
