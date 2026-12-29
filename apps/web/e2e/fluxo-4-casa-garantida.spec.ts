import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

// Obra da Ana (Casa Garantida, com taxas na caução). A tabela da Receita lista também obras da gestão de obra
// ainda sem etapas pagas (0 € faturados), por isso lê-se a linha desta obra e não a primeira.
const ANA_WORK = "T3 LSF ECO, 128 m²";

// docs/08 §5, fluxo 4 — Casa Garantida:
// Paulo → Pedir vistoria → Sofia aprova → etapa paga → houseSVG da Ana ganha a camada seguinte →
// mensagem automática "Boas notícias: a etapa … foi aprovada…" → Receita Construir sobe.
// Parte do seed (pnpm db:reset): etapas 1–3 pagas e a vistoria da 4.ª já pedida à Sofia. Por isso a Sofia
// aprova primeiro a 4.ª; depois o Paulo pede a da 5.ª, a Sofia pede correções, o Paulo volta a pedir e a
// Sofia aprova. As janelas da Ana ficam abertas: a obra e a conversa atualizam-se em tempo real.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

// "Etapa aprovada. 18 600 € libertados." (o Intl separa com espaços não separáveis)
const APPROVED_18600 = /Etapa aprovada\. 18\s?600\s€ libertados\./;

const euros =(text: string | null) => Number((text ?? "").replace(/[^\d,]/g, "").replace(",", "."));

async function approveVisible(sofia: Page, stage: string) {
  const card = sofia.getByTestId("inspection").filter({ hasText: stage });
  for (const box of await card.locator("input.vchk").all()) await box.check();
  await card.getByLabel("Fotos").setInputFiles({ name: "visita.png", mimeType: "image/png", buffer: PNG });
  await expect(card.locator(".vprev img")).toHaveCount(1);
  await card.getByRole("button", { name: "Aprovar etapa" }).click();
}

test("fluxo 4: pedir vistoria, aprovar, pagar a etapa e ver a receita subir", async ({ browser }) => {
  // O fluxo mais longo da suite (4 contas, duas vistorias): em modo de desenvolvimento passa dos 2 minutos.
  test.setTimeout(300_000);
  // Direção: receita faturada antes
  const ines = await loginAs(browser, "ines@demo.easyhouse.pt");
  await ines.goto("/admin/direcao/receita-construir");
  const billedBefore = euros(await ines.getByTestId("revenue-project").filter({ hasText: ANA_WORK }).getByTestId("revenue-billed").textContent());
  expect(billedBefore).toBeGreaterThan(0);

  // Ana fica com a obra aberta
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/obra");
  await expect(ana.getByTestId("works-title")).toHaveText("A vossa casa: 3 de 7 etapas pagas");
  await expect(ana.getByTestId("works-house")).toHaveAttribute("data-done", "3");
  await expect(ana.getByText("Licença, estaleiro e seguro confirmados.")).toBeVisible();

  // Paulo: a 4.ª já está pedida
  const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await paulo.goto("/construir/construtor/painel");
  await expect(paulo.getByText("Vistoria de Cobertura e envolvente pedida à fiscal")).toBeVisible();

  // Sofia: checklist incompleta não aprova; completa, com foto, aprova e liberta 18 600 €
  const sofia = await loginAs(browser, "sofia@demo.easyhouse.pt");
  await sofia.goto("/construir/fiscal/vistorias");
  await expect(sofia.locator("nav").getByRole("link", { name: /Vistorias/ })).toContainText("1");
  const card4 = sofia.getByTestId("inspection").filter({ hasText: "Etapa 4: Cobertura e envolvente" });
  await expect(card4.getByText(/Libertação ao aprovar:/)).toContainText("18");
  await card4.getByRole("button", { name: "Aprovar etapa" }).click();
  await expect(card4.getByText("Confirme todos os pontos da checklist.")).toBeVisible();
  await approveVisible(sofia, "Etapa 4: Cobertura e envolvente");
  await expect(sofia.getByText(APPROVED_18600)).toBeVisible();
  await expect(sofia.getByText("Sem vistorias pendentes.", { exact: false })).toBeVisible();

  // Ana, em tempo real: 4 etapas pagas, a casa ganha a camada seguinte
  await expect(ana.getByTestId("works-title")).toHaveText("A vossa casa: 4 de 7 etapas pagas");
  await expect(ana.getByTestId("works-house")).toHaveAttribute("data-done", "4");
  await expect(ana.getByText("Etapa executada conforme projeto.")).toBeVisible();

  // Mensagem automática da Helena
  await ana.goto("/construir/familia/mediadora");
  await expect(ana.getByTestId("chat")).toContainText(
    'Boas notícias: a etapa "Cobertura e envolvente" foi aprovada pela fiscal e paga ao construtor.',
  );

  // Receita Construir sobe (1,5 % de 18 600 € = 279 €)
  await ines.reload();
  const billedAfter = euros(await ines.getByTestId("revenue-project").filter({ hasText: ANA_WORK }).getByTestId("revenue-billed").textContent());
  expect(Math.round((billedAfter - billedBefore) * 100)).toBe(27_900);

  // Paulo pede a vistoria da 5.ª; Sofia pede correções; Paulo volta a pedir; Sofia aprova
  await paulo.reload();
  await paulo.getByRole("button", { name: "Pedir vistoria: Instalações" }).click();
  await expect(paulo.getByText("Vistoria pedida à fiscal", { exact: true })).toBeVisible();
  await expect(paulo.getByText("Vistoria de Instalações pedida à fiscal")).toBeVisible();

  await sofia.reload();
  const card5 = sofia.getByTestId("inspection").filter({ hasText: "Etapa 5: Instalações" });
  await card5.getByLabel("Parecer").fill("Falta testar a rede elétrica.");
  await card5.getByRole("button", { name: "Pedir correções" }).click();
  await expect(sofia.getByText("Correções pedidas ao construtor")).toBeVisible();

  await paulo.reload();
  await expect(paulo.getByText("Correções pedidas").first()).toBeVisible();
  await paulo.getByRole("button", { name: "Pedir vistoria: Instalações" }).click();
  await expect(paulo.getByText("Vistoria de Instalações pedida à fiscal")).toBeVisible();

  await sofia.reload();
  await approveVisible(sofia, "Etapa 5: Instalações");
  await expect(sofia.getByText(APPROVED_18600)).toBeVisible();

  await sofia.goto("/construir/fiscal/relatorios");
  await expect(sofia.getByTestId("report").filter({ hasText: "Falta testar a rede elétrica." })).toContainText("Correções");

  await ana.goto("/construir/familia/obra");
  await expect(ana.getByTestId("works-title")).toHaveText("A vossa casa: 5 de 7 etapas pagas");
  await expect(ana.getByTestId("works-house")).toHaveAttribute("data-done", "5");
});
