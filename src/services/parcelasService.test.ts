// Operações de parcela, com o firebase/database trocado por um duplo em
// memória — mesmo padrão de syncService.test.ts.
//
// O que estes testes protegem é o atómico: pagar um mês tem de criar o
// lançamento E marcar o pago na MESMA escrita. Se as duas metades se
// separassem, uma parcela ficava paga sem despesa (ou o contrário) — o tipo de
// divergência que só se descobre meses depois, ao fechar as contas.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { DespesaCorrente, Parcela } from "../types";

let dados: Record<string, unknown> = {};
/** Cada chamada a update(), para provar que as duas metades vão juntas. */
let updates: { caminho: string; mudancas: Record<string, unknown> }[] = [];
let contador = 0;

vi.mock("./firebase", () => ({ db: {} }));

const snapshot = vi.fn();
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => snapshot() }));

vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: (r: { caminho: string }) => {
    const key = `k${++contador}`;
    return { caminho: `${r.caminho}/${key}`, key };
  },
  set: async (r: { caminho: string }, valor: unknown) => {
    dados[r.caminho] = valor;
  },
  remove: async (r: { caminho: string }) => {
    delete dados[r.caminho];
  },
  update: async (r: { caminho: string }, mudancas: Record<string, unknown>) => {
    updates.push({ caminho: r.caminho, mudancas });
    for (const [k, v] of Object.entries(mudancas)) {
      if (v === null) delete dados[`${r.caminho}/${k}`];
      else dados[`${r.caminho}/${k}`] = v;
    }
  },
  onValue: () => () => {},
  get: async () => ({ val: () => null }),
}));

const s = await import("./parcelasService");
const { calcularFatura, montarDadosFatura } = await import("../utils/cartoes-e-parcelas/fatura");
const { mesDe, somarMeses } = await import("../utils/lancamentos/calculos");

const UID = "u1";
const RAIZ = `users/${UID}/fin_v5`;

/** 300,00 € em 3× = 100,00 € por mês, a começar em agosto. */
const parcela: Parcela = {
  id: "p1",
  descricao: "Portátil",
  total: 30000,
  numParcelas: 3,
  primeiroMes: "2026-08",
  categoria: "Tecnologia",
  cartao: "Cartão Gold",
  pagoPorMes: {},
};

/** O lançamento criado no último update(), seja qual for a chave gerada. */
function lancamentoCriado(): DespesaCorrente {
  const ultimo = updates[updates.length - 1].mudancas;
  const chave = Object.keys(ultimo).find((k) => k.startsWith("despesasCorrentes/"))!;
  return ultimo[chave] as DespesaCorrente;
}

beforeEach(() => {
  dados = {};
  updates = [];
  contador = 0;
  snapshot.mockClear();
});

describe("pagarMesParcela", () => {
  test("lançamento e marca de pago vão na mesma escrita, a partir da raiz da conta", async () => {
    await s.pagarMesParcela(UID, parcela, "2026-08");
    expect(updates).toHaveLength(1);
    expect(updates[0].caminho).toBe(RAIZ);
    const chaves = Object.keys(updates[0].mudancas).map((k) => k.split("/")[0]);
    expect(chaves.sort()).toEqual(["despesasCorrentes", "parcelas"]);
    expect(dados[`${RAIZ}/parcelas/p1/pagoPorMes/2026-08`]).toBe(true);
  });

  test("o lançamento fica vinculado à parcela e ao mês", async () => {
    await s.pagarMesParcela(UID, parcela, "2026-09");
    const l = lancamentoCriado();
    expect(l.origem).toBe("parc");
    expect(l.parcelaId).toBe("p1");
    expect(l.parcelaMes).toBe("2026-09");
    expect(l.valor).toBe(10000);
    expect(l.nota).toBe("2ª de 3");
  });

  test("parcela normal: o lançamento sai no cartão", async () => {
    await s.pagarMesParcela(UID, parcela, "2026-08");
    expect(lancamentoCriado().contaCartao).toBe("Cartão Gold");
  });

  test("débito direto: sai SEM cartão, senão a fatura contava duas vezes", async () => {
    await s.pagarMesParcela(UID, { ...parcela, autoDebit: true }, "2026-08");
    expect(lancamentoCriado()).not.toHaveProperty("contaCartao");
  });

  test("paga de uma conta de débito: grava-a no lançamento, no mesmo update", async () => {
    await s.quitarParcela(UID, parcela, undefined, undefined, "Revolut");
    expect(updates).toHaveLength(1);
    expect(lancamentoCriado().contaCartao).toBe("Revolut");
  });

  test("passa pelo histórico", async () => {
    await s.pagarMesParcela(UID, parcela, "2026-08");
    expect(snapshot).toHaveBeenCalledTimes(1);
  });
});

