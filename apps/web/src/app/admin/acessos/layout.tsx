import { DirectionLayout } from "@/components/shell/routes";

// Só Direção (SUPER_ONLY no protótipo).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <DirectionLayout>{children}</DirectionLayout>;
}
