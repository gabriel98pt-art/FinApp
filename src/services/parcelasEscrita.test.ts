// A escrita das parcelas (P5c) pelos serviços verdadeiros, com só o ponto de escrita simulado: a
// terceira perna da prova de paridade (as outras duas são a página da web e o ecrã da app nativa,
// que leem os MESMOS casos de `testes/casosParcelasEscrita.ts`). Cada caso dá o pacote esperado,
// escrito à mão. Depois, o ESTADO FINAL: aplica-se o pacote à conta e conferem-se a parcela, a
// soma dos meses e as faturas dos meses seguintes, que usam as MESMAS funções da web.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { aplicarPacote, type ContaDeParcelas } from "../testes/aplicarPacote";
import {
  canonico,
  CASOS_PARCELAS_ESCRITA,
  cfgEscrita,
  despesasEscrita,
  HOJE_ESCRITA,
  MES_ESCRITA,
  MUDANCAS_DE_FATURA,
  parcelasEscrita,
  type CasoParcelaEscrita,
} from "../testes/casosParcelasEscrita";
import { calcularFatura } from "../utils/cartoes-e-parcelas/fatura";
import { acoesDaParcela } from "../utils/cartoes-e-parcelas/acoesParcela";
import {
  camposDaEdicao,
  montarEdicaoParcela,
  type EntradaEdicaoParcela,
} from "../utils/cartoes-e-parcelas/montarEdicaoParcela";
import { parcelaQuitada, estaEfetivamentePaga } from "../utils/cartoes-e-parcelas/parcelas";
import { quadroDeValores } from "../utils/cartoes-e-parcelas/quadroValoresParcela";
import { mensagemDeErroDados } from "../utils/dados/erroDados";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
}));
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: vi.fn() }));
/** Tudo o que chega ao ponto de escrita, um objeto por chamada; `sub` põe o prefixo às chaves, como a caixa de saída. */
const pacotes: Record<string, unknown>[] = [];
vi.mock("./outbox", () => ({
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub = "") => {
    pacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
  },
}));

const { pagarMesParcela, quitarParcela, estornarMesParcela, definirValorDoMes, limparValorDoMes } =
  await import("./parcelasService");
const { excluirParcela } = await import("./parcelasService");
const { atualizarParcela, atualizarDespesa } = await import("./lancamentosService");
const { adicionarItemLista, removerItemLista } = await import("./cfgService");

const UID = "u1";
const conta0: ContaDeParcelas = { parcelas: parcelasEscrita, despesas: despesasEscrita };

beforeEach(() => {
  pacotes.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});

/** A entrada da folha «Editar parcela» depois de a pessoa mexer (a mesma que o ecrã monta). */
function entradaDoCaso(c: CasoParcelaEscrita & { operacao: { tipo: "editar" } }) {
  const p = parcelasEscrita.find((x) => x.id === c.alvo)!;
  const m = c.operacao.muda;
  const base = camposDaEdicao(p);
  const e: EntradaEdicaoParcela = {
    ...base,
    tipoCartao: (c.cfg ?? cfgEscrita).tipoCartao,
    descricao: m.descricao ?? base.descricao,
    total: m.digitosTotal !== undefined ? Number(m.digitosTotal) : base.total,
    numParcelas: m.numParcelas ?? base.numParcelas,
    primeiroMes: m.primeiroMes ?? base.primeiroMes,
    diaVencimento: m.dia ?? base.diaVencimento,
    // A opção vazia da categoria chama-se «Parcelas».
    categoria:
      m.categoria !== undefined ? (m.categoria === "Parcelas" ? "" : m.categoria) : base.categoria,
    cartao: m.cartao ?? base.cartao,
    intermediador: m.intermediador ?? base.intermediador,
    debitoDireto: m.debitoDireto ?? base.debitoDireto,
  };
  return { p, e };
}

