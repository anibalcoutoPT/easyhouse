import { redirect } from "next/navigation";
import { landingPath } from "@/lib/landing";

// "/" → login (sem sessão) ou o primeiro separador do papel (ver lib/landing.ts).
export default async function Home() {
  redirect(await landingPath());
}
