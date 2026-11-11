import { mostrarToast } from "../stores/toastStore";
import { esperarAte } from "../utils/dados/esperarAte";
import {
  MSG_PENDENTE,
  MSG_RECUSADO,
  mensagemDeErroDados,
  recusaDefinitiva,
} from "../utils/dados/erroDados";
import { registrarErro } from "./erroService";
import { localAtual } from "./localAtual";
import { auth } from "./firebase";
import { estaLigado } from "./outbox";
import { armazem } from "./plataformaOutbox";

const MSG_ENVIO_FALHOU = "Não foi possível enviar agora. Fica guardado no telemóvel.";

/** Grava com um limite de espera pelo servidor (`esperarAte`), para a folha não ficar presa sem
 *  rede. `escrita` já tem de ter sido iniciada (a chamada ao serviço).
 *
 *  Sem caixa de saída (web e Capacitor) espera pela escrita sem limite e avisa `ok`, como os
 *  ecrãs sempre fizeram: o comportamento da web não muda.
 *
 *  Na nativa, com a caixa (`outbox.ts`):
 *  - Resolve a tempo: avisa `ok` e devolve (a folha fecha).
 *  - Rejeita a tempo: LANÇA o erro; quem chama deixa a folha aberta com os dados e mostra
 *    `mensagemDeErroDados`.
 *  - Passa o limite: devolve (a folha fecha) e a escrita segue em segundo plano. Está guardada no
 *    telemóvel: segue quando a rede voltar, mesmo que a app feche. Sem ligação o aviso diz isso.
 *    Se o servidor recusar mais tarde há `registrarErro` e um toast: a folha pode já ter
 *    desaparecido (a entrada fica na quarentena, nunca se apaga).
 *  `avisar` troca o toast simples por outro (ex.: um aviso com ação). */
export async function gravarComLimite(
  uid: string,
  escrita: Promise<unknown>,
  ok: string,
  avisar: (mensagem: string) => void = mostrarToast,
): Promise<void> {
  if (!armazem()) {
    await escrita;
    return avisar(ok);
  }
  if ((await esperarAte(escrita)) === "ok") return avisar(ok);
  // O `.catch` liga-se antes do aviso: se `avisar` lançar, a rejeição já está tratada.
  escrita.catch((err: unknown) => {
    void registrarErro(uid, {
      mensagem: err instanceof Error ? err.message : String(err),
      pilha: err instanceof Error ? err.stack : undefined,
      url: localAtual(),
      timestamp: Date.now(),
    });
    const definitiva = recusaDefinitiva(err, auth.currentUser?.uid === uid);
    mostrarToast(mensagemDeErroDados(err, definitiva ? MSG_RECUSADO : MSG_ENVIO_FALHOU));
  });
  avisar(estaLigado() === false ? MSG_PENDENTE : ok);
}
