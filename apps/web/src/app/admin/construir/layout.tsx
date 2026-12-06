import { AdminAreaLayout } from "@/components/shell/routes";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminAreaLayout area="build">{children}</AdminAreaLayout>;
}
