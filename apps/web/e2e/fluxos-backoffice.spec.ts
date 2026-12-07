import { expect, test, type Browser, type Page } from "@playwright/test";
import { DEMO_PASSWORD, loginAs } from "./helpers";

// docs/08 §5 — fluxos 2 (bloqueio de área), 6 (acessos), 7 (registo com validação) e 8 (registo imediato),
// mais "Entrar como" e a Receita Serviços (só Direção). Cada pessoa numa janela (contexto) própria.

const MEDIATOR_TOAST = "Pedido enviado. Uma mediadora liga-lhe em 48 h.";
const stamp = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

/** Criar conta (3 passos). Devolve a página já com sessão (o registo inicia sessão). */
async function register(browser: Browser, type: "Cliente" | "Profissional de serviços", name: string, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/registo");
  await page.getByRole("button", { name: new RegExp(`^${type}`) }).click();
  await page.getByLabel("Nome completo").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Telemóvel").fill("914 567 890");
  await page.getByLabel("Distrito").selectOption("Porto");
  await page.getByLabel("Palavra-passe (mínimo 8 caracteres)").fill(DEMO_PASSWORD);
  if (type === "Profissional de serviços") {
    await page.getByLabel("Profissão").selectOption("electrician");
    await page.getByLabel("NIF").fill("245678901");
    await page.getByLabel("Anos de experiência").fill("8");
  }
  await page.getByLabel("Aceito os termos e a política de privacidade").check();
  await page.getByRole("button", { name: type === "Cliente" ? "Criar conta e entrar" : "Enviar para validação" }).click();
  return page;
}

test("fluxo 7: registo de profissional com validação (pedir informação → responder → aprovar → verificar)", async ({ browser }) => {
  const name = "Tiago Moreira";
  const email = `tiago.${stamp()}@exemplo.pt`;
  const tiago = await register(browser, "Profissional de serviços", name, email);
  await expect(tiago.getByRole("heading", { name: "Pedido enviado" })).toBeVisible();
  await tiago.getByRole("link", { name: "Entrar e ver o estado" }).click();
  await expect(tiago.getByRole("heading", { name: "A sua conta está em validação" })).toBeVisible();

  // Marta, em Novas contas de Serviços
  const marta = await loginAs(browser, "marta@demo.easyhouse.pt");
  await marta.goto("/admin/servicos/novas-contas");
  const card = marta.locator(`[data-testid="account-request"][data-email="${email}"]`);
  await expect(card).toContainText("Pede conta de Profissional de serviços");
  await expect(card).toContainText("Eletricista");
  await expect(card.getByText("2 documentos em falta")).toBeVisible();

  // Sem a checklist não aprova
  await card.getByRole("button", { name: "Aprovar conta" }).click();
  await expect(card.getByText("Confirme todos os pontos da verificação.")).toBeVisible();

  // Pedir informação (mensagem já preenchida com os documentos em falta)
  await card.getByRole("button", { name: "Pedir informação" }).click();
  const info = marta.getByRole("dialog");
  await expect(info.getByLabel("Mensagem")).toHaveValue(/Falta: Documento de identificação, Seguro de responsabilidade civil/);
  await info.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(marta.getByText(`Pedido enviado a ${name}`)).toBeVisible();
  await marta.getByRole("button", { name: /^Mais informação/ }).click();
  await expect(card.getByText("À espera do utilizador")).toBeVisible();

  // O Tiago vê o pedido e envia o documento → volta a Por validar
  await tiago.reload();
  await expect(tiago.getByRole("heading", { name: "Precisamos de mais informação" })).toBeVisible();
  await expect(tiago.getByText(/Falta: Documento de identificação/)).toBeVisible();
  await tiago.getByLabel("Enviar documento", { exact: true }).setInputFiles({ name: "cc.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%E2E\n") });
  await tiago.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(tiago.getByText("Documento enviado. A equipa volta a analisar.")).toBeVisible();
  await tiago.reload();
  await expect(tiago.getByRole("heading", { name: "A sua conta está em validação" })).toBeVisible();

  // A Marta vê-o de novo em Por validar, com o documento enviado, e aprova
  await marta.reload();
  await expect(card).toBeVisible();
  await expect(card.getByText("1 documento em falta")).toBeVisible();
  await expect(card.getByRole("link", { name: "Abrir" })).toHaveAttribute("href", /documentos-registo/);
  for (const c of ["Identidade confirmada com o documento", "Atividade aberta nas Finanças com este NIF",
    "Seguro de responsabilidade civil válido", "Profissão corresponde à experiência indicada"]) {
    await card.getByLabel(c).check();
  }
  await card.getByRole("button", { name: "Aprovar conta" }).click();
  await expect(marta.getByText(`Conta aprovada. ${name} recebe email e SMS.`)).toBeVisible();
  await marta.getByRole("button", { name: /^Aprovadas/ }).click();
  await expect(marta.getByTestId("decided-account").filter({ hasText: name })).toContainText("Marta Lopes");
  await expect(marta.getByText(`Conta aprovada: ${name} como Profissional em Serviços`)).toBeVisible();

  // O Tiago passa a entrar como Profissional em Serviços
  await tiago.goto("/");
  await expect(tiago).toHaveURL(/\/servicos\/profissional\//);

  // …e fica na fila de Verificação de profissionais até a Marta confirmar
  await marta.goto("/admin/servicos/verificacao");
  const pro = marta.getByTestId("pending-professional").filter({ hasText: name });
  await expect(pro).toContainText("Eletricista");
  await pro.getByRole("button", { name: "Aprovar" }).click();
  await expect(pro.getByText("Confirme todos os pontos.")).toBeVisible();
  for (const c of ["Identidade confirmada", "Atividade aberta nas Finanças", "Seguro de responsabilidade civil",
    "Certificação exigida para a atividade (gás, eletricidade), quando aplicável"]) {
    await pro.getByLabel(c, { exact: true }).check();
  }
  await pro.getByRole("button", { name: "Aprovar" }).click();
  await expect(marta.getByText("Profissional aprovado e visível na pesquisa")).toBeVisible();
  await expect(pro).toHaveCount(0);
});

