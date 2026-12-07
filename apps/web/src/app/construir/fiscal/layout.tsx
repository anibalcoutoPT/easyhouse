import { RoleGuard } from "@/components/shell/routes";

// Os separadores da fiscal vivem em /construir/fiscal/<separador>; verificação de papel no servidor.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard area="build" roleSlug="fiscal">{children}</RoleGuard>;
}
