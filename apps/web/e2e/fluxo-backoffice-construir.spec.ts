import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

// Obra da Ana (Casa Garantida, com taxas na caução). A tabela da Receita lista também obras da gestão de obra
// ainda sem etapas pagas (0 € faturados), por isso lê-se a linha desta obra e não a primeira.
const ANA_WORK = "T3 LSF ECO, 128 m²";

// Etapa 6 — backoffice de Construir (V.casa_admin_*), a partir do seed (pnpm db:reset):
//  1. João (admin de Construir) aprova a Construções Vale do Tejo e atribui ECO à oferta E-214 da Casa Passiva
//     Alentejo; a Ana (família) passa a ver o construtor verificado e o selo ECO.
//  2. Inês (Direção) vê a Receita Construir subir depois de a Sofia (fiscal) aprovar uma etapa.
//  3. João resolve o caso S-88 e remove a avaliação denunciada D-7.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** "1 234,56 €" → cêntimos (o Intl separa os milhares com espaços não separáveis). */
const cents = (text: string | null) => Math.round(Number((text ?? "").replace(/[^\d,]/g, "").replace(",", ".")) * 100);

const tab = (page: Page, name: RegExp) => page.locator("nav").getByRole("link", { name });

test("João aprova um construtor e atribui ECO", async ({ browser }) => {
  const joao = await loginAs(browser, "joao@demo.easyhouse.pt");
  await joao.goto("/admin/construir/verificacao");
  await expect(joao.getByRole("heading", { name: "Verificação de construtores" })).toBeVisible();
  await expect(tab(joao, /Verificação/)).toContainText("1");

  const card = joao.getByTestId("pending-builder").filter({ hasText: "Construções Vale do Tejo" });
  await expect(card.getByText(/Decidir até/)).toBeVisible();
  // Sem todos os pontos não publica
  await card.getByLabel("Alvará válido no IMPIC").check();
  await card.getByRole("button", { name: "Aprovar e publicar" }).click();
  await expect(card.getByText("Confirme todos os pontos.")).toBeVisible();
  await card.getByLabel("Seguro de responsabilidade civil válido").check();
  await card.getByLabel("NIF corresponde ao nome").check();
  await card.getByLabel("Chamada de verificação feita").check();
  await card.getByRole("button", { name: "Aprovar e publicar" }).click();
  await expect(joao.getByText("Construtor publicado")).toBeVisible();
  await expect(joao.getByText("Fila vazia.")).toBeVisible();

  // Validação ECO: E-214 → Atribuir ECO
  await joao.goto("/admin/construir/eco");
  await expect(tab(joao, /Validação ECO/)).toContainText("1");
  const offer = joao.locator('[data-testid="eco-offer"][data-ref="E-214"]');
  await expect(offer).toContainText("Casa Passiva Alentejo");
  await offer.getByRole("button", { name: "Atribuir ECO", exact: true }).click();
  await expect(joao.getByText("Selo ECO atribuído")).toBeVisible();
  await expect(joao.getByText("Nada por validar.")).toBeVisible();

  // Métricas: um construtor verificado em Santarém
  await joao.goto("/admin/construir/metricas");
  await expect(joao.locator(".bar").filter({ hasText: "Santarém" }).locator("em")).toHaveText("1");

  // A família vê o construtor publicado e o selo ECO
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/construtores");
  const published = ana.getByTestId("builder-card").filter({ hasText: "Construções Vale do Tejo" });
  await expect(published.locator(".bd.ver")).toHaveText("Verificado");
  const eco = ana.getByTestId("builder-card").filter({ hasText: "Casa Passiva Alentejo" });
  await expect(eco.locator(".bd.eco")).toHaveText("ECO");
});

