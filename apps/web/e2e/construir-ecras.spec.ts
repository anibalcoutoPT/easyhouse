import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Restantes ecrãs de Construir do doc 08: simulador, documentos, comparação, perfil e ofertas ECO do construtor.
test("simulador: valores do protótipo e apoios por regra", async ({ browser }) => {
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/simulador");
  await expect(ana.getByTestId("sim-range")).toHaveText(/117\s?000\s€ a 137\s?000\s€/);
  await expect(ana.getByTestId("supports").locator(".item")).toHaveCount(5);
  await ana.getByLabel("Idade dos titulares").selectOption("over");
  await ana.getByLabel("Com crédito").selectOption("no");
  await expect(ana.getByTestId("supports").locator(".item")).toHaveCount(2);
  await ana.getByLabel("Solução").selectOption("wood");
  await expect(ana.getByText("4 meses")).toBeVisible();
  await ana.getByRole("link", { name: "Ver construtores" }).click();
  await expect(ana).toHaveURL(/dist=Leiria&eco=1/);
  await expect(ana.getByTestId("builder-card")).toHaveCount(1);
});

test("construtores: comparar e pedir opinião à Helena", async ({ browser }) => {
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/construtores");
  await ana.getByTestId("builder-card").filter({ hasText: "Madeira Viva Casas" }).getByLabel("Comparar").check();
  await ana.getByTestId("builder-card").filter({ hasText: "Porto Steel Homes" }).getByLabel("Comparar").check();
  await expect(ana.getByRole("heading", { name: "Comparação" })).toBeVisible();
  await ana.getByRole("button", { name: "Pedir opinião à Helena" }).click();
  await expect(ana.getByText("Pergunta enviada à Helena")).toBeVisible();
});

test("documentos: a família carrega um ficheiro para o Storage privado", async ({ browser }) => {
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/documentos");
  await ana.getByLabel("Documento").selectOption("technical_sheet");
  await ana.getByLabel("Ficheiro").setInputFiles({ name: "ficha-tecnica.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%E2E\n") });
  await ana.getByRole("button", { name: "Carregar" }).click();
  await expect(ana.getByText("Documento enviado. A mediadora valida em breve.")).toBeVisible();
  const row = ana.getByTestId("family-docs").locator(".item", { hasText: "Ficha técnica da habitação" });
  await expect(row.getByText("Enviado", { exact: true })).toBeVisible();
  await expect(row).toContainText("ficha-tecnica.pdf");
});

test("construtor: perfil e capacidade e nova oferta ECO", async ({ browser }) => {
  const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await paulo.goto("/construir/construtor/perfil");
  await paulo.getByLabel("€/m² mínimo").fill("1300");
  await paulo.getByRole("button", { name: "Guardar" }).click();
  await expect(paulo.getByText("O mínimo tem de ser menor que o máximo.")).toBeVisible();
  await paulo.getByLabel("€/m² mínimo").fill("960");
  await paulo.getByLabel("Obras em curso").fill("4");
  await paulo.getByRole("button", { name: "Guardar" }).click();
  await expect(paulo.getByText("Perfil atualizado")).toBeVisible();
  await paulo.reload();
  await expect(paulo.locator("article.card .kv")).toContainText("960–1250");

  await paulo.goto("/construir/construtor/ofertas-eco");
  await paulo.getByLabel("Tipologias").fill("T3 e T4");
  await paulo.getByLabel("€/m² chave na mão").fill("1090");
  await paulo.getByRole("button", { name: "Submeter para validação" }).click();
  await expect(paulo.getByText("Falta cumprir todos os requisitos.")).toBeVisible();
  for (const name of ["Pré-certificado energético A ou A+ carregado", "Lista do que está e não está incluído", "Pelo menos 2 soluções ecológicas"]) {
    await paulo.getByLabel(name).check();
  }
  await paulo.getByRole("button", { name: "Submeter para validação" }).click();
  await expect(paulo.getByText(/Oferta E-\d+ submetida para validação/)).toBeVisible();
  await expect(paulo.getByTestId("eco-offer").filter({ hasText: "T3 e T4" }).getByText("Em validação")).toBeVisible();
});

test("início: a família marca a sua tarefa; as da mediadora ficam bloqueadas", async ({ browser }) => {
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/inicio");
  const task = ana.getByLabel(/Escolher azulejos da casa de banho/);
  await task.check();
  await expect(ana.locator("nav").getByRole("link", { name: /Início/ })).not.toContainText("1");
  await task.uncheck();
  await expect(ana.getByLabel(/Confirmar com o banco a tranche/)).toBeDisabled();
});
