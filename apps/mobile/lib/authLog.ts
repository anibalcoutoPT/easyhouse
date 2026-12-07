// Registo do login na consola (Metro / Expo Go), para diagnosticar no telemóvel.
// Nunca registar palavras-passe, tokens nem o conteúdo da sessão: só passos, tempos, ids e mensagens de erro.
const t0 = Date.now();

export function authLog(step: string, detail?: unknown) {
  const ms = String(Date.now() - t0).padStart(6, " ");
  if (detail === undefined) console.log(`[auth +${ms}ms] ${step}`);
  else console.log(`[auth +${ms}ms] ${step}`, typeof detail === "string" ? detail : JSON.stringify(detail));
}
