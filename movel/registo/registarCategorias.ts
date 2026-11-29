// Gravar na nativa as categorias de despesa e as fontes de receita (P9e): criar, apagar, renomear
// em cascata, e o ícone e a cor de cada uma. Serve as duas listas (`lista`), como a folha da web.
// Usa os serviços da web SEM os mudar (`adicionarItemLista`, `removerItemLista`, `renomearCategoria`,
// `renomearFonte`, `definirIconeCategoria`, `definirCorCategoria`).
//
// A lista `cfg/{lista}` grava-se INTEIRA, por isso criar, apagar e renomear pedem rede PRIMEIRO
// (`semRede`, a do Veículo: a frase passa tal e qual e não vai para `erros_app`): dois aparelhos sem
// rede pisavam-se uns aos outros (pergunta 35). Só depois se lê a conta; por carregar ou com erro,
// `MSG_SEM_SINCRONIZAR`, porque a lista de omissão apagaria as categorias da conta. Um pedido de
// cada vez (duas listas escritas a partir da mesma lista velha perdiam um dos nomes).
//
// Renomear é o serviço da web tal como está: UM `update` na raiz da conta (a lista, o ícone, a cor,
// o teto e o campo de cada despesa, fixa, fixa do veículo, despesa do veículo, parcela ou receita),
// escrita direta, nunca pela caixa, com UM ponto de desfazer. Exige TODA a conta carregada
// (`lerConta`): uma store por carregar deixava lançamentos com o nome velho. Espera até 15 s pelo
// servidor; sem resposta, a trava só sai quando a resposta chegar.
//
// Diferenças para a web, de propósito: criar recusa `. # $ [ ] /` (pergunta 16; a web grava
// «Casa/Jardim» e estraga o caminho do teto, do ícone e da cor); apagar o último item recusa
// (pergunta 54: o RTDB não guarda listas vazias e as categorias padrão voltavam sozinhas).
// «Outros» não tem proteção especial, como na web (ver `PENDENCIAS.md`).
//
// Ícone e cor são um valor absoluto numa só posição (`categoriaIcone/{nome}`, `categoriaCor/{nome}`):
// vão pela caixa e reenviar dá o mesmo. Sem aviso de sucesso (a web não tem).
import {
  adicionarItemLista,
  definirCorCategoria,
  definirIconeCategoria,
  removerItemLista,
  renomearCategoria,
  renomearFonte,
} from "@partilhado/services/cfgService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { ConfigConta } from "@partilhado/types";
import {
  CORES_GRELHA,
  CORES_GRELHA_FONTE,
  montarCorCategoria,
  montarIcone,
} from "@partilhado/utils/dados/montarDefinicoes";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { exigirNomeComoChave, validarNomeNovo } from "@partilhado/utils/dados/renomear";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { cfgAgora, type Avisar } from "./registarDefinicoes";
import { esperarResposta, lerConta, MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import { gravar, type ResultadoRegisto } from "./registarLancamento";
import { guardar, IDS_ICONES, MSG_ERRO_COR, MSG_ERRO_ICONE } from "./registarPersonalizacao";
import { semRede } from "./registarVeiculo";

export type ListaItens = "categoriasDespesa" | "fontesReceita";

export const MSG_PEDIDO_EM_CURSO = "Há um pedido de categorias em curso. Aguarde.";
export const MSG_SO_RESTA_UMA = "Tem de ficar pelo menos uma.";
export const MSG_ERRO_REGISTAR_ITEM = "Não foi possível registar.";
export const MSG_ERRO_APAGAR_ITEM = "Não foi possível apagar.";
export const MSG_ERRO_RENOMEAR_ITEM = "Não foi possível renomear.";
export const MSG_SEM_RESPOSTA_RENOMEAR_ITEM =
  "Sem resposta do servidor. Confira o nome antes de o renomear outra vez.";

/** «Esta categoria já não existe.» ou «Esta fonte já não existe.». */
export const jaNaoExiste = (lista: ListaItens) =>
  lista === "fontesReceita" ? "Esta fonte já não existe." : "Esta categoria já não existe.";

const invalido = (erro: string): ResultadoRegisto => ({ estado: "invalido", erro });

/** A grelha de cores de cada lista: só as fontes de receita têm o verde. */
export const grelhaDa = (lista: ListaItens) =>
  lista === "fontesReceita" ? CORES_GRELHA_FONTE : CORES_GRELHA;

/** Um pedido de categorias de cada vez, também enquanto uma resposta tardia não chega. `corpo`
 *  recebe `adiar(fim)`: a trava só sai quando `fim` resolver (ou no fim do corpo, se não adiar). */
let emCurso = false;
async function umDeCadaVez(
  corpo: (adiar: (fim: Promise<unknown>) => void) => Promise<ResultadoRegisto>,
): Promise<ResultadoRegisto> {
  if (emCurso) return invalido(MSG_PEDIDO_EM_CURSO);
  emCurso = true;
  let adiado = false;
  const soltar = () => {
    emCurso = false;
  };
  try {
    return await corpo((fim) => {
      adiado = true;
      void fim.then(soltar);
    });
  } finally {
    if (!adiado) soltar();
  }
}

/** Regista um item novo. Recusa `. # $ [ ] /` no nome e os repetidos. */
export async function criarItem(
  uid: string,
  lista: ListaItens,
  nome: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const limpo = nome.trim();
  if (!limpo) return invalido("Escreva um nome primeiro.");
  return umDeCadaVez(async () => {
    const recusa = await semRede(uid);
    if (recusa) return recusa;
    const cfg = cfgAgora();
    if (cfg === null) return invalido(MSG_SEM_SINCRONIZAR);
    try {
      validarNomeNovo(cfg[lista], "", limpo);
    } catch (e) {
      return invalido(mensagemDeErroDados(e, "Nome inválido."));
    }
    return gravar(
      uid,
      () => adicionarItemLista(uid, cfg, lista, limpo),
      `${limpo} registado`,
      avisar,
      MSG_ERRO_REGISTAR_ITEM,
    );
  });
}

/** Porque é que `nome` não se pode apagar (já não está na lista, ou é o último), ou `null`. Quem
 *  pergunta «Apagar X?» confere antes, para não perguntar e depois recusar. */
export function motivoDeNaoApagar(
  cfg: Pick<ConfigConta, ListaItens>,
  lista: ListaItens,
  nome: string,
): string | null {
  if (!cfg[lista].includes(nome)) return jaNaoExiste(lista);
  return cfg[lista].length <= 1 ? MSG_SO_RESTA_UMA : null;
}

/** Apaga um item da lista. Lançamentos, teto, ícone e cor que o usam ficam como estão. Recusa
 *  apagar o último. A confirmação é de quem chama. */
export function apagarItem(
  uid: string,
  lista: ListaItens,
  nome: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return umDeCadaVez(async () => {
    const recusa = await semRede(uid);
    if (recusa) return recusa;
    const cfg = cfgAgora();
    if (cfg === null) return invalido(MSG_SEM_SINCRONIZAR);
    const motivo = motivoDeNaoApagar(cfg, lista, nome);
    if (motivo) return invalido(motivo);
    return gravar(
      uid,
      () => removerItemLista(uid, cfg, lista, nome),
      `${nome} apagado`,
      avisar,
      MSG_ERRO_APAGAR_ITEM,
    );
  });
}

/** Sem cor escolhida, a bolha tira a cor do nome: renomear mudava-a (teste de toques 3). Fixar a
 *  cor que se via no nome antigo faz o serviço da web levá-la para o nome novo no mesmo `update`. */
function comCorFixada(cfg: ConfigConta, de: string): ConfigConta {
  if (cfg.categoriaCor?.[de]) return cfg;
  return { ...cfg, categoriaCor: { ...cfg.categoriaCor, [de]: corDaCategoriaVisual(cfg, de) } };
}

/** Renomeia na lista, no ícone, na cor, no teto (só categorias) e em todos os lançamentos que usam
 *  o nome, com o serviço da web (um só `update`, escrita direta). Sem resposta em 15 s diz-o, e o
 *  pedido seguinte só entra quando a resposta chegar. */
export function renomearItem(
  uid: string,
  lista: ListaItens,
  de: string,
  para: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return umDeCadaVez(async (adiar) => {
    const recusa = await semRede(uid);
    if (recusa) return recusa;
    // Só DEPOIS da rede se lê a conta. Sem os lançamentos a cascata deixava-os com o nome velho.
    const conta = lerConta();
    if (conta === null) return invalido(MSG_SEM_SINCRONIZAR);
    const { cfg } = conta;
    if (!cfg[lista].includes(de)) return invalido(jaNaoExiste(lista));
    let nome: string;
    try {
      nome = validarNomeNovo(cfg[lista], de, para);
    } catch (e) {
      return invalido(mensagemDeErroDados(e, "Nome inválido."));
    }
    const r = await esperarResposta(
      uid,
      lista === "fontesReceita"
        ? renomearFonte(uid, comCorFixada(cfg, de), de, nome)
        : renomearCategoria(uid, comCorFixada(cfg, de), lista, de, nome),
      MSG_ERRO_RENOMEAR_ITEM,
      `Agora chama-se ${nome}`,
      avisar ?? mostrarToast,
    );
    if (r.estado === "semResposta") {
      adiar(r.fim);
      mostrarToast(MSG_SEM_RESPOSTA_RENOMEAR_ITEM);
      return { estado: "pedido" };
    }
    return r.estado === "recusado" ? { estado: "recusado", erro: r.erro } : { estado: "pedido" };
  });
}

/** O que ícone e cor conferem antes de gravar: a configuração carregada, o nome ainda na lista e
 *  um nome que serve de chave no banco. Devolve a recusa, ou `null` se pode seguir. */
function conferirNome(lista: ListaItens, nome: string): ResultadoRegisto | null {
  const cfg = cfgAgora();
  if (cfg === null) return invalido(MSG_SEM_SINCRONIZAR);
  if (!cfg[lista].includes(nome)) return invalido(jaNaoExiste(lista));
  try {
    exigirNomeComoChave(nome);
  } catch (e) {
    return invalido(mensagemDeErroDados(e, "Nome inválido."));
  }
  return null;
}

/** O ícone de um item (`categoriaIcone/{nome}`); `null` tira-o. */
export function escolherIconeCategoria(
  uid: string,
  lista: ListaItens,
  nome: string,
  id: string | null,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const recusa = conferirNome(lista, nome);
  if (recusa) return Promise.resolve(recusa);
  const r = montarIcone(id, IDS_ICONES);
  if (!r.ok) return Promise.resolve(invalido(r.erro));
  return guardar(uid, () => definirIconeCategoria(uid, nome, r.valor), avisar, MSG_ERRO_ICONE);
}

/** A cor de um item (`categoriaCor/{nome}`); `null` volta à cor automática. Só as fontes de
 *  receita podem ter o verde. */
export function escolherCorCategoria(
  uid: string,
  lista: ListaItens,
  nome: string,
  cor: string | null,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const recusa = conferirNome(lista, nome);
  if (recusa) return Promise.resolve(recusa);
  const r = montarCorCategoria(cor, grelhaDa(lista));
  if (!r.ok) return Promise.resolve(invalido(r.erro));
  return guardar(uid, () => definirCorCategoria(uid, nome, r.valor), avisar, MSG_ERRO_COR);
}
