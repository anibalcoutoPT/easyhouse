import { RoleGuard } from "@/components/shell/routes";

// Os separadores da mediadora vivem em /construir/mediadora/<separador>; verificação de papel no servidor.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard area="build" roleSlug="mediadora">{children}</RoleGuard>;
}
