// Persistência de lançamentos no Realtime Database (seção 8): componentes de
// UI nunca importam firebase/* — só este serviço. Cada conta é isolada em
// users/{uid} (Security Rules); `fin_v5` marca o schema da reescrita
// (o app legado usava fin_v4).

import { onValue, push, ref } from "firebase/database";
import { db } from "./firebase";
import { gravarPatch, gravarValor } from "./outbox";
import { snapshotHistorico } from "../stores/historicoStore";
import { semIndefinidos } from "../utils/dados/semIndefinidos";
import { hojeIso } from "../utils/lancamentos/calculos";
import type {
  Cents,
  DespesaCorrente,
  DespesaFixa,
  Id,
  IsoDate,
  Parcela,
  Receita,
  Transferencia,
  YearMonth,
} from "../types";

type Dominio = "receitas" | "despesasCorrentes" | "parcelas" | "despesasFixas" | "transferencias";

export function caminhoDominio(uid: string, dominio: Dominio, id?: Id): string {
  return `users/${uid}/fin_v5/${dominio}${id ? `/${id}` : ""}`;
}
const caminho = caminhoDominio;

// Vive em `utils/dados/` (o ponto de escrita `outbox.ts` também o usa); re-exportada daqui
// porque é onde o resto dos serviços e dos testes já a importam.
export { semIndefinidos };

/** RTDB devolve um objeto {pushId: dados}; convertemos para lista com id. */
function paraLista<T extends { id: Id }>(val: Record<string, Omit<T, "id">> | null): T[] {
  if (!val) return [];
  return Object.entries(val).map(([id, dados]) => ({ ...dados, id }) as T);
}

/** `aoErro` é o cancelCallback do Firebase: dispara quando a subscrição é
 *  recusada (regra de segurança) ou cai. Sem ele, a store fica presa em
 *  "carregando" para sempre — ver ErroSincronizacao. */
function observar<T extends { id: Id }>(
  uid: string,
  dominio: Dominio,
  cb: (itens: T[]) => void,
  aoErro: (erro: Error) => void,
): () => void {
  return onValue(
    ref(db, caminho(uid, dominio)),
    (snap) => {
      cb(paraLista<T>(snap.val()));
    },
    aoErro,
  );
}

async function criar<T extends { id: Id }>(
  uid: string,
  dominio: Dominio,
  dados: Omit<T, "id">,
): Promise<Id> {
  snapshotHistorico();
  // O id nasce aqui, sem rede: reenviar o pacote nunca duplica o registo.
  const id = push(ref(db, caminho(uid, dominio))).key!;
  await gravarValor(uid, `${dominio}/${id}`, semIndefinidos(dados));
  return id;
}

async function atualizar<T extends { id: Id }>(uid: string, dominio: Dominio, item: T) {
  snapshotHistorico();
  const { id, ...dados } = item;
  await gravarValor(uid, `${dominio}/${id}`, semIndefinidos(dados));
}

async function remover(uid: string, dominio: Dominio, id: Id) {
  snapshotHistorico();
  await gravarValor(uid, `${dominio}/${id}`, null);
}

/** Um id novo para um lançamento, ainda sem gravar (`push().key` nasce sem rede). */
export const novoIdDeLancamento = (uid: string, dominio: "receitas" | "despesasCorrentes"): Id =>
  push(ref(db, caminho(uid, dominio))).key!;

/** Troca o lado de um lançamento (despesa ↔ receita) num SÓ pacote: cria no domínio novo e apaga
 *  no antigo (ver `utils/lancamentos/trocaDeLado.ts`, que monta o `patch`), com UM ponto de
 *  desfazer. Só a app nativa o usa; a web continua com os dois passos (`criar` e `remover`). */
export async function gravarTrocaDeLado(uid: string, patch: Record<string, unknown>) {
  snapshotHistorico();
  await gravarPatch(uid, patch);
}

// ---- Receitas ----
export const observarReceitas = (
  uid: string,
  cb: (itens: Receita[]) => void,
  aoErro: (erro: Error) => void,
) => observar<Receita>(uid, "receitas", cb, aoErro);
export const criarReceita = (uid: string, dados: Omit<Receita, "id">) =>
  criar<Receita>(uid, "receitas", dados);
export const atualizarReceita = (uid: string, item: Receita) => atualizar(uid, "receitas", item);
export const removerReceita = (uid: string, id: Id) => remover(uid, "receitas", id);

