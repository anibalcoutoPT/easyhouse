import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Renova a sessão Supabase em cada pedido, manda para /login quem não tem sessão e tenta abrir
// áreas privadas, e guarda a última área visitada (cookie easyhouse-area) para o seletor e o destino
// depois do login. As permissões finas são verificadas no servidor (layouts) e no RLS.
// /trabalho e /trabalho/comecar são públicos (o percurso de quem procura trabalho começa sem conta).
const PRIVATE_PREFIXES = ["/admin", "/construir", "/servicos", "/registo/estado", "/trabalho/procuro", "/trabalho/recrutar", "/trabalho/empresa"];
const AREA_COOKIE = "easyhouse-area";

function areaOf(path: string): "build" | "services" | "work" | null {
  if (path.startsWith("/trabalho/procuro") || path.startsWith("/trabalho/recrutar")) return "work";
  if (path.startsWith("/construir") || path.startsWith("/admin/construir") || path === "/admin/direcao/receita-construir") return "build";
  if (path.startsWith("/servicos") || path.startsWith("/admin/servicos") || path === "/admin/direcao/receita-servicos") return "services";
  return null;
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const area = areaOf(path);
  // Escrito também no pedido para os layouts deste mesmo pedido já o verem.
  if (area) request.cookies.set(AREA_COOKIE, area);

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet: { name: string; value: string; options: CookieOptions }[]) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user && PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (area) response.cookies.set(AREA_COOKIE, area, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