/** Executa um caso pelos serviços; devolve a frase da recusa, se houve. */
async function executar(c: CasoParcelaEscrita): Promise<string | null> {
  const mes = c.mes ?? MES_ESCRITA;
  const cfg = c.cfg ?? cfgEscrita;
  const despesas = despesasEscrita;
  const p = parcelasEscrita.find((x) => x.id === c.alvo)!;
  const op = c.operacao;
  switch (op.tipo) {
    case "pagarMes": {
      const m = acoesDaParcela(p, despesas, mes, HOJE_ESCRITA).pagarMes;
      if (!m) throw new Error("a ação não se oferece");
      await pagarMesParcela(UID, p, m);
      return null;
    }
    case "pagarTudo":
      await quitarParcela(UID, p, mes, HOJE_ESCRITA);
      return null;
    case "estornar": {
      const m = acoesDaParcela(p, despesas, mes, HOJE_ESCRITA).estornar;
      if (!m) throw new Error("a ação não se oferece");
      await estornarMesParcela(UID, p, m, despesas);
      return null;
    }
    case "ajustarValor":
      await definirValorDoMes(UID, p, op.mes, Number(op.digitos), despesas);
      return null;
    case "usarAutomatico":
      await limparValorDoMes(UID, p, op.mes, despesas);
      return null;
    case "ajustarVarios":
      for (const a of op.acertos)
        await definirValorDoMes(UID, p, a.mes, Number(a.digitos), despesas);
      return null;
    case "editar": {
      const { p: antes, e } = entradaDoCaso({ ...c, operacao: op });
      const r = montarEdicaoParcela(antes, e);
      if (!r.ok) return r.erro;
      await atualizarParcela(UID, r.parcela);
      return null;
    }
    case "apagar":
      await excluirParcela(UID, p, despesas);
      return null;
    case "adicionarServico": {
      const nome = op.nome.trim();
      if (!nome) return "Escreva um nome primeiro.";
      try {
        await adicionarItemLista(UID, cfg, "intermediadoresParcelamento", nome);
        return null;
      } catch (e) {
        return mensagemDeErroDados(e, "Não foi possível registar.");
      }
    }
    case "removerServico":
      await removerItemLista(UID, cfg, "intermediadoresParcelamento", op.nome);
      return null;
    case "cartaoDoPagamento": {
      const d = despesas.find((x) => x.id === c.alvo)!;
      await atualizarDespesa(UID, { ...d, contaCartao: op.cartao || undefined });
      return null;
    }
  }
}

describe("os serviços dão o pacote esperado, à mão, em cada caso", () => {
  test.each(CASOS_PARCELAS_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const recusa = await executar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      return;
    }
    expect(recusa).toBeNull();
    const esperados = "pacote" in c.esperado ? [c.esperado.pacote] : c.esperado.pacotes;
    // Um pacote por operação: nada a meio.
    expect(pacotes.map(canonico)).toEqual(esperados.map(canonico));
    // O ponto de desfazer é um por operação (um por pacote).
  });
});

/** O estado da conta depois de o caso, aplicando os pacotes que ele gravou. */
async function depoisDe(nome: string): Promise<ContaDeParcelas> {
  const c = CASOS_PARCELAS_ESCRITA.find((x) => x.nome === nome)!;
  await executar(c);
  return pacotes.reduce((conta, pac) => aplicarPacote(conta, pac), conta0);
}
const parcelaDe = (conta: ContaDeParcelas, id: string) => conta.parcelas.find((p) => p.id === id)!;

