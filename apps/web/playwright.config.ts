import { defineConfig, devices } from "@playwright/test";

// Testes E2E dos fluxos do docs/08 (secção 5). Precisam do Supabase local com o seed:
//   pnpm db:start && pnpm db:reset   (na raiz)   e depois   pnpm --filter web e2e
// O servidor de desenvolvimento arranca sozinho se ainda não estiver a correr.
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "pt-PT",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    // Leitura de faturas e Stripe simulados nos E2E (sem chamadas externas).
    env: { AI_MOCK: "1" },
    timeout: 180_000,
  },
});
