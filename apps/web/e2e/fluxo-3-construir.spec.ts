import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { DEMO_PASSWORD, loginAs, publicSupabaseEnv } from "./helpers";

// docs/08 §5, fluxo 3 — Orçamento de construção:
// Ana → Construtores → Ribeiro & Filhos → Pedir orçamento → Paulo vê em Pedidos recebidos →
// orçamento de 20 capítulos → Ana vê em Orçamentos → análise do assistente → Rever com a Helena
// (mensagem à mediadora). As duas janelas ficam abertas: o orçamento chega à Ana em tempo real.
test("fluxo 3: orçamento de construção de ponta a ponta", async ({ browser }) => {
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/construtores");

  // Mapa de distritos filtra a lista
  await ana.getByTestId("map-Leiria").click();
  await expect(ana.getByTestId("builder-card")).toHaveCount(1);
  await expect(ana.getByText("1 construtor", { exact: true })).toBeVisible();

  const card = ana.getByTestId("builder-card").filter({ hasText: "Ribeiro & Filhos Construções" });
  await card.getByRole("button", { name: "Ver perfil" }).click();
  const profile = ana.getByRole("dialog");
  await expect(profile.getByRole("heading", { name: "Portefólio" })).toBeVisible();
  await profile.getByRole("button", { name: "Pedir orçamento" }).click();

  const form = ana.getByRole("dialog");
  await form.getByLabel("O quê").selectOption("t3");
  await form.getByLabel("Área (m²)").fill("128");
  await form.getByLabel("Solução").selectOption("lsf");
  await form.getByRole("button", { name: "Enviar pedido" }).click();

  await expect(ana).toHaveURL(/\/construir\/familia\/orcamentos/);
  const toast = ana.getByText(/Pedido P-\d+ enviado/);
  await expect(toast).toBeVisible();
  const ref = (await toast.textContent())!.match(/P-\d+/)![0];
  const request = ana.locator(`[data-testid="quote-request"][data-ref="${ref}"]`);
  await expect(request.getByText("À espera de orçamento")).toBeVisible();

  // Paulo, noutra janela
  const paulo = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await paulo.goto("/construir/construtor/pedidos");
  const received = paulo.locator(`[data-testid="received-request"][data-ref="${ref}"]`);
  await expect(received).toContainText("T3 LSF, 128 m²");
  await received.getByRole("button", { name: "Fazer orçamento" }).click();
  const quote = paulo.getByRole("dialog");
  await expect(quote.getByRole("combobox")).toHaveCount(20);

  // Os capítulos 17–19 começam por classificar: sem eles não envia.
  await quote.getByRole("button", { name: "Enviar orçamento" }).click();
  await expect(quote.getByText("Há capítulos por classificar.")).toBeVisible();
  await quote.getByLabel("Estado: Cozinha e casas de banho").selectOption("included");
  await quote.getByLabel("Estado: Arranjos exteriores").selectOption("excluded");
  await quote.getByLabel("Estado: Ligações às redes").selectOption("excluded");
  await quote.getByLabel("Estado: Renováveis").selectOption("optional");
  await quote.getByLabel("Prazo (semanas)").fill("24");
  await quote.getByRole("button", { name: "Enviar orçamento" }).click();
  await expect(paulo.getByText("Orçamento enviado à família")).toBeVisible();
  await expect(received.getByText(/Orçamento enviado: /)).toBeVisible();

  // Tempo real: o orçamento aparece na janela da Ana, normalizado em 20 capítulos.
  await expect(request.getByText("Orçamento recebido")).toBeVisible();
  await expect(request.getByText(/24 semanas/)).toBeVisible();
  await expect(request.getByText("Não inclui: Arranjos exteriores, Ligações às redes")).toBeVisible();
  await request.getByText("Ver os 20 capítulos").click();
  await expect(request.locator("details tbody tr")).toHaveCount(20);

  // Análise rápida do assistente (regra determinística)
  await request.getByRole("button", { name: "Análise rápida do assistente" }).click();
  const analysis = request.getByTestId("analysis");
  await expect(analysis).toContainText(`Analisei o orçamento ${ref}`);
  await expect(analysis).toContainText("Não inclui: Arranjos exteriores, Ligações às redes.");
  await expect(analysis).toContainText("Renováveis como opcional");
  await expect(analysis).toContainText("distrito de Leiria");

  // Rever com a Helena → mensagem à mediadora
  await request.getByRole("button", { name: "Rever com a Helena" }).click();
  await expect(ana.getByText("Mensagem enviada à Helena")).toBeVisible();

  // A Helena recebe a mensagem (consulta como Helena, com RLS; o ecrã da mediadora chega na Etapa 5).
  const { url, anonKey } = publicSupabaseEnv();
  const helena = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error: loginError } = await helena.auth.signInWithPassword({ email: "helena@demo.easyhouse.pt", password: DEMO_PASSWORD });
  expect(loginError).toBeNull();
  const { data: messages } = await helena
    .from("family_messages")
    .select("body, author_role, read_by_mediator_at")
    .ilike("body", `%${ref}%`);
  expect(messages).toEqual([
    { body: `Helena, recebemos o orçamento ${ref}. Podemos revê-lo juntos?`, author_role: "family", read_by_mediator_at: null },
  ]);
});