describe("estornarMesParcela", () => {
  const despesas: DespesaCorrente[] = [
    {
      id: "d1",
      descricao: "Portátil",
      valor: 10000,
      data: "2026-08-10",
      categoria: "Tecnologia",
      origem: "parc",
      parcelaId: "p1",
      parcelaMes: "2026-08",
    },
    {
      id: "d2",
      descricao: "Portátil",
      valor: 10000,
      data: "2026-09-10",
      categoria: "Tecnologia",
      origem: "parc",
      parcelaId: "p1",
      parcelaMes: "2026-09",
    },
    {
      id: "d3",
      descricao: "Café",
      valor: 250,
      data: "2026-08-11",
      categoria: "Alimentação",
    },
  ];

  test("desfaz o pago e remove só o lançamento daquele mês", async () => {
    await s.estornarMesParcela(UID, parcela, "2026-08", despesas);
    expect(updates[0].mudancas).toEqual({
      "parcelas/p1/pagoPorMes/2026-08": null,
      "despesasCorrentes/d1": null,
    });
  });

  test("mês sem lançamento: só desfaz o pago", async () => {
    await s.estornarMesParcela(UID, parcela, "2026-10", despesas);
    expect(updates[0].mudancas).toEqual({ "parcelas/p1/pagoPorMes/2026-10": null });
  });

  test("passa pelo histórico", async () => {
    await s.estornarMesParcela(UID, parcela, "2026-08", despesas);
    expect(snapshot).toHaveBeenCalledTimes(1);
  });
});

