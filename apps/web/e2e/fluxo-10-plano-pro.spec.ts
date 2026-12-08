import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Fluxo 10 (docs/08): construtor Gratuito atinge o limite → "Passar a Pro" → Checkout (aqui simulado: sem chaves
// Stripe no ambiente dos E2E) → passa a Pro → cria uma obra externa → a Direção vê a subscrição na Receita.
// Precisa do seed (pnpm db:reset). Altera dados: correr depois de um reset.

test("Fluxo 10 — Gratuito no limite passa a Pro e cria uma obra externa", async ({ browser }) => {
  const nuno = await loginAs(browser, "nuno@demo.easyhouse.pt");
  await nuno.goto("/construir/construtor/gestao/equipa");
  for (let i = 1; i <= 4; i++) {
    await nuno.getByTestId("crew-name").fill(`Pessoa ${i}`);
    await nuno.getByTestId("crew-create").click();
    if (i < 4) {
      await expect(nuno.getByTestId("shown-pin")).toHaveText(/^\d{6}$/);
      await nuno.getByRole("dialog").getByRole("button", { name: "Fechar" }).last().click();
    }
  }
  await expect(nuno.getByTestId("pro-notice")).toBeVisible();
  await nuno.getByTestId("pro-notice").getByRole("link", { name: "Passar a Pro" }).click();

  await expect(nuno.getByTestId("plan-status")).toHaveAttribute("data-status", "free");
  await nuno.getByTestId("plan-start").click();
  await expect(nuno.getByTestId("plan-status")).toHaveAttribute("data-status", "trial");

  await nuno.goto("/construir/construtor/gestao");
  await nuno.getByTestId("new-external").click();
  await nuno.getByTestId("ext-name").fill("Moradia Gaia (remodelação)");
  await nuno.getByTestId("ext-value").fill("45000");
  await nuno.getByTestId("ext-create").click();
  await expect(nuno.getByTestId("work-title")).toHaveText("Moradia Gaia (remodelação)");

  const ines = await loginAs(browser, "ines@demo.easyhouse.pt");
  await ines.goto("/admin/direcao/receita-construir");
  await expect(ines.getByTestId("pro-trial")).toHaveText("2");
});
