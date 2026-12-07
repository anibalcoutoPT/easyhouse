import { AreaLayout } from "@/components/shell/routes";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AreaLayout area="services">{children}</AreaLayout>;
}
