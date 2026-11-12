// As ações de «Minha conta» que o ecrã chama (P9g): escolher uma foto e apagá-la. Sem sessão, diz-o;
// recusas e «guardado no telemóvel» vão para o toast (`dizer`); o sucesso já foi avisado por
// `gravarComLimite` («Foto guardada»).
import { mostrarToast } from "@partilhado/stores/toastStore";
import { dizer, uidAtual } from "./acoesVeiculo";
import { apagarFoto, guardarFoto } from "./registarConta";
import { ErroDeFoto, escolherEReduzirFoto } from "./reduzirFoto";
import { semRede } from "./registarVeiculo";

/** Abre a galeria, reduz a foto e guarda-a. A rede pede-se ANTES de abrir a galeria: não se faz o
 *  recorte para depois dizer que não há ligação (`guardarFoto` volta a pedi-la, por segurança). */
export async function escolherEGuardarFoto(): Promise<void> {
  const uid = uidAtual();
  if (!uid) return;
  const recusa = await semRede(uid);
  if (recusa) {
    dizer(recusa);
    return;
  }
  let url: string | null;
  try {
    url = await escolherEReduzirFoto(uid);
  } catch (e) {
    // Só as recusas com frase própria; qualquer outra coisa sobe e é apanhada pelo capturador de erros.
    if (!(e instanceof ErroDeFoto)) throw e;
    mostrarToast(e.message);
    return;
  }
  if (url === null) return;
  dizer(await guardarFoto(uid, url));
}

/** Apaga a foto, sem pergunta (como a web). */
export async function apagarFotoComAviso(): Promise<void> {
  const uid = uidAtual();
  if (uid) dizer(await apagarFoto(uid));
}