test("Inês vê a Receita Construir subir depois de a Sofia aprovar uma etapa", async ({ browser }) => {
  const ines = await loginAs(browser, "ines@demo.easyhouse.pt");
  await ines.goto("/admin/direcao/receita-construir");
  await expect(ines.getByTestId("revenue-year")).toContainText("por ano no cenário atual");
  const helena = ines.locator('[data-testid="revenue-mediator"][data-name="Helena Duarte"]');
  const billedBefore = cents(await ines.getByTestId("revenue-project").filter({ hasText: ANA_WORK }).getByTestId("revenue-billed").textContent());
  const helenaBefore = cents(await helena.getByTestId("revenue-mediator-billed").textContent());
  expect(billedBefore).toBeGreaterThan(0);
  expect(helenaBefore).toBe(billedBefore);

  // Se não houver vistoria pendente (o fluxo 4 já aprovou a 4.ª e a 5.ª), o Paulo pede a da etapa seguinte.
  const sofia = await loginAs(browser, "sofia@demo.easyhouse.pt");
  await sofia.goto("/construir/fiscal/vistorias");
  if (!(await sofia.getByTestId("inspection").count())) {
    const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
    await paulo.goto("/construir/construtor/painel");
    await paulo.getByRole("button", { name: /^Pedir vistoria: / }).first().click();
    await expect(paulo.getByText("Vistoria pedida à fiscal", { exact: true })).toBeVisible();
    await sofia.reload();
  }
  const card = sofia.getByTestId("inspection").first();
  const stage = Number(((await card.textContent()) ?? "").match(/Etapa (\d):/)![1]);
  for (const box of await card.locator("input.vchk").all()) await box.check();
  await card.getByLabel("Fotos").setInputFiles({ name: "visita.png", mimeType: "image/png", buffer: PNG });
  await expect(card.locator(".vprev img")).toHaveCount(1);
  await card.getByRole("button", { name: "Aprovar etapa" }).click();
  const approved = sofia.getByText(/Etapa aprovada\. .+ libertados\./);
  await expect(approved).toBeVisible();
  const stageCents = cents((await approved.textContent())!.replace(/^Etapa aprovada\./, ""));

  // Sobe 1,5 % da etapa paga (e, na entrega das chaves, a segunda metade da mediação: 1 % de 124 000 €)
  const expected = Math.round(stageCents * 0.015) + (stage === 7 ? 124_000 : 0);
  await ines.reload();
  const billedAfter = cents(await ines.getByTestId("revenue-project").filter({ hasText: ANA_WORK }).getByTestId("revenue-billed").textContent());
  expect(billedAfter - billedBefore).toBe(expected);
  expect(cents(await helena.getByTestId("revenue-mediator-billed").textContent()) - helenaBefore).toBe(expected);
  await expect(ines.getByTestId("revenue-billed-total")).toContainText("Faturado até hoje");
});

test("João resolve um caso de apoio e remove uma avaliação denunciada", async ({ browser }) => {
  const joao = await loginAs(browser, "joao@demo.easyhouse.pt");
  await joao.goto("/admin/construir/casos");
  const s88 = joao.locator('[data-testid="support-case"][data-ref="S-88"]');
  await expect(s88).toContainText("Assistente IA");
  await expect(s88).toContainText("Carla M.");
  await expect(s88).toContainText("Responder até amanhã, 10:00");
  await s88.getByRole("button", { name: "Marcar resolvido" }).click();
  await expect(joao.getByText("Caso resolvido")).toBeVisible();
  await expect(s88.getByText("Resolvido", { exact: true })).toBeVisible();

  await joao.goto("/admin/construir/moderacao");
  const d7 = joao.locator('[data-testid="review-report"][data-ref="D-7"]');
  await expect(d7).toContainText("Avaliação de 2 estrelas a Atlântico Obras");
  await expect(d7).toContainText("O construtor diz que este cliente nunca contratou a obra.");
  await d7.getByRole("button", { name: "Remover avaliação" }).click();
  await expect(joao.getByText("Avaliação removida")).toBeVisible();
  await expect(d7.getByText("Removida", { exact: true })).toBeVisible();

  // Só a Direção abre a Receita Construir
  await joao.goto("/admin/direcao/receita-construir");
  await expect(joao).not.toHaveURL(/receita-construir/);
});
