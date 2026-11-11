/** Quanto tempo uma folha espera pela confirmação do servidor antes de dar a
 *  gravação por pendente. Sem rede o RTDB não confirma, e a folha não pode
 *  ficar presa. */
export const LIMITE_ESPERA_MS = 2000;

export type EstadoDaEspera = "ok" | "pendente";

/** Espera pela promessa até `ms`: "ok" se resolveu a tempo, "pendente" se o
 *  limite passou primeiro (a promessa continua a correr; quem chama liga-lhe o
 *  seu `.catch`). Se rejeitar a tempo, lança o erro. */
export async function esperarAte(
  promessa: Promise<unknown>,
  ms: number = LIMITE_ESPERA_MS,
): Promise<EstadoDaEspera> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<"pendente">((resolver) => {
    temporizador = setTimeout(() => resolver("pendente"), ms);
  });
  try {
    return await Promise.race([promessa.then((): EstadoDaEspera => "ok"), limite]);
  } finally {
    clearTimeout(temporizador);
  }
}