test("fluxo 7 (variante): recusar com motivo", async ({ browser }) => {
  const name = "Hugo Recusado";
  const email = `hugo.${stamp()}@exemplo.pt`;
  const hugo = await register(browser, "Profissional de serviços", name, email);
  await expect(hugo.getByRole("heading", { name: "Pedido enviado" })).toBeVisible();

  const marta = await loginAs(browser, "marta@demo.easyhouse.pt");
  await marta.goto("/admin/servicos/novas-contas");
  const card = marta.locator(`[data-testid="account-request"][data-email="${email}"]`);
  await card.getByRole("button", { name: "Recusar" }).click();
  const dlg = marta.getByRole("dialog");
  await dlg.getByLabel("Motivo").selectOption("no_insurance");
  await dlg.getByLabel("Nota (opcional)").fill("A apólice enviada terminou em outubro.");
  await dlg.getByRole("button", { name: "Recusar conta" }).click();
  await expect(marta.getByText(`Conta recusada. ${name} recebe o motivo.`)).toBeVisible();
  await marta.getByRole("button", { name: /^Recusadas/ }).click();
  await expect(marta.getByTestId("decided-account").filter({ hasText: name })).toContainText("Sem seguro de responsabilidade civil");

  await hugo.goto("/registo/estado");
  await expect(hugo.getByRole("heading", { name: "O pedido de conta não foi aprovado" })).toBeVisible();
  await expect(hugo.getByText("Sem seguro de responsabilidade civil. A apólice enviada terminou em outubro.")).toBeVisible();
});

