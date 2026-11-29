// Gravar na nativa uma despesa ou receita simples: registar (P4a), editar e apagar (P4b), a
// compra parcelada (P4e) e o abastecimento e a despesa do veículo (P4f). Valida e
// monta (`montarRegisto` e `montarEdicao`, a lógica pura, igual à da web) e grava pelos serviços
// de lançamentos, que seguem pela caixa de saída; cada serviço regista o ponto de desfazer
// (`snapshotHistorico`) antes de gravar, como na web. Os ecrãs só chamam isto.
//
// Limite conhecido (aceite): uma edição que fica na caixa de saída sem rede e é reenviada depois
// de o registo ter sido apagado noutro aparelho volta a criá-lo (o pacote reescreve o registo por
// inteiro, ver `services/outbox.ts`). No mesmo aparelho a fila é por ordem, por isso editar e
// depois apagar acaba sempre apagado.
import type { DespesaCorrente, Id, Receita } from "@partilhado/types";
import { registrarErro } from "@partilhado/services/erroService";
import { auth } from "@partilhado/services/firebase";
import { gravarComLimite } from "@partilhado/services/gravarComLimite";
import {
  atualizarDespesa,
  atualizarReceita,
  criarDespesa,
  criarReceita,
  gravarTrocaDeLado,
  novoIdDeLancamento,
  removerDespesa,
  removerReceita,
} from "@partilhado/services/lancamentosService";
import { localAtual } from "@partilhado/services/localAtual";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { demoLigado } from "../sessao/modoDemo";
import { criarParcela } from "@partilhado/services/parcelasService";
import { criarCarga, criarDespesaVeiculo } from "@partilhado/services/veiculoService";
import {
  montarParcelada,
  type EntradaParcelada,
} from "@partilhado/utils/cartoes-e-parcelas/montarParcelada";
import { mensagemDeErroDados, recusaDefinitiva } from "@partilhado/utils/dados/erroDados";
import {
  montarEdicao,
  montarRegisto,
  type EntradaRegisto,
} from "@partilhado/utils/lancamentos/montarRegisto";
import { montarTrocaDeLado } from "@partilhado/utils/lancamentos/trocaDeLado";
import {
  montarCarga,
  montarDespesaVeiculo,
  type EntradaCarga,
  type EntradaDespesaVeiculo,
} from "@partilhado/utils/tvde-e-veiculo/montarVeiculo";

export const MSG_ERRO_GRAVAR = "Não foi possível guardar. Tente de novo.";
/** Exportado para o teste. */
export const MSG_SEM_SESSAO = "A sessão terminou. Entre de novo para guardar.";
export const MSG_ERRO_APAGAR = "Não foi possível apagar. Tente de novo.";
export const MSG_DEMO = "Modo demonstração: nada foi gravado";

export type ResultadoRegisto =
  /** Pedido ao servidor; `avisar` já recebeu «Despesa registada» ou «Guardado no telemóvel...». */
  | { estado: "pedido" }
  /** Faltou ou está errado algum campo: nada se gravou. */
  | { estado: "invalido"; erro: string }
  /** O servidor recusou dentro do limite: nada ficou na caixa de saída, pode-se corrigir e repetir. */
  | { estado: "recusado"; erro: string }
  /** Falha passageira: o pacote ficou na caixa de saída e segue sozinho. Repetir criaria outro
   *  registo com outro id, por isso quem chama não oferece repetir. */
  | { estado: "guardado" };

/** Um erro de gravação dentro do limite de espera (ver `gravarComLimite`) não lança: vem como
 *  `recusado` (com a mensagem para mostrar) ou `guardado`. `escrita` só é chamada aqui dentro,
 *  para o pedido ao serviço nascer já protegido pelo `try`. Exportada: as escritas das parcelas
 *  (`registarParcelas.ts`) usam o mesmo caminho. */
export async function gravar(
  uid: string,
  escrita: () => Promise<unknown>,
  ok: string,
  avisar: ((mensagem: string) => void) | undefined,
  mensagemErro: string,
): Promise<ResultadoRegisto> {
  // Modo demo: o banco aponta para uma porta morta e a escrita nunca responde. Pede-se na mesma (a
  // mudança aparece só em memória, nada sai) mas não se espera por ela: o aviso de sucesso vai por
  // `avisar`, como fora do demo, porque é ele que fecha a folha.
  if (demoLigado()) {
    escrita().catch((e: unknown) => mostrarToast(mensagemDeErroDados(e, mensagemErro)));
    (avisar ?? mostrarToast)(MSG_DEMO);
    return { estado: "pedido" };
  }
  try {
    await gravarComLimite(uid, escrita(), ok, avisar);
    return { estado: "pedido" };
  } catch (e) {
    void registrarErro(uid, {
      mensagem: e instanceof Error ? e.message : String(e),
      pilha: e instanceof Error ? e.stack : undefined,
      url: localAtual(),
      timestamp: Date.now(),
    });
    if (recusaDefinitiva(e, auth.currentUser?.uid === uid)) {
      return { estado: "recusado", erro: mensagemDeErroDados(e, mensagemErro) };
    }
    return { estado: "guardado" };
  }
}