describe("o estado final depois de cada operação", () => {
  test("pagar o último mês fecha a parcela e o valor pago é o acertado", async () => {
    const antes = parcelaDe(conta0, "pI");
    expect(parcelaQuitada(antes, MES_ESCRITA, HOJE_ESCRITA)).toBe(false);
    const depois = await depoisDe("pagar o último mês, com valor acertado (fecha a parcela)");
    expect(parcelaQuitada(parcelaDe(depois, "pI"), MES_ESCRITA, HOJE_ESCRITA)).toBe(true);
    // 36,00 + 34,01 = 70,01: o total da compra.
    const pagos = depois.despesas.filter((d) => d.parcelaId === "pI").map((d) => d.valor);
    expect(pagos.reduce((s, v) => s + v, 0)).toBe(7001);
  });

  test.each([
    ["quitar com 3 meses em aberto", "pB", MES_ESCRITA],
    ["quitar uma parcela em débito direto", "pA", MES_ESCRITA],
    ["quitar com valores acertados à mão", "pF", MES_ESCRITA],
    ["quitar depois da virada de ano, em débito direto", "pG", "2027-01"],
  ])("%s liquida a parcela e cria UM lançamento", async (nome, id, mes) => {
    const depois = await depoisDe(nome);
    expect(parcelaQuitada(parcelaDe(depois, id), mes, HOJE_ESCRITA)).toBe(true);
    const novos = depois.despesas.filter((d) => !conta0.despesas.some((x) => x.id === d.id));
    expect(novos).toHaveLength(1);
    expect(novos[0].parcelaMes).toBe("quit");
  });

  test("estornar desmarca o mês e apaga o lançamento dele, só esse", async () => {
    const depois = await depoisDe("estornar o último mês pago");
    const pB = parcelaDe(depois, "pB");
    expect(pB.pagoPorMes).toEqual({ "2026-05": true, "2026-06": true });
    expect(estaEfetivamentePaga(pB, "2026-07")).toBe(false);
    expect(depois.despesas.map((d) => d.id)).not.toContain("mB7");
    expect(depois.despesas.map((d) => d.id)).toEqual(expect.arrayContaining(["mB5", "mB6"]));
  });

  test("apagar a parcela deixa os lançamentos como despesas normais", async () => {
    const depois = await depoisDe(
      "apagar uma parcela com meses pagos: os lançamentos ficam soltos",
    );
    expect(depois.parcelas.map((p) => p.id)).not.toContain("pB");
    for (const id of ["mB5", "mB6", "mB7"]) {
      const d = depois.despesas.find((x) => x.id === id)!;
      expect(d.origem).toBeUndefined();
      expect(d.parcelaId).toBeUndefined();
      expect(d.valor).toBe(10000);
    }
  });

  test("acertos que somam o total: a soma dos meses é o total, sem aviso", async () => {
    const depois = await depoisDe("acertos que somam o total");
    const q = quadroDeValores(parcelaDe(depois, "pH"), depois.despesas, MES_ESCRITA, HOJE_ESCRITA);
    // 30,00 + 35,00 + 35,00 = 100,00.
    expect(q.meses.map((m) => m.atual)).toEqual([3000, 3500, 3500]);
    expect(q.soma).toBe(10000);
    expect(q.diferenca).toBe(0);
  });

  test("um acerto que não soma o total grava e o quadro avisa da diferença", async () => {
    const depois = await depoisDe("um acerto que faz a soma não bater com o total grava na mesma");
    const q = quadroDeValores(parcelaDe(depois, "pH"), depois.despesas, MES_ESCRITA, HOJE_ESCRITA);
    // 40,00 + 33,33 + 33,33 = 106,66: 6,66 acima de 100,00.
    expect(q.meses.map((m) => m.atual)).toEqual([4000, 3333, 3333]);
    expect(q.soma).toBe(10666);
    expect(q.diferenca).toBe(666);
  });

  test("acertar um mês pago corrige o lançamento dele no mesmo pacote", async () => {
    const depois = await depoisDe("acertar o valor de um mês já pago, com o lançamento");
    expect(depois.despesas.find((d) => d.id === "mB7")!.valor).toBe(10500);
    expect(parcelaDe(depois, "pB").overridePorMes).toEqual({ "2026-07": 10500 });
  });

  test("voltar ao automático devolve o valor da divisão ao lançamento", async () => {
    const depois = await depoisDe("voltar ao valor automático de um mês pago, com o lançamento");
    expect(depois.despesas.find((d) => d.id === "dI6")!.valor).toBe(3501);
    expect(parcelaDe(depois, "pI").overridePorMes).toEqual({ "2026-07": 3401 });
  });

  test("editar com meses pagos não toca nos lançamentos nem nas marcas (como na web)", async () => {
    const depois = await depoisDe("editar o nº de parcelas, com meses pagos");
    expect(parcelaDe(depois, "pB").numParcelas).toBe(2);
    expect(parcelaDe(depois, "pB").pagoPorMes).toEqual(parcelaDe(conta0, "pB").pagoPorMes);
    expect(depois.despesas).toEqual(conta0.despesas);
  });
});

// As faturas: a mudança do valor automático de um cartão, mês a mês, antes e depois da operação.
const MESES_FATURA = [
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
  "2026-12",
  "2027-01",
  "2027-02",
  "2027-03",
];
const faturasDe = (conta: ContaDeParcelas, cartao: string) => {
  const dados = {
    despesasFixas: [],
    despesasFixasVeiculo: [],
    despesasCorrentes: conta.despesas,
    parcelas: conta.parcelas,
    transferencias: [],
  };
  return Object.fromEntries(
    MESES_FATURA.map((m) => [m, calcularFatura(cartao, m, dados, cfgEscrita).devidoAutomatico]),
  );
};

describe("as faturas dos meses seguintes (funções partilhadas com a web)", () => {
  test.each(MUDANCAS_DE_FATURA.map((m) => [m.nome, m] as const))("%s", async (_nome, m) => {
    const depois = await depoisDe(m.caso);
    const antes = faturasDe(conta0, m.cartao);
    const apos = faturasDe(depois, m.cartao);
    const delta = Object.fromEntries(
      MESES_FATURA.map((mes) => [mes, apos[mes] - antes[mes]]).filter(([, v]) => v !== 0),
    );
    expect(delta).toEqual(m.muda);
  });
});
