import { RoleGuard } from "@/components/shell/routes";

// Os separadores já construídos vivem em /construir/familia/<separador>; este layout mantém a verificação
// de papel no servidor que [papel]/layout.tsx faz para os restantes.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard area="build" roleSlug="familia">{children}</RoleGuard>;
}
