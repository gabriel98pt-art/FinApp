// A escrita das transferências (P5e) e o mover uma carga, pelos serviços verdadeiros, com só o ponto
// de escrita simulado: a terceira perna da prova de paridade (as outras duas são a web e a app
// nativa, que leem os MESMOS casos de `testes/casosTransferencias.ts`). Cada caso dá o pacote
// esperado, escrito à mão, em cêntimos. Depois, o ESTADO FINAL: aplica-se o pacote à conta e
// conferem-se os saldos e a fatura do cartão, com as MESMAS funções da web.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { aplicarPacoteTransferencias } from "../testes/aplicarPacoteTransferencias";
import type { ContaFaturas } from "../testes/casosFaturas";
import { canonico } from "../testes/casosParcelasEscrita";
import {
  CASOS_MOVER_CARGA,
  CASOS_TRANSFERENCIAS,
  contaDoCasoTransferencias,
  HOJE_TRANSFERENCIAS,
  type CasoMoverCarga,
  type CasoTransferencia,
} from "../testes/casosTransferencias";
import { resumosDasContas } from "../utils/cartoes-e-parcelas/contas";
import { calcularFatura, montarDadosFatura } from "../utils/cartoes-e-parcelas/fatura";
import {
  descricaoParaEditar,
  montarTransferencia,
  type EntradaTransferencia,
} from "../utils/lancamentos/montarTransferencia";
import { dadosDespesaDaCarga, montarMoverCarga } from "../utils/tvde-e-veiculo/veiculo";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
/** Tudo o que chega ao ponto de escrita, um objeto por chamada. */
const pacotes: Record<string, unknown>[] = [];
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que o serviço os pede.
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
  update: async (_r: unknown, mudancas: Record<string, unknown>) => {
    pacotes.push(mudancas);
  },
}));
const snapshot = vi.fn();
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => snapshot() }));
vi.mock("./outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>) => {
    pacotes.push(patch);
  },
}));

const { atualizarTransferencia, criarTransferencia, novoIdDeLancamento, removerTransferencia } =
  await import("./lancamentosService");
const { criarDespesa } = await import("./lancamentosService");
const { gravarMoverCarga, removerCarga } = await import("./veiculoService");

const UID = "u1";

beforeEach(() => {
  pacotes.length = 0;
  contador = 0;
  snapshot.mockClear();
});

const dadosDe = (c: ContaFaturas) =>
  montarDadosFatura({
    despesas: c.despesas,
    despesasFixas: c.despesasFixas,
    transferencias: c.transferencias,
    parcelas: c.parcelas,
    veiculo: c.veiculo,
    receitas: c.receitas,
  });

const saldoDe = (c: ContaFaturas, conta: string) =>
  resumosDasContas(
    {
      receitas: c.receitas,
      despesasCorrentes: c.despesas,
      despesasFixas: c.despesasFixas,
      despesasFixasVeiculo: c.veiculo.despesasFixas,
      transferencias: c.transferencias,
      cargas: c.veiculo.cargas,
      despesasVeiculo: c.veiculo.despesas,
      parcelas: c.parcelas,
    },
    c.cfg,
    "2026-07",
    HOJE_TRANSFERENCIAS,
  ).find((r) => r.conta === conta)!.saldoAtual;

const faturaDe = (c: ContaFaturas, cartao: string, mes: string) =>
  calcularFatura(cartao, mes, dadosDe(c), c.cfg).devido;

/** O que a folha enviaria à lógica, a partir dos passos do caso. */
function entradaDoCaso(c: CasoTransferencia, conta: ContaFaturas): EntradaTransferencia {
  const op = c.operacao;
  if (op.tipo === "apagar") throw new Error("apagar não tem entrada");
  const base = op.tipo === "editar" ? conta.transferencias.find((t) => t.id === op.id)! : undefined;
  const dataDe = (d: "hoje" | "ontem") => (d === "hoje" ? HOJE_TRANSFERENCIAS : "2026-07-14");
  return {
    valor: op.digitos !== undefined ? Number(op.digitos) : base ? base.valor : null,
    data: op.data ? dataDe(op.data) : base ? base.data : HOJE_TRANSFERENCIAS,
    de: op.de ?? base?.de ?? "",
    para: op.para ?? base?.para ?? "",
    descricao: op.descricao ?? (base ? descricaoParaEditar(base) : ""),
  };
}

/** Executa um caso pelos serviços, como o ecrã nativo o faria. Devolve a frase se a lógica recusa. */
async function executar(c: CasoTransferencia, conta: ContaFaturas): Promise<string | null> {
  const op = c.operacao;
  if (op.tipo === "apagar") {
    await removerTransferencia(UID, op.id);
    return null;
  }
  const r = montarTransferencia(entradaDoCaso(c, conta));
  if (!r.ok) return r.erro;
  if (op.tipo === "criar") await criarTransferencia(UID, r.dados);
  else await atualizarTransferencia(UID, { ...r.dados, id: op.id });
  return null;
}