export function registarLancamento(
  uid: string,
  entrada: EntradaRegisto,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const r = montarRegisto(entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => (r.tipo === "receita" ? criarReceita(uid, r.dados) : criarDespesa(uid, r.dados)),
    r.tipo === "receita" ? "Receita registada" : "Despesa registada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Cria uma compra parcelada: UMA parcela (`parcelas/{id}`, com o total e o número de parcelas;
 *  nunca uma lista de prestações) num só valor, por isso pela caixa de saída ou chega inteira ou não
 *  chega, com um só ponto de desfazer (o `snapshotHistorico` do serviço). O id nasce no telemóvel:
 *  reenviar nunca duplica. Editar e apagar parcelas são do Cartões (P5). */
export function registarParcelada(
  uid: string,
  entrada: EntradaParcelada,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const r = montarParcelada(entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => criarParcela(uid, r.dados),
    `Parcela criada em ${r.dados.numParcelas}x`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Cria um abastecimento (carga elétrica ou a combustível): UM registo `veiculo/cargas/{id}` num só
 *  valor, por isso pela caixa de saída ou chega inteiro ou não chega, com um só ponto de desfazer.
 *  Não cria nenhum lançamento financeiro ao lado (como na web): os totais e as faturas leem o
 *  veículo. O id nasce no telemóvel: reenviar nunca duplica. Editar e apagar são do Veículo (P8). */
export function registarCarga(
  uid: string,
  entrada: EntradaCarga,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const r = montarCarga(entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => criarCarga(uid, r.dados),
    "Abastecimento registado",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Cria uma despesa do veículo: UM registo `veiculo/despesas/{id}`, com as mesmas garantias de
 *  `registarCarga`. */
export function registarDespesaVeiculo(
  uid: string,
  entrada: EntradaDespesaVeiculo,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const r = montarDespesaVeiculo(entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => criarDespesaVeiculo(uid, r.dados),
    "Despesa do veículo registada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Grava a edição de `editando` (o registo como está agora na conta) no mesmo caminho, inteiro:
 *  o que o formulário não mostra mantém-se (ver `montarEdicao`). */
export function atualizarLancamento(
  uid: string,
  editando: DespesaCorrente | Receita,
  entrada: EntradaRegisto,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const r = montarEdicao(editando, entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () =>
      r.tipo === "receita" ? atualizarReceita(uid, r.registo) : atualizarDespesa(uid, r.registo),
    "Alterações guardadas",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Troca o lado de `editando` (despesa para receita ou ao contrário) num SÓ pacote: cria o registo
 *  no domínio novo, com o id nascido aqui, e apaga o antigo, com um só ponto de desfazer. Pela
 *  caixa de saída ou grava tudo ou nada: sem rede nunca fica a meio. `despesas` são as da conta,
 *  para desligar os reembolsos que apontavam para uma despesa que muda de lado. */
export function trocarLadoLancamento(
  uid: string,
  editando: DespesaCorrente | Receita,
  entrada: EntradaRegisto,
  despesas: DespesaCorrente[],
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const dominioNovo = entrada.tipo === "receita" ? "receitas" : "despesasCorrentes";
  const r = montarTrocaDeLado(editando, entrada, novoIdDeLancamento(uid, dominioNovo), despesas);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => gravarTrocaDeLado(uid, r.patch),
    r.tipo === "receita" ? "Virou receita" : "Virou despesa",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga o registo (grava `null` no caminho dele). As travas (fatura, parcela, ajuste) e a
 *  confirmação são de quem chama (`acoesLancamento`). */
export function apagarLancamento(
  uid: string,
  tipo: "despesa" | "receita",
  id: Id,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => (tipo === "receita" ? removerReceita(uid, id) : removerDespesa(uid, id)),
    tipo === "receita" ? "Receita apagada" : "Despesa apagada",
    avisar,
    MSG_ERRO_APAGAR,
  );
}
