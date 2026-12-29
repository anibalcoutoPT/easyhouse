import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

// Trabalho (Parte 4): Recrutar.
//  * "Obras Rápidas" (em verificação) não publica;
//  * paulo publica, recebe o interesse de andrei, pede para falar, vê o número depois de andrei aceitar,
//    marca contratado e andrei confirma ("Juntar à equipa da obra" aparece; não se carrega para o teste poder repetir);
//  * uma oferta com "só portugueses" vai para revisão.

async function fillOffer(page: Page, notes: string) {
  await page.goto("/trabalho/recrutar/nova");
  await page.getByRole("button", { name: /^Emprego/ }).click();
  await page.getByRole("button", { name: "Pedreiro", exact: true }).click();
  await page.getByLabel("Distrito").selectOption({ label: "Porto" });
  await page.getByLabel("Concelho da obra").selectOption({ label: "Gondomar" });
  await page.getByLabel("Salário bruto mensal mínimo (€)").fill("1450");
  await page.getByLabel("Salário bruto mensal máximo (€)").fill("1650");
  await page.getByLabel(/^Notas/).fill(notes);
  await expect(page.getByTestId("worker-preview")).toContainText("Zidar");
  await expect(page.getByTestId("worker-preview")).toContainText("1.450–1.650");
  await page.getByRole("button", { name: "Publicar" }).click();
}

test("Obras Rápidas não publica antes de ser verificada", async ({ browser }) => {
  const rogerio = await loginAs(browser, "rogerio@demo.easyhouse.pt");
  await rogerio.goto("/trabalho/recrutar/perfil");
  await expect(rogerio.getByTestId("verification-state")).toHaveAttribute("data-state", "pending");
  await fillOffer(rogerio, "Obra no centro.");
  await expect(rogerio.locator("p.err[role=alert]")).toContainText("Só pode publicar com a verificação em dia");
});

test("paulo publica, andrei tem interesse, partilha o número e confirma a contratação", async ({ browser }) => {
  const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await fillOffer(paulo, `Equipa de pedreiros em Gondomar (${Date.now()}).`);
  await expect(paulo.getByTestId("offer-result")).toHaveAttribute("data-status", "published");
  await paulo.getByRole("link", { name: "Abrir a oferta" }).click();
  await expect(paulo).toHaveURL(/\/trabalho\/recrutar\/ofertas\/[0-9a-f-]{36}/);
  const offerUrl = paulo.url();
  const offerId = offerUrl.split("/").pop()!;

  const andrei = await loginAs(browser, "andrei@demo.easyhouse.pt");
  await andrei.goto(`/trabalho/procuro/ofertas/${offerId}`);
  await expect(andrei.getByTestId("company-block")).toContainText("508123456");
  await andrei.getByRole("button", { name: "Tenho interesse" }).click();
  await expect(andrei.getByText(/Enviado\. A Ribeiro & Filhos/)).toBeVisible();

  await paulo.goto(offerUrl);
  const card = paulo.getByTestId("work-response").filter({ hasText: "Andrei P." });
  await expect(card).toHaveAttribute("data-status", "new");
  await expect(card).not.toContainText("912");
  await card.getByRole("button", { name: "Quero falar" }).click();
  await expect(card).toHaveAttribute("data-status", "contact_requested");

  await andrei.goto("/trabalho/procuro/candidaturas");
  const prompt = andrei.getByTestId("contact-prompt").first();
  await expect(prompt).toContainText("Partilhar o meu número de telemóvel com Ribeiro & Filhos");
  await prompt.getByRole("button", { name: "Sim" }).click();
  await expect(andrei.getByText(/Número partilhado com/)).toBeVisible();

  await paulo.goto(offerUrl);
  await expect(card.getByTestId("worker-contact")).toContainText("912 345 678");
  await card.getByRole("button", { name: "Contratado" }).click();
  await expect(card).toHaveAttribute("data-status", "hired");

  await andrei.goto("/trabalho/procuro/candidaturas");
  await andrei.getByRole("button", { name: "Sim, comecei" }).first().click();
  await expect(andrei.getByText("Obrigado. Ficou registado.")).toBeVisible();

  await paulo.goto(offerUrl);
  await expect(card.getByRole("button", { name: "Juntar à equipa da obra" })).toBeVisible();
  await paulo.getByRole("button", { name: "Fechar oferta" }).click();
  await expect(paulo.getByText("Oferta fechada.")).toBeVisible();
});

test("oferta com \"só portugueses\" vai para revisão", async ({ browser }) => {
  const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await fillOffer(paulo, "Procuramos pedreiros. Só portugueses.");
  await expect(paulo.getByTestId("offer-result")).toHaveAttribute("data-status", "pending_review");
  await expect(paulo.getByTestId("offer-result")).toContainText("nacionalidade");
  await paulo.getByRole("link", { name: "Abrir a oferta" }).click();
  await paulo.getByRole("button", { name: "Fechar oferta" }).click();
  await expect(paulo.getByText("Oferta fechada.")).toBeVisible();
});
