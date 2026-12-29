import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Trabalho (Parte 5): backoffice — João (administração de Construir) verifica a "Obras Rápidas" com a checklist;
// a empresa passa a ver "Verificado até". O CSV do IEFP descarrega com as colunas mínimas.
test("joão verifica a Obras Rápidas no backoffice do Trabalho", async ({ browser }) => {
  const joao = await loginAs(browser, "joao@demo.easyhouse.pt");
  await joao.goto("/admin/construir/trabalho");
  await expect(joao.getByRole("heading", { name: "Trabalho", level: 1 })).toBeVisible({ timeout: 60_000 });
  const card = joao.getByTestId("pending-business").filter({ hasText: "Obras Rápidas" });
  await expect(card).toContainText("516234987");
  await expect(card.getByRole("link", { name: "Pesquisar no IMPIC" })).toBeVisible();
  const verify = card.getByRole("button", { name: "Verificar" });
  await expect(verify).toBeDisabled();
  await card.getByLabel("NIF/NIPC confere com a denominação").check();
  await card.getByLabel("Habilitação IMPIC válida e adequada aos trabalhos").check();
  await card.getByLabel("Apólice de acidentes de trabalho válida").check();
  await verify.click();
  await expect(joao.getByText("Perfil verificado.")).toBeVisible();
  await expect(joao.getByTestId("pending-business").filter({ hasText: "Obras Rápidas" })).toHaveCount(0);

  const csv = await joao.request.get(`/api/admin/trabalho/iefp?year=${new Date().getFullYear()}`);
  expect(csv.status()).toBe(200);
  expect((await csv.text()).split("\n")[0]).toContain("nipc;company;trade;concelho;contract_type;start_date");

  const rogerio = await loginAs(browser, "rogerio@demo.easyhouse.pt");
  await rogerio.goto("/trabalho/recrutar/perfil");
  await expect(rogerio.getByTestId("verification-state")).toHaveAttribute("data-state", "verified");

  // Mudar o seguro volta a pôr o perfil em verificação (e deixa a Obras Rápidas como no seed para os outros testes).
  await rogerio.getByLabel("Seguradora").fill("Tranquilidade Seguros");
  await rogerio.getByRole("button", { name: "Guardar" }).click();
  await expect(rogerio.getByText("Perfil guardado.")).toBeVisible();
  await rogerio.reload();
  await expect(rogerio.getByTestId("verification-state")).toHaveAttribute("data-state", "pending");
});

test("o backoffice do Trabalho não abre a um construtor", async ({ browser }) => {
  const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await paulo.goto("/admin/construir/trabalho");
  await expect(paulo).not.toHaveURL(/\/admin\/construir\/trabalho/);
  const csv = await paulo.request.get("/api/admin/trabalho/iefp?year=2026");
  expect(csv.status()).toBe(403);
});