describe("quitarParcela", () => {
  test("marca todos os meses em aberto e cria UM lançamento só", async () => {
    await s.quitarParcela(UID, { ...parcela, pagoPorMes: { "2026-08": true } });
    const m = updates[0].mudancas;
    expect(m["parcelas/p1/pagoPorMes/2026-09"]).toBe(true);
    expect(m["parcelas/p1/pagoPorMes/2026-10"]).toBe(true);
    const lancamentos = Object.keys(m).filter((k) => k.startsWith("despesasCorrentes/"));
    expect(lancamentos).toHaveLength(1);
  });

  test("a quitação soma o que falta e é marcada como tal", async () => {
    await s.quitarParcela(UID, { ...parcela, pagoPorMes: { "2026-08": true } });
    const l = lancamentoCriado();
    expect(l.valor).toBe(20000);
    expect(l.parcelaMes).toBe("quit");
    expect(l.descricao).toBe("Portátil (liquidação)");
  });

  test("pagamento direto — sem cartão", async () => {
    await s.quitarParcela(UID, parcela);
    expect(lancamentoCriado()).not.toHaveProperty("contaCartao");
  });

  test("nada em aberto: não escreve nem mexe no histórico", async () => {
    await s.quitarParcela(UID, {
      ...parcela,
      pagoPorMes: { "2026-08": true, "2026-09": true, "2026-10": true },
    });
    expect(updates).toHaveLength(0);
    expect(snapshot).not.toHaveBeenCalled();
  });

  test("passa pelo histórico quando há o que quitar", async () => {
    await s.quitarParcela(UID, parcela);
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  // O mês de referência decide o que já está resolvido. Sem ele, uma parcela em
  // DÉBITO AUTOMÁTICO cobrava segunda vez tudo o que já tinha saído pela
  // fatura: ela nunca é marcada à mão (o botão "Pagar mês" nem lhe aparece),
  // portanto "sem marcação" era lido como "em aberto" desde o primeiro mês.
  describe("parcela em débito direto", () => {
    /** 1.200,00 € em 12× de 100,00 €, a começar em fevereiro. */
    const auto: Parcela = {
      ...parcela,
      total: 120000,
      numParcelas: 12,
      primeiroMes: "2026-02",
      autoDebit: true,
    };

    test("cobra só os meses que ainda não saíram do cartão", async () => {
      // Em agosto: fevereiro a agosto já saíram; faltam setembro a janeiro.
      await s.quitarParcela(UID, auto, "2026-08");
      expect(lancamentoCriado().valor).toBe(50000);
    });

    test("não marca como paga a fatura que o cartão já cobrou", async () => {
      await s.quitarParcela(UID, auto, "2026-08");
      const m = updates[0].mudancas;
      expect(m["parcelas/p1/pagoPorMes/2026-02"]).toBeUndefined();
      expect(m["parcelas/p1/pagoPorMes/2026-08"]).toBeUndefined();
      expect(m["parcelas/p1/pagoPorMes/2026-09"]).toBe(true);
      expect(m["parcelas/p1/pagoPorMes/2027-01"]).toBe(true);
    });

    test("a nota conta as parcelas que a quitação cobre, não o plano inteiro", async () => {
      await s.quitarParcela(UID, auto, "2026-08");
      expect(lancamentoCriado().nota).toBe("Liquidação antecipada — 5 parcela(s)");
    });

    test("depois do último mês não há nada a quitar", async () => {
      await s.quitarParcela(UID, auto, "2027-01");
      expect(updates).toHaveLength(0);
    });

    // Sem débito automático o mês de referência é indiferente — é o caso da
    // esmagadora maioria das parcelas, e nelas nada muda.
    test("parcela normal cobra o mesmo com ou sem mês de referência", async () => {
      await s.quitarParcela(UID, parcela, "2026-08");
      const comRef = lancamentoCriado().valor;
      updates = [];
      await s.quitarParcela(UID, parcela);
      expect(lancamentoCriado().valor).toBe(comRef);
    });

    // O bug: `quitarParcela` chamava `mesesNaoPagos`/`valorQuitacao` sem
    // `hoje`, então o mês de referência contava sempre como já resolvido,
    // mesmo antes do dia de vencimento — a mesma precisão de dia que já tinha
    // sido corrigida em utils/parcelas.ts (commit 2d6ba40) para o resto da
    // tela, mas que não chegava a este ponto de escrita: `LinhaParcela` já
    // mostrava "abertos"/"totalQuit" COM `hoje` (mês corrente ainda em
    // aberto), e ao confirmar a quitação gravava um valor menor do que o
    // exibido, sem marcar o mês corrente como pago — que voltava a ser
    // cobrado quando a fatura daquele ciclo fosse paga.
    const comVencimento: Parcela = { ...auto, diaVencimento: 20 };

    test("com `hoje` antes do vencimento, o mês corrente entra na quitação", async () => {
      await s.quitarParcela(UID, comVencimento, "2026-08", "2026-08-08");
      expect(lancamentoCriado().valor).toBe(60000); // agosto a janeiro: 6 meses
      expect(updates[0].mudancas["parcelas/p1/pagoPorMes/2026-08"]).toBe(true);
    });

    test("com `hoje` depois do vencimento, o mês corrente já saiu do cartão", async () => {
      await s.quitarParcela(UID, comVencimento, "2026-08", "2026-08-20");
      expect(lancamentoCriado().valor).toBe(50000); // setembro a janeiro: 5 meses
      expect(updates[0].mudancas["parcelas/p1/pagoPorMes/2026-08"]).toBeUndefined();
    });
  });
});

describe("estornarQuitacao (desfazer Pagar tudo)", () => {
  /** Agosto pago antes à mão (lançamento d8); setembro e outubro pagos pela liquidação q1. */
  const quitada: Parcela = {
    ...parcela,
    pagoPorMes: { "2026-08": true, "2026-09": true, "2026-10": true },
  };
  const d8: DespesaCorrente = {
    id: "d8",
    descricao: "Portátil",
    valor: 10000,
    data: "2026-08-10",
    categoria: "Tecnologia",
    origem: "parc",
    parcelaId: "p1",
    parcelaMes: "2026-08",
  };
  const q1: DespesaCorrente = {
    id: "q1",
    descricao: "Portátil (liquidação)",
    valor: 20000,
    data: "2026-08-20",
    categoria: "Tecnologia",
    origem: "parc",
    parcelaId: "p1",
    parcelaMes: "quit",
    mesesQuitados: ["2026-09", "2026-10"],
  };

  test("quitar grava os meses que marcou na própria despesa, no mesmo update", async () => {
    await s.quitarParcela(UID, { ...parcela, pagoPorMes: { "2026-08": true } });
    expect(updates).toHaveLength(1);
    expect(lancamentoCriado().mesesQuitados).toEqual(["2026-09", "2026-10"]);
  });

  test("apaga a liquidação e desmarca só os meses dela; agosto, pago antes, fica", async () => {
    await s.estornarQuitacao(UID, quitada, [d8, q1]);
    expect(updates).toHaveLength(1);
    expect(updates[0].mudancas).toEqual({
      "despesasCorrentes/q1": null,
      "parcelas/p1/pagoPorMes/2026-09": null,
      "parcelas/p1/pagoPorMes/2026-10": null,
    });
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  test("liquidação antiga, sem mesesQuitados: não escreve nada", async () => {
    await s.estornarQuitacao(UID, quitada, [d8, { ...q1, mesesQuitados: undefined }]);
    expect(updates).toHaveLength(0);
    expect(snapshot).not.toHaveBeenCalled();
  });

  test("depois de ajustar o valor de um mês quitado, desfazer continua coerente", async () => {
    // O ajuste não toca na liquidação (não é espelho do mês): ela continua com 200,00.
    await s.definirValorDoMes(UID, quitada, "2026-09", 12000, [d8, q1]);
    expect(updates[0].mudancas).toEqual({ "parcelas/p1/overridePorMes/2026-09": 12000 });
    await s.estornarQuitacao(UID, { ...quitada, overridePorMes: { "2026-09": 12000 } }, [d8, q1]);
    expect(updates[1].mudancas).toEqual({
      "despesasCorrentes/q1": null,
      "parcelas/p1/pagoPorMes/2026-09": null,
      "parcelas/p1/pagoPorMes/2026-10": null,
    });
  });

  test("depois de estornar agosto (pago antes), desfazer só mexe nos meses da liquidação", async () => {
    await s.estornarMesParcela(UID, quitada, "2026-08", [d8, q1]);
    expect(updates[0].mudancas).toEqual({
      "parcelas/p1/pagoPorMes/2026-08": null,
      "despesasCorrentes/d8": null,
    });
    const semAgosto: Parcela = {
      ...parcela,
      pagoPorMes: { "2026-09": true, "2026-10": true },
    };
    await s.estornarQuitacao(UID, semAgosto, [q1]);
    expect(updates[1].mudancas).toEqual({
      "despesasCorrentes/q1": null,
      "parcelas/p1/pagoPorMes/2026-09": null,
      "parcelas/p1/pagoPorMes/2026-10": null,
    });
  });
});

describe("excluirParcela", () => {
  const espelhoPago: DespesaCorrente = {
    id: "d1",
    descricao: "Portátil",
    valor: 10000,
    data: "2026-08-05",
    categoria: "Tecnologia",
    origem: "parc",
    parcelaId: "p1",
    parcelaMes: "2026-08",
  };
  // De outra parcela — não pode ser tocado.
  const espelhoDeOutraParcela: DespesaCorrente = { ...espelhoPago, id: "d2", parcelaId: "p9" };

  test("apaga a parcela e solta o vínculo dos lançamentos já pagos, que ficam como despesas normais", async () => {
    dados[`${RAIZ}/despesasCorrentes/d1`] = espelhoPago;
    dados[`${RAIZ}/despesasCorrentes/d2`] = espelhoDeOutraParcela;
    await s.excluirParcela(UID, parcela, [espelhoPago, espelhoDeOutraParcela]);
    expect(updates[0].mudancas).toEqual({
      "parcelas/p1": null,
      "despesasCorrentes/d1/origem": null,
      "despesasCorrentes/d1/parcelaId": null,
      "despesasCorrentes/d1/parcelaMes": null,
    });
    // Sem isto, `transacoesDoMes` e `despesaRealizadaMes` (que excluem
    // origem "parc" esperando que a parcela ainda exista para mostrá-lo)
    // fariam esse dinheiro real desaparecer do extrato e dos totais de meses
    // já fechados — o lançamento continuava gravado, mas nunca mais contava
    // nem aparecia em lugar nenhum.
    //
    // Espelho de outra parcela não é tocado.
    expect(updates[0].mudancas["despesasCorrentes/d2/origem"]).toBeUndefined();
  });

  test("sem lançamentos vinculados, só apaga a parcela", async () => {
    await s.excluirParcela(UID, parcela, []);
    expect(updates[0].mudancas).toEqual({ "parcelas/p1": null });
  });

  test("passa pelo histórico", async () => {
    await s.excluirParcela(UID, parcela, []);
    expect(snapshot).toHaveBeenCalledTimes(1);
  });
});

// Compras Klarna com parcelas desiguais (160,75 em 3× → 53,33 + 53,71 +
// 53,71): o ajuste de UM mês tem de cair no sítio exato que `valorDaParcela`
// lê, senão a despesa criada ao pagar continua com a divisão automática.
describe("definirValorDoMes / limparValorDoMes", () => {
  test("definir grava o valor em centavos no overridePorMes daquele mês", async () => {
    await s.definirValorDoMes(UID, parcela, "2026-09", 5371, []);
    expect(updates).toHaveLength(1);
    expect(updates[0].caminho).toBe(RAIZ);
    expect(updates[0].mudancas).toEqual({ "parcelas/p1/overridePorMes/2026-09": 5371 });
    expect(dados[`${RAIZ}/parcelas/p1/overridePorMes/2026-09`]).toBe(5371);
  });

  test("limpar remove a entrada (null), voltando à divisão automática", async () => {
    dados[`${RAIZ}/parcelas/p1/overridePorMes/2026-09`] = 5371;
    await s.limparValorDoMes(UID, parcela, "2026-09", []);
    expect(updates[0].mudancas).toEqual({ "parcelas/p1/overridePorMes/2026-09": null });
    expect(dados[`${RAIZ}/parcelas/p1/overridePorMes/2026-09`]).toBeUndefined();
  });

  test("o valor ajustado é o que a despesa leva ao pagar o mês", async () => {
    await s.pagarMesParcela(UID, { ...parcela, overridePorMes: { "2026-08": 5333 } }, "2026-08");
    expect(lancamentoCriado().valor).toBe(5333);
  });

  // Mês já pago: a despesa espelho (a que `pagarMesParcela` criou) tem de
  // mudar NA MESMA escrita, senão parcela e lançamento divergem.
  describe("mês já pago, com despesa espelho", () => {
    const espelho = (id: string, extra: Partial<DespesaCorrente> = {}): DespesaCorrente => ({
      id,
      descricao: "Portátil",
      valor: 10000,
      data: "2026-08-10",
      categoria: "Tecnologia",
      origem: "parc",
      parcelaId: "p1",
      parcelaMes: "2026-08",
      ...extra,
    });
    const despesas: DespesaCorrente[] = [
      espelho("d1"),
      // Outro mês da mesma parcela.
      espelho("d2", { parcelaMes: "2026-09", data: "2026-09-10" }),
      // Mesmo mês, outra parcela.
      espelho("d3", { parcelaId: "p9" }),
      // Despesa avulsa, sem origem de parcela.
      { id: "d4", descricao: "Café", valor: 250, data: "2026-08-03", categoria: "Comida" },
      // Lançamento de fatura com os mesmos campos: não é espelho "parc".
      espelho("d5", { origem: "fat" }),
    ];
    const pago = { ...parcela, pagoPorMes: { "2026-08": true } } as Parcela;

    test("definir atualiza o valor da despesa junto com o ajuste, num só update", async () => {
      await s.definirValorDoMes(UID, pago, "2026-08", 5333, despesas);
      expect(updates).toHaveLength(1);
      expect(updates[0].mudancas).toEqual({
        "parcelas/p1/overridePorMes/2026-08": 5333,
        "despesasCorrentes/d1/valor": 5333,
      });
    });

    test("limpar volta o valor da despesa ao automático daquele mês", async () => {
      // 300,00 em 3× → 100,00 cada; com override de 53,33 gravado antes.
      await s.limparValorDoMes(UID, { ...pago, overridePorMes: { "2026-08": 5333 } }, "2026-08", [
        espelho("d1", { valor: 5333 }),
        ...despesas.slice(1),
      ]);
      expect(updates[0].mudancas).toEqual({
        "parcelas/p1/overridePorMes/2026-08": null,
        "despesasCorrentes/d1/valor": 10000,
      });
    });

    test("limpar usa o automático DO mês certo (resto da divisão vai às primeiras)", async () => {
      // 100,01 em 3× → 33,34 + 33,34 + 33,33: setembro (2º mês) volta a 33,34.
      const desigual = { ...pago, total: 10001 };
      await s.limparValorDoMes(UID, desigual, "2026-09", despesas);
      expect(updates[0].mudancas["despesasCorrentes/d2/valor"]).toBe(3334);
    });

    test("sem despesa espelho (ex.: débito direto): só grava o ajuste", async () => {
      const auto = { ...parcela, autoDebit: true } as Parcela;
      await s.definirValorDoMes(UID, auto, "2026-10", 5371, despesas);
      expect(updates[0].mudancas).toEqual({ "parcelas/p1/overridePorMes/2026-10": 5371 });
      await s.limparValorDoMes(UID, auto, "2026-10", despesas);
      expect(updates[1].mudancas).toEqual({ "parcelas/p1/overridePorMes/2026-10": null });
    });

    test("mês fora do plano: limpar não inventa valor para despesa nenhuma", async () => {
      await s.limparValorDoMes(UID, pago, "2027-01", [espelho("d6", { parcelaMes: "2027-01" })]);
      expect(updates[0].mudancas).toEqual({ "parcelas/p1/overridePorMes/2027-01": null });
    });
  });

  test("as duas passam pelo histórico", async () => {
    await s.definirValorDoMes(UID, parcela, "2026-09", 5371, []);
    await s.limparValorDoMes(UID, parcela, "2026-09", []);
    expect(snapshot).toHaveBeenCalledTimes(2);
  });
});

// Pagar uma prestação com outro cartão (SeQura, Klarna): o cartão escolhido vai para o espelho.
describe("pagarMesParcela com contaCartao", () => {
  test("com o cartão escolhido, o lançamento sai nele, no mesmo update", async () => {
    await s.pagarMesParcela(UID, parcela, "2026-08", "AB Gold (C)");
    expect(updates).toHaveLength(1);
    expect(lancamentoCriado().contaCartao).toBe("AB Gold (C)");
    expect(dados[`${RAIZ}/parcelas/p1/pagoPorMes/2026-08`]).toBe(true);
  });

  test("também em débito direto, quando se escolhe o cartão", async () => {
    await s.pagarMesParcela(UID, { ...parcela, autoDebit: true }, "2026-08", "AB Gold (C)");
    expect(lancamentoCriado().contaCartao).toBe("AB Gold (C)");
  });

  test("sem ele, igual a antes", async () => {
    await s.pagarMesParcela(UID, parcela, "2026-08", undefined);
    expect(lancamentoCriado().contaCartao).toBe("Cartão Gold");
    await s.pagarMesParcela(UID, { ...parcela, autoDebit: true }, "2026-08", undefined);
    expect(lancamentoCriado()).not.toHaveProperty("contaCartao");
  });
});

// Apagar a original de uma prestação dividida: o espelho do mês dividido fica ligado, senão virava
// despesa solta e contava outra vez o dinheiro que as fatias já contam.
describe("excluirParcela com as parcelas da conta", () => {
  const espelho = (id: string, mes: string): DespesaCorrente => ({
    id,
    descricao: "Portátil",
    valor: 10000,
    data: `${mes}-05`,
    categoria: "Tecnologia",
    origem: "parc",
    parcelaId: "p1",
    parcelaMes: mes,
  });
  const fatia: Parcela = {
    id: "p1-set",
    descricao: "portátil parcela setembro",
    total: 10500,
    numParcelas: 3,
    primeiroMes: "2026-10",
    cartao: "AB Gold (C)",
    autoDebit: true,
    pagoPorMes: {},
    divisaoDeParcela: "p1",
    divisaoDeMes: "2026-09",
  };
  const espelhos = [espelho("d8", "2026-08"), espelho("d9", "2026-09")];

  test("deixa ligado o espelho do mês dividido e solta os outros", async () => {
    await s.excluirParcela(UID, parcela, espelhos, [parcela, fatia]);
    expect(updates[0].mudancas).toEqual({
      "parcelas/p1": null,
      "despesasCorrentes/d8/origem": null,
      "despesasCorrentes/d8/parcelaId": null,
      "despesasCorrentes/d8/parcelaMes": null,
    });
  });

  test("sem as parcelas, solta todos como antes", async () => {
    await s.excluirParcela(UID, parcela, espelhos);
    expect(Object.keys(updates[0].mudancas)).toHaveLength(7);
    expect(updates[0].mudancas["despesasCorrentes/d9/origem"]).toBeNull();
  });
});

// Débito direto no cartão A, mas este mês pago com o cartão B: sai da fatura de A e entra na de B.
describe("pagarMesParcela com outro cartão: a fatura de cada cartão", () => {
  test("o mês sai da fatura do cartão da compra e entra na do cartão escolhido", async () => {
    const debitoDireto: Parcela = { ...parcela, autoDebit: true };
    await s.pagarMesParcela(UID, debitoDireto, "2026-08", "Revolut (C)");
    const espelho: DespesaCorrente = { ...lancamentoCriado(), id: "esp" };
    const paga: Parcela = { ...debitoDireto, pagoPorMes: { "2026-08": true } };
    const fatura = (
      cartao: string,
      mes: string,
      parcelas: Parcela[],
      despesas: DespesaCorrente[],
    ) =>
      calcularFatura(
        cartao,
        mes,
        montarDadosFatura({
          despesas,
          despesasFixas: [],
          transferencias: [],
          parcelas,
          veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
          receitas: [],
        }),
        {},
      ).devido;
    // Antes de pagar, agosto (fatura de setembro) era do cartão da compra.
    expect(fatura("Cartão Gold", "2026-09", [debitoDireto], [])).toBe(10000);
    expect(fatura("Cartão Gold", "2026-09", [paga], [espelho])).toBe(0);
    // No cartão escolhido, entra no ciclo da data do pagamento.
    const mesFaturaB = somarMeses(mesDe(espelho.data), 1);
    expect(fatura("Revolut (C)", mesFaturaB, [paga], [espelho])).toBe(10000);
  });
});
