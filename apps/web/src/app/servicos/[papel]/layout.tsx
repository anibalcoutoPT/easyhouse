import { RoleGuard } from "@/components/shell/routes";

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ papel: string }> }) {
  const { papel } = await params;
  return <RoleGuard area="services" roleSlug={papel}>{children}</RoleGuard>;
}
