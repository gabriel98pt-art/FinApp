// Persistência do veículo (Parte A) em users/{uid}/fin_v5/veiculo/{cargas,
// despesas,despesasFixas,quilometragem} — 4 sub-coleções combinadas num único
// DadosVeiculo pra quem consome (utils/veiculo.ts, telas).

import { onValue, push, ref } from "firebase/database";
import { db } from "./firebase";
import { semIndefinidos } from "./lancamentosService";
import { gravarPatch, gravarValor } from "./outbox";
import { snapshotHistorico } from "../stores/historicoStore";
import { hojeIso } from "../utils/lancamentos/calculos";
import { VEICULO_VAZIO } from "../constants/veiculoPadrao";
import type {
  Abastecimento,
  Cents,
  DadosVeiculo,
  DespesaFixa,
  DespesaVeiculo,
  Id,
  IsoDate,
  RegistroKm,
  YearMonth,
} from "../types";

type SubDominio = "cargas" | "despesas" | "despesasFixas" | "quilometragem";

const raiz = (uid: string) => `users/${uid}/fin_v5/veiculo`;
const caminho = (uid: string, sub: SubDominio, id?: Id) =>
  `${raiz(uid)}/${sub}${id ? `/${id}` : ""}`;

function paraLista<T extends { id: Id }>(val: Record<string, Omit<T, "id">> | null): T[] {
  if (!val) return [];
  return Object.entries(val).map(([id, dados]) => ({ ...dados, id }) as T);
}

// Movida para constants/veiculoPadrao.ts (quebra de ciclo de import com
// stores/veiculoStore.ts — achado da auditoria de Arquitetura & Código);
// re-exportada daqui porque é onde o resto do app já a importava.
export { VEICULO_VAZIO };

/** Observa as 4 sub-coleções e chama `cb` com o DadosVeiculo combinado
 *  sempre que qualquer uma mudar. `aoErro` vai nas 4: se qualquer uma cair,
 *  o DadosVeiculo combinado fica incompleto, então a tela toda tem que
 *  avisar em vez de mostrar um veículo pela metade como se fosse o certo.
 *
 *  A PRIMEIRA chamada de `cb` só acontece depois que as 4 já responderam ao
 *  menos uma vez (achado da auditoria de Arquitetura). Sem isto, `cb` disparava
 *  assim que a mais rápida das 4 respondesse — e syncService.ts, que trata
 *  qualquer disparo como "terminou de carregar" (mesma convenção usada pelas
 *  stores de domínio único, que só têm 1 `onValue` cada), marcava
 *  `carregado: true` com um DadosVeiculo pela metade: 3 das 4 sub-coleções
 *  ainda no vazio inicial, indistinguível de "esta pessoa não tem nada
 *  aqui". Depois da carga inicial completa, qualquer uma mudando sozinha
 *  continua a disparar `cb` na hora, como sempre. */
export function observarVeiculo(
  uid: string,
  cb: (dados: DadosVeiculo) => void,
  aoErro: (erro: Error) => void,
): () => void {
  const atual: DadosVeiculo = { ...VEICULO_VAZIO };
  const respondeu = new Set<SubDominio>();
  function notificar(sub: SubDominio) {
    respondeu.add(sub);
    if (respondeu.size < 4) return;
    cb({ ...atual });
  }

  const paraCargas = onValue(
    ref(db, caminho(uid, "cargas")),
    (snap) => {
      atual.cargas = paraLista<Abastecimento>(snap.val());
      notificar("cargas");
    },
    aoErro,
  );
  const paraDespesas = onValue(
    ref(db, caminho(uid, "despesas")),
    (snap) => {
      atual.despesas = paraLista<DespesaVeiculo>(snap.val());
      notificar("despesas");
    },
    aoErro,
  );
  const paraFixas = onValue(
    ref(db, caminho(uid, "despesasFixas")),
    (snap) => {
      atual.despesasFixas = paraLista<DespesaFixa>(snap.val()).map((f) => ({
        ...f,
        pagoPorMes: f.pagoPorMes ?? {},
      }));
      notificar("despesasFixas");
    },
    aoErro,
  );
  const paraKm = onValue(
    ref(db, caminho(uid, "quilometragem")),
    (snap) => {
      atual.quilometragem = paraLista<RegistroKm>(snap.val());
      notificar("quilometragem");
    },
    aoErro,
  );

  return () => {
    paraCargas();
    paraDespesas();
    paraFixas();
    paraKm();
  };
}

async function criar<T extends { id: Id }>(uid: string, sub: SubDominio, dados: Omit<T, "id">) {
  snapshotHistorico();
  // O id nasce aqui, sem rede: reenviar o pacote nunca duplica o registo.
  const id = push(ref(db, caminho(uid, sub))).key!;
  await gravarValor(uid, `veiculo/${sub}/${id}`, semIndefinidos(dados));
  return id;
}

/** Edição de um item já existente (item 5) — mesma forma do
 *  `atualizarDespesaFixa` de lancamentosService: reescreve o nó inteiro sem os
 *  campos indefinidos, mantendo o id como chave. */