describe("os serviços dão o pacote esperado, à mão, em cada caso", () => {
  test.each(CASOS_TRANSFERENCIAS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const conta = contaDoCasoTransferencias(c.ajuste);
    const recusa = await executar(c, conta);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      // Nada se grava e não fica ponto de desfazer.
      expect(pacotes).toEqual([]);
      expect(snapshot).not.toHaveBeenCalled();
      return;
    }
    expect(recusa).toBeNull();
    // UM pacote por operação e UM ponto de desfazer.
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    expect(snapshot).toHaveBeenCalledTimes(1);
  });
});

describe("o estado final depois de cada operação", () => {
  test.each(
    CASOS_TRANSFERENCIAS.filter((c) => "pacote" in c.esperado && c.depois).map(
      (c) => [c.nome, c] as const,
    ),
  )("%s", async (_nome, c) => {
    const antes = contaDoCasoTransferencias(c.ajuste);
    await executar(c, antes);
    const depois = pacotes.reduce(aplicarPacoteTransferencias, antes);
    for (const [conta, saldo] of Object.entries(c.depois!.saldos ?? {})) {
      expect(saldoDe(depois, conta)).toBe(saldo);
    }
    for (const f of c.depois!.faturas ?? []) {
      expect(faturaDe(depois, f.cartao, f.mes)).toBe(f.devido);
    }
  });

  test("o pacote nunca tem chaves undefined (o RTDB recusaria o pacote inteiro)", async () => {
    for (const c of CASOS_TRANSFERENCIAS.filter((x) => "pacote" in x.esperado)) {
      pacotes.length = 0;
      await executar(c, contaDoCasoTransferencias(c.ajuste));
      for (const valor of pacotes.flatMap((p) => Object.values(p))) {
        if (valor !== null && typeof valor === "object") {
          expect(Object.values(valor).includes(undefined)).toBe(false);
        }
      }
    }
  });

  test("uma transferência antiga com nota fica sem a chave nota depois de guardada", async () => {
    const c = CASOS_TRANSFERENCIAS.find((x) => x.nome.startsWith("editar: antiga com"))!;
    const antes = contaDoCasoTransferencias(c.ajuste);
    expect(antes.transferencias.find((t) => t.id === "tD2")).toHaveProperty("nota", "Julho");
    await executar(c, antes);
    const depois = pacotes.reduce(aplicarPacoteTransferencias, antes);
    const tD2 = depois.transferencias.find((t) => t.id === "tD2")!;
    expect("nota" in tD2).toBe(false);
    expect(tD2.descricao).toBe("Renda — Julho");
  });
});

// ---------------------------------------------------------------------------------------------
// Mover uma carga
// ---------------------------------------------------------------------------------------------

/** Como faz a web: cria a despesa e DEPOIS apaga a carga, dois passos (`Transacoes.tsx`). */
async function moverComoAWeb(c: CasoMoverCarga) {
  await criarDespesa(UID, dadosDespesaDaCarga(c.carga, c.categoria ?? "Outros"));
  await removerCarga(UID, c.carga.id);
}

/** Como faz a nativa: o id nasce antes e vai UM pacote com as duas folhas. */
async function moverComoANativa(c: CasoMoverCarga) {
  const patch = montarMoverCarga(
    c.carga,
    c.categoria ?? "Outros",
    novoIdDeLancamento(UID, "despesasCorrentes"),
  );
  await gravarMoverCarga(UID, patch);
}

describe("mover uma carga para as despesas", () => {
  test.each(CASOS_MOVER_CARGA.map((c) => [c.nome, c] as const))(
    "%s: um pacote só, igual aos dois passos da web juntos",
    async (_nome, c) => {
      await moverComoANativa(c);
      expect(pacotes).toHaveLength(1);
      expect(canonico(pacotes[0])).toBe(canonico(c.esperado.pacote));
      // UM ponto de desfazer e a raiz da conta (as duas chaves na mesma escrita).
      expect(snapshot).toHaveBeenCalledTimes(1);
      const nativa = pacotes[0];

      pacotes.length = 0;
      contador = 0;
      snapshot.mockClear();
      await moverComoAWeb(c);
      // A web escreve em dois passos (e dois pontos de desfazer); juntos dão o pacote da nativa.
      expect(pacotes).toHaveLength(2);
      expect(snapshot).toHaveBeenCalledTimes(2);
      expect(canonico(Object.assign({}, ...pacotes))).toBe(canonico(nativa));
    },
  );

  test.each(CASOS_MOVER_CARGA.map((c) => [c.nome, c] as const))(
    "%s: no estado final a carga saiu, a despesa existe e a fatura está como esperado",
    async (_nome, c) => {
      const antes = contaDoCasoTransferencias({ cargas: [c.carga] });
      await moverComoANativa(c);
      const depois = pacotes.reduce(aplicarPacoteTransferencias, antes);
      expect(depois.veiculo.cargas.some((x) => x.id === c.carga.id)).toBe(false);
      const criada = depois.despesas.find((d) => d.id === "ID_1")!;
      expect(criada.valor).toBe(c.carga.custo);
      expect(criada.descricao).toBe(c.carga.local);
      if (c.fatura) {
        expect(faturaDe(antes, c.fatura.cartao, c.fatura.mes)).toBe(c.fatura.antes);
        expect(faturaDe(depois, c.fatura.cartao, c.fatura.mes)).toBe(c.fatura.depois);
      }
    },
  );
});
