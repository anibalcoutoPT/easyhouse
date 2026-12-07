import { getT } from "@/lib/i18n";
import { rich } from "@/lib/rich";
import { getAccess } from "@/lib/access";
import { IS_DEMO } from "@/lib/env";
import { listAdminUsers, listPendingAccessRequests } from "@/lib/admin/data";
import { LiveRefresh } from "@/components/services/LiveRefresh";
import { AccessRequests, AccessTable } from "./AccessTable";

// Utilizadores e acessos (V.casa_admin_acessos) — só Direção (o layout verifica; admin_users e o RLS também).
// Pedidos de acesso em aberto, tabela com o papel de cada pessoa em cada área, "Entrar como" (local/staging)
// e o bloco "Como testar".
// Passos: [chave do texto, quem faz (nome das contas de demonstração; vazio = qualquer pessoa)]
const GUIDE: { area: "build" | "services" | "ops"; steps: [string, string][] }[] = [
  { area: "services", steps: [["carla", "Carla Mendes"], ["miguel", "Miguel Santos"], ["carlaPay", "Carla"]] },
  { area: "build", steps: [["ana", "Ana Costa"], ["paulo", "Paulo Ribeiro"]] },
  { area: "ops", steps: [["register", ""], ["marta", "Marta Lopes"], ["ines", "Inês Carvalho"]] },
];

export default async function AccessPage() {
  const [t, me, users, requests] = await Promise.all([getT(), getAccess(), listAdminUsers(), listPendingAccessRequests()]);
  return (
    <>
      <LiveRefresh channel="admin-access" tables={["area_access_requests", "account_requests"]} />
      <h1>{t("admin.users")}</h1>
      <p className="sub">{t("admin.acc.sub")}</p>

      {requests.length > 0 && <AccessRequests requests={requests} />}

      <AccessTable users={users} meId={me?.userId ?? ""} canImpersonate={IS_DEMO} />
      <p className="note">{t("admin.acc.note")}</p>

      {IS_DEMO && (
        <div className="panel tint" style={{ marginTop: 16 }} data-testid="how-to-test">
          <h2>{t("admin.guide.title")}</h2>
          <p className="meta">{t("admin.guide.sub")}</p>
          {GUIDE.map((g) => (
            <div key={g.area}>
              <h3>{t(`admin.guide.${g.area}`)}</h3>
              <ol style={{ paddingLeft: 20, display: "grid", gap: 6, listStyle: "decimal" }}>
                {g.steps.map(([key, who]) => (
                  <li key={key}>{rich(t(`admin.guide.step.${key}`), { who: who ? <b>{who}:</b> : null })}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
