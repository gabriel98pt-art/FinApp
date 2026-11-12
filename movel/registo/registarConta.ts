// Gravar na nativa o que a folha «Minha conta» muda (P9g): o nome, a foto e a senha. Porte de
// `pages/conta/FolhaConta.tsx` e `pages/definicoes/FolhaSenha.tsx`, pelos serviços da web SEM os
// mudar (`atualizarConfig`, `alterarSenha`).
//
// NOME e APAGAR A FOTO vão pela caixa de saída (`gravar`): um valor absoluto numa só posição
// (`cfg/nome`, `cfg/foto`), pequeno, e reenviar dá o mesmo. O nome igual ao guardado não grava.
//
// ESCOLHER UMA FOTO pede rede PRIMEIRO (`semRede`, a do Veículo: a frase passa tal e qual e não
// vai para `erros_app`): são até 42 000 caracteres, e uma fotografia da pessoa não deve ficar dias
// na fila nem ir parar à quarentena (a exportação da Caixa de saída, P9d, levaria o texto). Limite
// aceite: se o servidor a recusar já depois de pedida (rede a cair), fica na fila como qualquer
// pacote e segue sozinha.
//
// A SENHA nunca passa pela caixa, nem por `erros_app`, nem por logs, e NÃO pede `exigirRede`: uma
// fila por enviar não tem nada a ver com o login e bloqueava a troca. Sem rede o Firebase responde
// `auth/network-request-failed` e a frase certa já sai de `mensagemDeErroSenhaAtual`. Os erros de
// quem escreve (senha atual errada, senha curta) não vão para `erros_app`, como na web.
import {
  alterarSenha,
  mensagemDeErroSenhaAtual,
  SENHA_MINIMA,
} from "@partilhado/services/authService";
import { atualizarConfig } from "@partilhado/services/cfgService";
import { MSG_VALOR_INVALIDO } from "@partilhado/utils/dados/montarDefinicoes";
import { fotoValida, nomeLimpo } from "@partilhado/utils/dados/perfil";
import { cfgAgora, semSincronizar, type Avisar } from "./registarDefinicoes";
import { gravar, type ResultadoRegisto } from "./registarLancamento";
import { semRede } from "./registarVeiculo";

export const MSG_ERRO_NOME = "Não foi possível guardar o nome.";
export const MSG_ERRO_FOTO = "Não foi possível guardar a foto.";
export const MSG_ERRO_APAGAR_FOTO = "Não foi possível apagar a foto.";
export const MSG_SENHA_ATUAL_VAZIA = "Escreva a senha atual.";
/** O mesmo texto de `mensagemDeErroAuth` para `auth/weak-password`. */
export const MSG_SENHA_CURTA = `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`;

/** Guarda o nome (opcional). Espaços repetidos e nas pontas saem, no máximo 40 caracteres; vazio é
 *  válido e apaga o nome, como na web. Igual ao que já está guardado não grava. */
export function guardarNome(uid: string, nome: string, avisar?: Avisar): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return semSincronizar();
  const limpo = nomeLimpo(nome);
  if (limpo === cfg.nome) return Promise.resolve({ estado: "pedido" });
  return gravar(
    uid,
    () => atualizarConfig(uid, { nome: limpo }),
    "Nome guardado",
    avisar,
    MSG_ERRO_NOME,
  );
}

/** Guarda a foto (um data URL JPEG já reduzido). Pede rede primeiro; recusa o que não passa
 *  `fotoValida` (a validação é a fronteira: o ecrã nunca grava um texto que ela não aceite). */
export async function guardarFoto(
  uid: string,
  url: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const recusa = await semRede(uid);
  if (recusa) return recusa;
  if (cfgAgora() === null) return semSincronizar();
  if (!fotoValida(url)) return { estado: "invalido", erro: MSG_VALOR_INVALIDO };
  return gravar(
    uid,
    () => atualizarConfig(uid, { foto: url }),
    "Foto guardada",
    avisar,
    MSG_ERRO_FOTO,
  );
}

/** Apaga a foto (`foto: ""`, como na web), sem pergunta e sem pedir rede. */
export function apagarFoto(uid: string, avisar?: Avisar): Promise<ResultadoRegisto> {
  if (cfgAgora() === null) return semSincronizar();
  return gravar(
    uid,
    () => atualizarConfig(uid, { foto: "" }),
    "Foto apagada",
    avisar,
    MSG_ERRO_APAGAR_FOTO,
  );
}

export type ResultadoSenha = { ok: true } | { ok: false; erro: string };

/** Troca a senha. O Firebase pede a atual (reautentica) antes de aceitar a nova. Quem chama limpa os
 *  campos ANTES de avisar «Senha alterada». A senha nunca sai daqui: a frase do erro vem de
 *  `mensagemDeErroSenhaAtual`, que não a inclui. */
export async function trocarSenha(atual: string, nova: string): Promise<ResultadoSenha> {
  if (atual === "") return { ok: false, erro: MSG_SENHA_ATUAL_VAZIA };
  if (nova.length < SENHA_MINIMA) return { ok: false, erro: MSG_SENHA_CURTA };
  try {
    await alterarSenha(atual, nova);
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: mensagemDeErroSenhaAtual(e) };
  }
}
