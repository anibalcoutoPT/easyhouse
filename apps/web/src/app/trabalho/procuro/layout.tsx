import { AreaLayout, RoleGuard } from "@/components/shell/routes";

// /trabalho/procuro/* — quem procura trabalho e quem trabalha por conta própria (papel verificado no servidor).
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AreaLayout area="work">
      <RoleGuard area="work" roleSlug="procuro">{children}</RoleGuard>
    </AreaLayout>
  );
}
