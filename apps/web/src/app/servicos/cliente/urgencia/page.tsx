import { getCatalog, listProfessionalCards } from "@/lib/services/data";
import { UrgencyView } from "./UrgencyView";

// /servicos/cliente/urgencia — V.serv_cliente_urgencia
export default async function Page() {
  const [catalog, pros] = await Promise.all([getCatalog(), listProfessionalCards()]);
  return <UrgencyView urgencies={catalog.urgencies} pros={pros} />;
}
