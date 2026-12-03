// A escrita das faturas (P5d) pelos serviços verdadeiros, com só o ponto de escrita simulado: a
// terceira perna da prova de paridade (as outras duas são a página da web e o ecrã da app nativa,
// que leem os MESMOS casos de `testes/casosFaturas.ts`). Cada caso dá o pacote esperado, escrito à
// mão, em cêntimos. Depois, o ESTADO FINAL: aplica-se o pacote à conta e conferem-se o que falta
// pagar, as marcas das parcelas e o saldo, com as MESMAS funções da web.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { aplicarPacoteFaturas } from "../testes/aplicarPacoteFaturas";
import {
  CASOS_FATURAS,
  contaDoCaso,
  HOJE_FATURAS,
  type CasoFatura,
  type ContaFaturas,
} from "../testes/casosFaturas";
import { canonico } from "../testes/casosParcelasEscrita";
import { resumosDasContas, saldoInicialParaAlvo } from "../utils/cartoes-e-parcelas/contas";
import {
  calcularFatura,
  montarDadosFatura,
  pagamentosDaFatura,
} from "../utils/cartoes-e-parcelas/fatura";
import { debitoDaMesmaInstituicao } from "../utils/cartoes-e-parcelas/instituicoes";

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

const { pagarFatura, removerPagamentoFatura, reabrirFatura } = await import("./faturaService");
const { definirFaturaManual, definirSaldoInicial } = await import("./cfgService");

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

const resumosDe = (c: ContaFaturas, mes: string) =>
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
    mes,
    HOJE_FATURAS,
  );

/** Executa um caso pelos serviços, como o ecrã o faria. */
async function executar(c: CasoFatura, conta: ContaFaturas) {
  const op = c.operacao;
  const fatura = calcularFatura(c.conta, c.mes, dadosDe(conta), conta.cfg);
  const pagamentos = pagamentosDaFatura(conta.cfg.faturasPagas?.[c.conta]?.[c.mes]);
  switch (op.tipo) {
    case "pagar": {
      const contasDebito = conta.cfg.contasCartoes.filter(
        (x) => conta.cfg.tipoCartao[x] !== "credit",
      );
      await pagarFatura(UID, {
        cartao: c.conta,
        mes: c.mes,
        valor: op.digitos !== undefined ? Number(op.digitos) : fatura.restante,
        de: op.de ?? debitoDaMesmaInstituicao(conta.cfg, c.conta) ?? contasDebito[0],
        data: op.data === "ontem" ? "2026-07-14" : HOJE_FATURAS,
        pagamentosAtuais: pagamentos,
        devido: fatura.devido,
        parcelas: conta.parcelas,
        despesas: conta.despesas,
        diaFechamento: conta.cfg.diaFechamentoFatura?.[c.conta],
        diaVencimento: conta.cfg.diaVencimentoFatura?.[c.conta],
      });
      return;
    }
    case "apagarPagamento": {
      const p = pagamentos.find((x) => x.id === op.id)!;
      await removerPagamentoFatura(
        UID,
        c.conta,
        c.mes,
        p,
        pagamentos,
        fatura.devido,
        conta.parcelas,
        conta.despesas,
        conta.cfg.diaFechamentoFatura?.[c.conta],
        conta.cfg.diaVencimentoFatura?.[c.conta],
      );
      return;
    }
    case "reabrir":
      await reabrirFatura(
        UID,
        c.conta,
        c.mes,
        pagamentos,
        conta.parcelas,
        conta.despesas,
        conta.cfg.diaFechamentoFatura?.[c.conta],
        conta.cfg.diaVencimentoFatura?.[c.conta],
      );
      return;
    case "valorManual":
      await definirFaturaManual(UID, c.conta, c.mes, op.digitos === "" ? null : Number(op.digitos));
      return;
    case "saldo": {
      const resumo = resumosDe(conta, c.mes).find((r) => r.conta === c.conta)!;
      await definirSaldoInicial(
        UID,
        c.conta,
        saldoInicialParaAlvo(resumo, conta.cfg.saldosIniciais?.[c.conta] ?? 0, Number(op.digitos)),
      );
      return;
    }
  }
}

// A validação do valor e da origem é do ecrã (a web, no formulário; a nativa, em `registarFaturas`),
// e a conferência da lista só existe na nativa: os serviços correm o resto.
const casos = CASOS_FATURAS.filter((c) => !c.soNativa && !("recusado" in c.esperado));

describe("os serviços dão o pacote esperado, à mão, em cada caso", () => {
  test.each(casos.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await executar(c, contaDoCaso(c.ajuste));
    const esperado = (c.esperado as { pacote: Record<string, unknown> }).pacote;
    // UM pacote por operação (tudo junto, nada a meio) e UM ponto de desfazer.
    expect(pacotes.map(canonico)).toEqual([canonico(esperado)]);
    expect(snapshot).toHaveBeenCalledTimes(1);
  });
});

describe("o estado final depois de cada operação", () => {
  test.each(casos.filter((c) => c.depois).map((c) => [c.nome, c] as const))(
    "%s",
    async (_nome, c) => {
      const antes = contaDoCaso(c.ajuste);
      await executar(c, antes);
      const depois = pacotes.reduce(aplicarPacoteFaturas, antes);
      const esperado = c.depois!;
      if (esperado.fatura) {
        const f = calcularFatura(c.conta, c.mes, dadosDe(depois), depois.cfg);
        expect({ devido: f.devido, pago: f.pago, falta: f.restante }).toEqual(esperado.fatura);
      }
      for (const m of esperado.marcas ?? []) {
        const p = depois.parcelas.find((x) => x.id === m.parcela)!;
        expect(p.pagoPorMes[m.mes] ?? null).toBe(m.valor);
      }
      if (esperado.saldo !== undefined) {
        const r = resumosDe(depois, c.mes).find((x) => x.conta === c.conta)!;
        expect(r.saldoAtual).toBe(esperado.saldo);
      }
    },
  );

  test("o resultado 0 do saldo apaga a chave: a conta fica sem saldo inicial guardado", async () => {
    const c = CASOS_FATURAS.find((x) => x.nome === "saldo: o resultado 0 apaga a chave")!;
    const antes = contaDoCaso(c.ajuste);
    await executar(c, antes);
    const depois = pacotes.reduce(aplicarPacoteFaturas, antes);
    expect(depois.cfg.saldosIniciais?.["Conta D"]).toBeUndefined();
  });

  test("pagar tudo não deixa dinheiro invisível: a prestação marcada «fatura» continua na fatura e tem o seu lançamento", async () => {
    const c = CASOS_FATURAS.find((x) => x.nome.startsWith("pagar o total, com uma parcela"))!;
    const antes = contaDoCaso(c.ajuste);
    await executar(c, antes);
    const depois = pacotes.reduce(aplicarPacoteFaturas, antes);
    const novos = depois.despesas.filter((d) => !antes.despesas.some((x) => x.id === d.id));
    // O pagamento (fora dos totais de despesa) e a prestação de junho (10000).
    expect(novos.map((d) => [d.origem, d.valor]).sort()).toEqual([
      ["fat", 52500],
      ["parc", 10000],
    ]);
  });
});