async function atualizar<T extends { id: Id }>(uid: string, sub: SubDominio, item: T) {
  snapshotHistorico();
  const { id, ...dados } = item;
  await gravarValor(uid, `veiculo/${sub}/${id}`, semIndefinidos(dados));
}

async function remover(uid: string, sub: SubDominio, id: Id) {
  snapshotHistorico();
  await gravarValor(uid, `veiculo/${sub}/${id}`, null);
}

// ---- Cargas elétricas ----
export const criarCarga = (uid: string, dados: Omit<Abastecimento, "id">) =>
  criar<Abastecimento>(uid, "cargas", dados);
export const atualizarCarga = (uid: string, item: Abastecimento) =>
  atualizar<Abastecimento>(uid, "cargas", item);
export const removerCarga = (uid: string, id: Id) => remover(uid, "cargas", id);

/** Move uma carga para as despesas comuns num SÓ pacote (ver `montarMoverCarga`): UM ponto de
 *  desfazer e uma só escrita na raiz da conta (não o sub «veiculo»), por isso pela caixa de saída ou
 *  grava as duas folhas ou nenhuma. Só a app nativa o usa; a web continua com os dois passos. */
export async function gravarMoverCarga(uid: string, patch: Record<string, unknown>) {
  snapshotHistorico();
  await gravarPatch(uid, patch);
}

// ---- Despesas variáveis do veículo ----
export const criarDespesaVeiculo = (uid: string, dados: Omit<DespesaVeiculo, "id">) =>
  criar<DespesaVeiculo>(uid, "despesas", dados);
export const atualizarDespesaVeiculo = (uid: string, item: DespesaVeiculo) =>
  atualizar<DespesaVeiculo>(uid, "despesas", item);
export const removerDespesaVeiculo = (uid: string, id: Id) => remover(uid, "despesas", id);

// ---- Despesas fixas do veículo ----
export const criarFixaVeiculo = (uid: string, dados: Omit<DespesaFixa, "id">) =>
  criar<DespesaFixa>(uid, "despesasFixas", dados);
export const atualizarFixaVeiculo = (uid: string, item: DespesaFixa) =>
  atualizar<DespesaFixa>(uid, "despesasFixas", item);
export const removerFixaVeiculo = (uid: string, id: Id) => remover(uid, "despesasFixas", id);

/** Grava SÓ os campos dados de uma fixa, cada um no seu caminho (`veiculo/despesasFixas/{id}/campo`,
 *  `null` apaga), num só pacote e com UM ponto de desfazer. Só a app nativa o usa (editar e encerrar
 *  uma fixa): a web continua a reescrever a fixa inteira com `atualizarFixaVeiculo`, e quem o faz com
 *  dados antigos apaga a marca de «paga» posta noutro aparelho. Nunca se lhe passa `pagoPorMes`. */
export async function gravarCamposFixaVeiculo(
  uid: string,
  id: Id,
  campos: Record<string, string | number | null>,
) {
  snapshotHistorico();
  await gravarPatch(
    uid,
    Object.fromEntries(Object.entries(campos).map(([k, v]) => [`despesasFixas/${id}/${k}`, v])),
    "veiculo",
  );
}

/** Mesmo espelho com data real que `alternarPagoDespesaFixa`
 *  (lancamentosService.ts) cria para as fixas gerais (01/09/2026) — aqui
 *  gravado em `veiculo/despesas`, não em `despesasCorrentes`, porque é onde
 *  as despesas do veículo vivem. Ver o comentário lá para o porquê. */
export async function alternarPagoFixaVeiculo(
  uid: string,
  f: DespesaFixa,
  mes: YearMonth,
  pago: boolean,
  despesas: DespesaVeiculo[],
  como: { data?: IsoDate; valor?: Cents } = {},
) {
  snapshotHistorico();
  if (pago) {
    const lancamento: Omit<DespesaVeiculo, "id"> = {
      descricao: f.descricao,
      valor: como.valor ?? f.valor,
      data: como.data ?? hojeIso(),
      categoria: f.categoria,
      contaCartao: f.contaCartao,
      origem: "fixa",
      fixaId: f.id,
      fixaMes: mes,
    };
    const dcId = push(ref(db, caminho(uid, "despesas"))).key!;
    await gravarPatch(
      uid,
      {
        [`despesas/${dcId}`]: semIndefinidos(lancamento),
        [`despesasFixas/${f.id}/pagoPorMes/${mes}`]: true,
      },
      "veiculo",
    );
    return;
  }
  const atualizacoes: Record<string, unknown> = {
    [`despesasFixas/${f.id}/pagoPorMes/${mes}`]: null,
  };
  despesas
    .filter((d) => d.origem === "fixa" && d.fixaId === f.id && d.fixaMes === mes)
    .forEach((d) => {
      atualizacoes[`despesas/${d.id}`] = null;
    });
  await gravarPatch(uid, atualizacoes, "veiculo");
}

// ---- Quilometragem ----
export const criarKm = (uid: string, dados: Omit<RegistroKm, "id">) =>
  criar<RegistroKm>(uid, "quilometragem", dados);
export const atualizarKm = (uid: string, item: RegistroKm) =>
  atualizar<RegistroKm>(uid, "quilometragem", item);
export const removerKm = (uid: string, id: Id) => remover(uid, "quilometragem", id);