// ---- Despesas correntes ----
export const observarDespesas = (
  uid: string,
  cb: (itens: DespesaCorrente[]) => void,
  aoErro: (erro: Error) => void,
) => observar<DespesaCorrente>(uid, "despesasCorrentes", cb, aoErro);
export const criarDespesa = (uid: string, dados: Omit<DespesaCorrente, "id">) =>
  criar<DespesaCorrente>(uid, "despesasCorrentes", dados);
export const atualizarDespesa = (uid: string, item: DespesaCorrente) =>
  atualizar(uid, "despesasCorrentes", item);
export const removerDespesa = (uid: string, id: Id) => remover(uid, "despesasCorrentes", id);

// ---- Parcelas ----
export const observarParcelas = (
  uid: string,
  cb: (itens: Parcela[]) => void,
  aoErro: (erro: Error) => void,
) => observar<Parcela>(uid, "parcelas", cb, aoErro);
export const criarParcela = (uid: string, dados: Omit<Parcela, "id">) =>
  criar<Parcela>(uid, "parcelas", dados);
export const atualizarParcela = (uid: string, item: Parcela) => atualizar(uid, "parcelas", item);

// ---- Despesas fixas gerais (aluguel, assinaturas, seguro etc. — fora do
// veículo, que tem seu próprio domínio em veiculoService.ts) ----
export const observarDespesasFixas = (
  uid: string,
  cb: (itens: DespesaFixa[]) => void,
  aoErro: (erro: Error) => void,
) => observar<DespesaFixa>(uid, "despesasFixas", cb, aoErro);
export const criarDespesaFixa = (uid: string, dados: Omit<DespesaFixa, "id">) =>
  criar<DespesaFixa>(uid, "despesasFixas", dados);
export const atualizarDespesaFixa = (uid: string, item: DespesaFixa) =>
  atualizar(uid, "despesasFixas", item);

/** Marca (ou desmarca) uma fixa como paga num mês. Além do booleano de
 *  sempre em `pagoPorMes`, grava um lançamento-espelho com a DATA REAL do
 *  pagamento (origem 'fixa', 01/09/2026) — mesmo papel do espelho que
 *  `pagarMesParcela` já cria para as parcelas. Sem isto, `pagoPorMes` sabe
 *  QUE mês foi pago mas não QUANDO de verdade — o "Despesas" do Início
 *  contava tudo pelo mês de vencimento, mesmo uma fixa paga com atraso já no
 *  mês seguinte (ver `despesaRegistradaMes`, utils/resumoMensal.ts).
 *
 *  `despesas` só é preciso pra desmarcar (achar e apagar o espelho certo) —
 *  ao marcar, o espelho é sempre novo. */
export async function alternarPagoDespesaFixa(
  uid: string,
  f: DespesaFixa,
  mes: YearMonth,
  pago: boolean,
  despesas: DespesaCorrente[],
  /** Data do pagamento e valor, quando não são hoje e o da fixa. */
  como: { data?: IsoDate; valor?: Cents } = {},
) {
  snapshotHistorico();
  if (pago) {
    const lancamento: Omit<DespesaCorrente, "id"> = {
      descricao: f.descricao,
      valor: como.valor ?? f.valor,
      data: como.data ?? hojeIso(),
      categoria: f.categoria,
      contaCartao: f.contaCartao,
      origem: "fixa",
      fixaId: f.id,
      fixaMes: mes,
    };
    const dcId = push(ref(db, caminho(uid, "despesasCorrentes"))).key!;
    await gravarPatch(uid, {
      [`despesasCorrentes/${dcId}`]: semIndefinidos(lancamento),
      [`despesasFixas/${f.id}/pagoPorMes/${mes}`]: true,
    });
    return;
  }
  const atualizacoes: Record<string, unknown> = {
    [`despesasFixas/${f.id}/pagoPorMes/${mes}`]: null,
  };
  despesas
    .filter((d) => d.origem === "fixa" && d.fixaId === f.id && d.fixaMes === mes)
    .forEach((d) => {
      atualizacoes[`despesasCorrentes/${d.id}`] = null;
    });
  await gravarPatch(uid, atualizacoes);
}

// ---- Transferências entre contas ----
export const observarTransferencias = (
  uid: string,
  cb: (itens: Transferencia[]) => void,
  aoErro: (erro: Error) => void,
) => observar<Transferencia>(uid, "transferencias", cb, aoErro);
export const criarTransferencia = (uid: string, dados: Omit<Transferencia, "id">) =>
  criar<Transferencia>(uid, "transferencias", dados);
export const atualizarTransferencia = (uid: string, item: Transferencia) =>
  atualizar(uid, "transferencias", item);
export const removerTransferencia = (uid: string, id: Id) => remover(uid, "transferencias", id);
