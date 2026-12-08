import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { DEMO_PASSWORD, loginAs, publicSupabaseEnv } from "./helpers";

// Fluxo 9 (docs/08): Tiago entra (RIB-4821 + PIN) → "Cheguei" → "Falta material" → Paulo recebe o aviso (push e
// sino) e resolve em "Hoje na obra" → regista despesa por foto → Gasto sobe → cria trabalho a mais → Ana aprova →
// contrato, prazo e plano atualizam → João vê a obra em "Obras" com o desvio, sem faturas.
// A parte do Tiago é a app (React Native): aqui fazem-se as mesmas chamadas que a app faz (rota de entrada, crew_clock
// e site_entries com a sessão dele, sob RLS). A leitura da fatura é simulada (AI_MOCK=1). Precisa do seed (pnpm db:reset).

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test("Fluxo 9 — da equipa de obra ao backoffice", async ({ browser, request }) => {
  const { url, anonKey } = publicSupabaseEnv();
  const ref = randomUUID().slice(0, 6);

  // 1. Tiago entra com o código do construtor + PIN e marca "Cheguei" e "Falta material".
  const login = await request.post("/api/obra/equipa/entrar", { data: { code: "RIB-4821", pin: "123456" } });
  expect(login.ok()).toBeTruthy();
  const tokens = await login.json();
  const tiago = createClient(url, anonKey, { auth: { persistSession: false } });
  await tiago.auth.setSession({ access_token: tokens.access_token, refresh_token: tokens.refresh_token });
  const { data: today } = await tiago.rpc("crew_today");
  const workId = (today as { work_id: string }[])[0]!.work_id;
  expect((await tiago.rpc("crew_clock", { p_work_id: workId, p_kind: "in", p_at: new Date().toISOString(), p_client_ref: randomUUID() })).error).toBeNull();
  const text = `Faltam 20 sacos de cimento ${ref}`;
  expect((await tiago.from("site_entries").insert({ work_id: workId, kind: "missing_material", body: text, client_ref: randomUUID() })).error).toBeNull();
  // A equipa nunca vê valores: a tabela de despesas não lhe devolve nada.
  expect((await tiago.from("expenses").select("id")).data ?? []).toHaveLength(0);

  // 2. O Paulo recebe o aviso (o servidor marca-o como enviado por push) e vê-o no sino.
  const paulo = createClient(url, anonKey, { auth: { persistSession: false } });
  await paulo.auth.signInWithPassword({ email: "paulo@demo.easyhouse.pt", password: DEMO_PASSWORD });
  await expect.poll(async () => {
    const { data } = await paulo.from("notifications").select("push_sent_at").eq("kind", "notif.siteMissingMaterial")
      .contains("params", { text }).maybeSingle();
    return Boolean(data?.push_sent_at);
  }, { timeout: 30_000 }).toBe(true);

  const page = await loginAs(browser, "paulo@demo.easyhouse.pt");
  await page.goto("/construir/construtor/gestao");
  await page.getByTestId("bell").click();
  await page.getByTestId("bell-item").filter({ hasText: ref }).first().click();
  await expect(page).toHaveURL(/v=hoje/);
  const entry = page.getByTestId("entry-missing_material").filter({ hasText: ref });
  await entry.getByTestId("entry-resolve").click();
  await expect(entry).toContainText("Resolvido");

  // 3. Regista a despesa por foto: lê a fatura, confirma, o Gasto sobe.
  await page.getByTestId("view-resumo").click();
  const spent = await page.getByTestId("money-spent").innerText();
  await page.getByTestId("register-expense").click();
  await page.getByTestId("expense-file").setInputFiles({ name: "fatura.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByTestId("expense-total")).toHaveValue("307,50");
  await page.getByTestId("expense-save").click();
  await expect(page.getByTestId("money-spent")).not.toHaveText(spent);

  // 4. Cria um trabalho a mais e envia à família.
  await page.getByTestId("view-extra").click();
  await page.getByTestId("co-description").fill(`Rodapé em madeira ${ref}`);
  await page.getByTestId("co-amount").fill("350");
  await page.getByTestId("co-days").fill("1");
  await page.getByTestId("co-send").click();
  await expect(page.getByTestId("change-order").filter({ hasText: ref })).toContainText("À espera da família");

  // 5. A Ana aprova: o contrato sobe 350 €.
  const ana = await loginAs(browser, "ana@demo.easyhouse.pt");
  await ana.goto("/construir/familia/obra");
  const contract = ana.locator(".money .stat b").first();
  const before = await contract.innerText();
  const co = ana.getByTestId("change-order").filter({ hasText: ref });
  await co.getByTestId("co-approve").click();
  await expect(co.getByTestId("co-status")).toHaveText("Aprovado");
  await expect(contract).not.toHaveText(before);

  // 6. O João vê a obra em "Obras" com atraso e desvio, sem faturas nem fornecedores.
  const joao = await loginAs(browser, "joao@demo.easyhouse.pt");
  await joao.goto("/admin/construir/obras");
  const row = joao.getByTestId("admin-work").filter({ hasText: "Ana" });
  await expect(row.getByTestId("admin-work-deviation")).toHaveText(/%/);
  await expect(joao.getByTestId("admin-works")).not.toContainText("Materiais Leiria");
});
