// Mudar o e-mail de quem entrou com senha (lote A3 da remodelação de 02/12/2026). O Firebase exige
// login recente: reautentica com a senha atual e envia ao e-mail NOVO uma ligação de confirmação
// (`verifyBeforeUpdateEmail`). Nada muda na conta até a pessoa abrir essa ligação; depois o Firebase
// termina a sessão e a pessoa entra com o e-mail novo. Para `erros_app` vai só o código do erro:
// nunca o e-mail novo nem a senha. A reautenticação por senha de `authService` é privada (e `src/`
// está congelada), por isso faz-se aqui, como `entrarSocial.ts` faz a da Apple e do Google.
import { FirebaseError } from "firebase/app";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { mensagemDeErroAuth, mensagemDeErroSenhaAtual } from "@partilhado/services/authService";
import { registrarErro } from "@partilhado/services/erroService";
import { auth } from "@partilhado/services/firebase";

export const MSG_EMAIL_VAZIO = "Escreva o e-mail novo.";
export const MSG_EMAIL_IGUAL = "Escreva um e-mail diferente do atual.";
export const MSG_EMAIL_INVALIDO = "E-mail inválido.";
export const MSG_SENHA_VAZIA = "Escreva a senha atual.";
export const MSG_EMAIL_JA_TEM_CONTA = "Este e-mail já tem conta.";
const MSG_SEM_SESSAO = "Sessão expirada. Entre de novo para continuar.";

export type ResultadoEmail = { ok: true; email: string } | { ok: false; erro: string };

// Forma mínima (algo@algo.algo); quem decide se o endereço existe é o Firebase.
const FORMA_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A frase do que está mal no que a pessoa escreveu, ou `null` se pode seguir para o Firebase. */
export function validarMudancaDeEmail(
  atual: string | null | undefined,
  novo: string,
  senha: string,
): string | null {
  const mail = novo.trim();
  if (mail === "") return MSG_EMAIL_VAZIO;
  if (!FORMA_DE_EMAIL.test(mail)) return MSG_EMAIL_INVALIDO;
  if (mail.toLowerCase() === (atual ?? "").trim().toLowerCase()) return MSG_EMAIL_IGUAL;
  if (senha === "") return MSG_SENHA_VAZIA;
  return null;
}

// Erros que a pessoa resolve sozinha: não vão para o registo.
const ESPERADOS = [
  "auth/invalid-credential",
  "auth/wrong-password",
  "auth/email-already-in-use",
  "auth/invalid-email",
  "auth/invalid-new-email",
  "auth/too-many-requests",
  "auth/network-request-failed",
];

const codigoDe = (err: unknown) => (err instanceof FirebaseError ? err.code : "desconhecido");

/** A frase do ecrã para uma falha do Firebase (sem rede, senha errada, e-mail já usado...). */
export function mensagemDeErroEmail(err: unknown): string {
  const codigo = codigoDe(err);
  if (codigo === "auth/email-already-in-use") return MSG_EMAIL_JA_TEM_CONTA;
  if (codigo === "auth/invalid-new-email") return MSG_EMAIL_INVALIDO;
  // Aqui a senha pedida é a atual: «E-mail ou senha incorretos» confundiria.
  return err instanceof FirebaseError ? mensagemDeErroSenhaAtual(err) : mensagemDeErroAuth(err);
}

/** Valida, reautentica com a senha atual e envia a ligação ao e-mail novo. Nunca lança. */
export async function mudarEmail(senha: string, novoEmail: string): Promise<ResultadoEmail> {
  const user = auth.currentUser;
  const invalido = validarMudancaDeEmail(user?.email, novoEmail, senha);
  if (invalido) return { ok: false, erro: invalido };
  if (!user?.email) return { ok: false, erro: MSG_SEM_SESSAO };
  const email = novoEmail.trim();
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, senha));
    await verifyBeforeUpdateEmail(user, email);
    return { ok: true, email };
  } catch (err) {
    const codigo = codigoDe(err);
    if (!ESPERADOS.includes(codigo)) {
      void registrarErro(user.uid, {
        mensagem: `mudarEmail: ${codigo}`,
        url: "mudarEmail",
        timestamp: Date.now(),
      });
    }
    return { ok: false, erro: mensagemDeErroEmail(err) };
  }
}
