// As ações das categorias de despesa e das fontes de receita que o ecrã chama (P9e): registar o
// nome escrito e apagar com pergunta. A pergunta vem DEPOIS de o menu da linha sair (um alerta por
// cima de uma folha a sair falha no iOS; quem chama espera por `aoFicarFechada`). As frases são as
// da web; recusas e «já não existe» vão para o toast (`dizer`), nunca em silêncio.
import { fraseComDado } from "../idioma/idioma";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { dizer, uidAtual } from "./acoesVeiculo";
import { cfgAgora } from "./registarDefinicoes";
import { apagarItem, criarItem, motivoDeNaoApagar, type ListaItens } from "./registarCategorias";
import { mostrarToast } from "@partilhado/stores/toastStore";

/** Regista o nome escrito. Devolve `true` se o pedido seguiu (o campo pode esvaziar-se); numa
 *  recusa o toast diz porquê e o texto fica para a pessoa corrigir. */
export async function registarItemComAviso(lista: ListaItens, nome: string): Promise<boolean> {
  const uid = uidAtual();
  if (!uid) return false;
  const r = await criarItem(uid, lista, nome);
  dizer(r);
  return r.estado === "pedido" || r.estado === "guardado";
}

/** Pergunta «Apagar {nome}? Lançamentos que já usam esse nome não mudam.» e apaga da lista. */
export async function excluirItem(lista: ListaItens, nome: string): Promise<void> {
  // Confere ANTES de perguntar: não se pergunta «Apagar X?» para depois recusar. (Sem a conta
  // carregada pergunta-se, e o pedido diz o que falta.)
  const cfg = cfgAgora();
  const motivo = cfg ? motivoDeNaoApagar(cfg, lista, nome) : null;
  if (motivo) {
    mostrarToast(motivo);
    return;
  }
  if (
    !(await confirmarAcao(
      fraseComDado("Apagar {}? Lançamentos que já usam esse nome não mudam.", nome),
    ))
  )
    return;
  const uid = uidAtual();
  if (uid) dizer(await apagarItem(uid, lista, nome));
}
