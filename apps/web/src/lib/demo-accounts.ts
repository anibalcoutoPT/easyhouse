import "server-only";
import type { Role } from "@easyhouse/shared";

// Contas de demonstração (supabase/seed.sql). Só aparecem no login em local/staging (IS_DEMO).
export const DEMO_PASSWORD = "Demo1234!";

export type DemoGroup = "build" | "services" | "ops" | "pending";

export interface DemoAccount {
  key: string; // texto em i18n: demo.<key>
  email: string;
  name: string;
  build?: Role;
  services?: Role;
  superadmin?: boolean;
  group: DemoGroup;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { key: "ana", email: "ana@demo.easyhouse.pt", name: "Ana Costa", build: "family", services: "client", group: "build" },
  { key: "helena", email: "helena@demo.easyhouse.pt", name: "Helena Duarte", build: "mediator", group: "build" },
  { key: "paulo", email: "paulo@demo.easyhouse.pt", name: "Paulo Ribeiro", build: "builder", group: "build" },
  { key: "sofia", email: "sofia@demo.easyhouse.pt", name: "Sofia Matos", build: "inspector", group: "build" },
  { key: "carla", email: "carla@demo.easyhouse.pt", name: "Carla Mendes", services: "client", group: "services" },
  { key: "miguel", email: "miguel@demo.easyhouse.pt", name: "Miguel Santos", services: "professional", group: "services" },
  { key: "joao", email: "joao@demo.easyhouse.pt", name: "João Faria", build: "admin", group: "ops" },
  { key: "marta", email: "marta@demo.easyhouse.pt", name: "Marta Lopes", services: "admin", group: "ops" },
  { key: "ines", email: "ines@demo.easyhouse.pt", name: "Inês Carvalho", build: "admin", services: "admin", superadmin: true, group: "ops" },
  { key: "rui", email: "rui@demo.easyhouse.pt", name: "Rui Almeida", group: "pending" },
  { key: "tania", email: "tania@demo.easyhouse.pt", name: "Tânia Rocha", group: "pending" },
  { key: "pedro", email: "pedro@demo.easyhouse.pt", name: "Pedro Lima", group: "pending" },
];
