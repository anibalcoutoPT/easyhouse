import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Restantes ecrãs de Serviços do doc 08: Urgência, Pedir orçamentos (proposta do profissional lado a lado),
// Manutenção da casa e Perfil e preços.
test("pedir orçamentos: pedido → proposta do Miguel → escolher", async ({ browser }) => {
  const title = `Trocar torneiras E2E ${Date.now()}`;
  const carla = await loginAs(browser, "carla@demo.easyhouse.pt");
  await carla.goto("/servicos/cliente/orcamentos");
  await carla.getByLabel("O que precisa").fill(title);
  await carla.getByLabel("Categoria").selectOption("plumber");
  await carla.getByLabel("Detalhes").fill("Duas torneiras monocomando na cozinha.");
  await carla.getByRole("button", { name: "Pedir orçamentos" }).last().click();
  await expect(carla.getByText("Pedido enviado a 3 profissionais")).toBeVisible();
  const request = carla.locator(".panel", { hasText: title });
  await expect(request.getByText("À espera de propostas")).toBeVisible();

  const miguel = await loginAs(browser, "miguel@demo.easyhouse.pt");
  await miguel.goto("/servicos/profissional/pedidos");
  const req = miguel.locator(".panel", { hasText: title });
  await req.getByLabel("Valor (€)").fill("180");
  await req.getByLabel("Prazo").fill("1 dia");
  await req.getByLabel("Inclui").fill("Duas torneiras, instaladas e testadas.");
  await req.getByRole("button", { name: "Enviar proposta" }).click();
  await expect(miguel.locator(".panel", { hasText: title })).toHaveCount(0);

  // Tempo real: a proposta aparece na janela da Carla
  await expect(request.getByRole("row", { name: /Miguel Santos Canalizações/ })).toBeVisible();
  await request.getByRole("button", { name: "Escolher" }).click();
  await expect(request.getByText("Adjudicado")).toBeVisible();

  await carla.goto("/servicos/cliente/servicos");
  await expect(carla.getByTestId("booking").filter({ hasText: title })).toBeVisible();
});

test("urgência: chamar agora cria uma marcação", async ({ browser }) => {
  const carla = await loginAs(browser, "carla@demo.easyhouse.pt");
  await carla.goto("/servicos/cliente/urgencia");
  await carla.getByRole("button", { name: "Sem eletricidade" }).click();
  await expect(carla.getByText("Verifique se o diferencial disparou no quadro.")).toBeVisible();
  await carla.locator(".item", { hasText: "Eletro Pombal" }).getByRole("button", { name: "Chamar agora" }).click();
  await expect(carla).toHaveURL(/\/servicos\/cliente\/servicos/);
  await expect(carla.getByTestId("booking").filter({ hasText: "Urgência: Sem eletricidade" }).first()).toBeVisible();
});

test("manutenção: marcar agora abre Procurar filtrado", async ({ browser }) => {
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/servicos/cliente/manutencao");
  await ana.getByRole("button", { name: "Marcar agora" }).first().click();
  await expect(ana).toHaveURL(/\/servicos\/cliente\/procurar\?cat=hvac/);
  await expect(ana.locator("article.card", { hasText: "Frio Centro" })).toBeVisible();
});

test("perfil e preços: o profissional atualiza o preço por hora", async ({ browser }) => {
  const miguel = await loginAs(browser, "miguel@demo.easyhouse.pt");
  await miguel.goto("/servicos/profissional/perfil");
  await miguel.getByLabel("Preço por hora (€)").fill("27");
  await miguel.getByRole("button", { name: "Guardar" }).click();
  await expect(miguel.getByText("Perfil atualizado")).toBeVisible();
  await miguel.reload();
  await expect(miguel.locator("article.card .kv")).toContainText("27");
});
