// Traduz um erro de escrita pro toast — achado da auditoria de Arquitetura:
// vários lugares faziam `err instanceof Error ? err.message : fallback`, que
// parece seguro mas não é. Erros do Realtime Database chegam como um `Error`
// COMUM, não um `FirebaseError` (ao contrário do Firebase Auth) — o SDK
// (errorForServerCode, em @firebase/database) faz `new Error(...)` e só
// depois pendura um `.code` à mão (`PERMISSION_DENIED`, `TOO_BIG`,
// `UNAVAILABLE`...). Como o app também lança `Error`s deliberados e já
// escritos pra se lerem (ex. "Já existe um cartão com esse nome."), o
// `instanceof Error` sozinho não distingue os dois — e o erro técnico do
// Firebase acabava aparecendo cru no toast de quem só estava a usar o app.
//
// O `.code` é a distinção real: só o SDK o anexa. Um erro nosso nunca tem.

/** `err` tem um `.code` de string — sinal de que veio do SDK do Firebase,
 *  não de um `throw new Error(...)` nosso. */
function temCodigoDoFirebase(err: Error): boolean {
  return typeof (err as { code?: unknown }).code === "string";
}

/** Mensagem certa pro toast: a do erro, se for um erro NOSSO (deliberado,
 *  já escrito pra se ler); o `fallback` genérico, se vier do SDK (técnico,
 *  não serve pra quem está a usar o app) ou não for nem um `Error`. */
export function mensagemDeErroDados(err: unknown, fallback: string): string {
  if (err instanceof Error && !temCodigoDoFirebase(err) && err.message) return err.message;
  return fallback;
}

/** Avisos fixos da caixa de saída (app nativa). */
export const MSG_SEM_REDE = "Sem ligação. Esta ação precisa de rede.";
export const MSG_PENDENTE = "Guardado no telemóvel. Será enviado quando houver rede.";
export const MSG_RECUSADO =
  "O servidor recusou este registo. Ficou guardado no telemóvel: veja Mais, Definições, Caixa de saída.";

/** `.code` do SDK sem maiúsculas nem separadores (`PERMISSION_DENIED` e `permission-denied` dão o mesmo). */
function codigoDe(err: Error): string {
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code.toLowerCase().replace(/[^a-z]/g, "") : "";
}

/** Recusas que repetir a escrita nunca resolve. Um erro sem código do SDK é validação síncrona
 *  (chave inválida, NaN); `toobig` é dado grande demais. `permission_denied` só conta com a
 *  sessão do dono da escrita (`sessaoDoDono`): com o token expirado, ou depois de sair da conta,
 *  também chega como recusa e a escrita ainda pode valer. Qualquer outro código é transitório. */
export function recusaDefinitiva(err: unknown, sessaoDoDono: boolean): boolean {
  if (!(err instanceof Error) || !temCodigoDoFirebase(err)) return true;
  const codigo = codigoDe(err);
  return codigo === "toobig" || (codigo === "permissiondenied" && sessaoDoDono);
}