test("fluxo 8: registo de cliente entra logo e aparece em Aprovadas como Automático", async ({ browser }) => {
  const name = "Sara Pinto";
  const email = `sara.${stamp()}@exemplo.pt`;
  const sara = await register(browser, "Cliente", name, email);
  await expect(sara).toHaveURL(/\/servicos\/cliente\//);

  const marta = await loginAs(browser, "marta@demo.easyhouse.pt");
  await marta.goto("/admin/servicos/novas-contas");
  await marta.getByRole("button", { name: /^Aprovadas/ }).click();
  const row = marta.getByTestId("decided-account").filter({ hasText: email.split("@")[0] }).or(
    marta.getByTestId("decided-account").filter({ hasText: name })).first();
  await expect(row).toContainText("Cliente");
  await expect(row).toContainText("Automático");
});

test("fluxos 2 e 6: a Carla pede acesso a Construir e a Inês dá-lhe o papel Família", async ({ browser }) => {
  const carla = await loginAs(browser, "carla@demo.easyhouse.pt");
  await carla.goto("/construir");
  await expect(carla.getByRole("heading", { name: /não tem acesso à área Construir/ })).toBeVisible();
  // Cliente de Serviços: o cadeado oferece "Quero uma mediadora" (querConstruir do protótipo)
  await carla.getByRole("button", { name: "Quero uma mediadora" }).click();
  await expect(carla.getByText(MEDIATOR_TOAST)).toBeVisible();

  const ines = await loginAs(browser, "ines@demo.easyhouse.pt");
  await ines.goto("/admin/acessos");
  const req = ines.locator('[data-testid="access-request"][data-email="carla@demo.easyhouse.pt"]');
  await expect(req).toContainText("quer uma mediadora (Construir)");

  // Fluxo 6: na tabela, Construir → Família
  const carlaRow = ines.locator('[data-testid="access-row"][data-email="carla@demo.easyhouse.pt"]');
  await carlaRow.getByLabel("Construir para Carla Mendes").selectOption("family");
  await expect(ines.getByText("Carla Mendes passa a Família em Construir")).toBeVisible();
  await expect(req).toHaveCount(0);
  // Ninguém altera os próprios acessos
  await expect(ines.getByLabel("Construir para Inês Carvalho")).toBeDisabled();

  await carla.goto("/construir");
  await expect(carla).toHaveURL(/\/construir\/familia\//);

  // Repor (Sem acesso) para o teste poder voltar a correr
  await carlaRow.getByLabel("Construir para Carla Mendes").selectOption("");
  await expect(ines.getByText("Carla Mendes deixa de ter acesso a Construir")).toBeVisible();
  await carla.goto("/construir");
  await expect(carla.getByRole("heading", { name: /não tem acesso à área Construir/ })).toBeVisible();
});

test("Direção: Entrar como e Receita Serviços; admin de área não abre estas páginas", async ({ browser }) => {
  const marta = await loginAs(browser, "marta@demo.easyhouse.pt");
  for (const path of ["/admin/acessos", "/admin/direcao/receita-servicos"]) {
    await marta.goto(path);
    await expect(marta).toHaveURL(/\/admin\/servicos\/novas-contas/);
  }

  const ines = await loginAs(browser, "ines@demo.easyhouse.pt");
  await ines.goto("/admin/direcao/receita-servicos");
  await expect(ines.getByRole("heading", { level: 1 })).toHaveText(/Receita Serviços: 28\s222\s€ por mês/);
  await expect(ines.getByTestId("rev-realized")).toContainText("trabalhos pagos");
  await ines.getByLabel("Trabalhos pagos por mês").fill("2000");
  await expect(ines.getByRole("heading", { level: 1 })).toHaveText(/31\s072\s€ por mês/);
  await ines.getByRole("button", { name: "Guardar hipóteses" }).click();
  await expect(ines.getByText("Hipóteses guardadas")).toBeVisible();
  await ines.reload();
  await expect(ines.getByLabel("Trabalhos pagos por mês")).toHaveValue("2000");
  await ines.getByLabel("Trabalhos pagos por mês").fill("1800");
  await ines.getByRole("button", { name: "Guardar hipóteses" }).click();
  await expect(ines.getByText("Hipóteses guardadas")).toBeVisible();

  await ines.goto("/admin/acessos");
  await expect(ines.getByTestId("how-to-test")).toBeVisible();
  await ines.getByRole("button", { name: "Entrar como Ana Costa" }).click();
  // Entra como a Ana, no primeiro separador da última área usada (Construir ou Serviços)
  await expect(ines).toHaveURL(/\/(construir\/familia|servicos\/cliente)\//);
  await expect(ines.getByText("Ana Costa").first()).toBeVisible();
});
