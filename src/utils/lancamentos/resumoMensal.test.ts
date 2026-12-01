import { describe, expect, test } from "vitest";
import type { DadosVeiculo, DespesaCorrente, DespesaFixa, Parcela, Receita } from "../../types";
import {
  despesaRealizadaMes,
  despesaRegistradaMes,
  janelaResumoAnual,
  primeiroMesComDespesa,
  resultadoDoMes,
  resumoMesCompleto,
} from "./resumoMensal";
import { VEICULO_VAZIO } from "../../constants/veiculoPadrao";
import {
  HOJE_DIVISAO,
  MES_REAL_DIVISAO,
  impressEspelhoSetembro,
  parcelasDivididas,
  parcelasSemDivisao,
} from "../../testes/divisaoImpress";

function veiculo(extra: Partial<DadosVeiculo> = {}): DadosVeiculo {
  return { cargas: [], despesas: [], despesasFixas: [], quilometragem: [], ...extra };
}

describe("despesaRealizadaMes — o total do app tem que incluir fixas gerais e veículo", () => {
  test("soma despesas correntes + veículo do mês", () => {
    const despesas: DespesaCorrente[] = [
      { id: "d1", descricao: "Mercado", valor: 5000, data: "2026-07-05", categoria: "Alimentação" },
    ];
    const v = veiculo({
      cargas: [{ id: "c1", data: "2026-07-10", kwh: 40, precoKwh: 25, custo: 1000, local: "Casa" }],
    });
    expect(despesaRealizadaMes(despesas, [], [], v, "2026-07", "2026-07")).toBe(6000);
  });

  test("pagamento de fatura (origem 'fat') não conta — a compra já contou (4.1)", () => {
    const despesas: DespesaCorrente[] = [
      {
        id: "d1",
        descricao: "Cartão de Crédito",
        valor: 9999,
        data: "2026-07-05",
        categoria: "Cartão de Crédito",
        origem: "fat",
      },
    ];
    expect(despesaRealizadaMes(despesas, [], [], veiculo(), "2026-07", "2026-07")).toBe(0);
  });

  test("mês corrente: fixa geral ainda não paga não conta na despesa", () => {
    const fixas: DespesaFixa[] = [
      { id: "f1", descricao: "Aluguel", valor: 45000, categoria: "Casa", pagoPorMes: {} },
    ];
    expect(despesaRealizadaMes([], fixas, [], veiculo(), "2026-07", "2026-07")).toBe(0);
  });

  test("mês fechado (passado): a mesma fixa geral conta o valor cheio", () => {
    const fixas: DespesaFixa[] = [
      { id: "f1", descricao: "Aluguel", valor: 45000, categoria: "Casa", pagoPorMes: {} },
    ];
    expect(despesaRealizadaMes([], fixas, [], veiculo(), "2026-07", "2026-08")).toBe(45000);
  });

  test("mês fechado: parcela não paga conta o valor cheio (bug do export de junho)", () => {
    const p: Parcela[] = [
      {
        id: "p1",
        descricao: "Telemóvel",
        total: 30000,
        numParcelas: 3,
        primeiroMes: "2026-06",
        pagoPorMes: {},
      },
    ];
    expect(despesaRealizadaMes([], [], p, veiculo(), "2026-06", "2026-08")).toBe(10000);
  });

  test("mês corrente: parcela não paga NÃO conta (mesma regra das fixas)", () => {
    const p: Parcela[] = [
      {
        id: "p1",
        descricao: "Telemóvel",
        total: 30000,
        numParcelas: 3,
        primeiroMes: "2026-06",
        pagoPorMes: {},
      },
    ];
    expect(despesaRealizadaMes([], [], p, veiculo(), "2026-07", "2026-07")).toBe(0);
  });

  test("mês corrente: parcela paga conta uma vez só, não duas com o espelho", () => {
    const p: Parcela[] = [
      {
        id: "p1",
        descricao: "Telemóvel",
        total: 30000,
        numParcelas: 3,
        primeiroMes: "2026-06",
        pagoPorMes: { "2026-07": true },
      },
    ];
    // O espelho que a tela Parcelas cria ao marcar "Pagar" está aqui junto:
    // o total tem que continuar sendo 10000, não 20000.
    const espelho: DespesaCorrente[] = [
      {
        id: "d1",
        descricao: "Telemóvel (2/3)",
        valor: 10000,
        data: "2026-07-10",
        categoria: "Parcelas",
        origem: "parc",
      },
    ];
    expect(despesaRealizadaMes(espelho, [], p, veiculo(), "2026-07", "2026-07")).toBe(10000);
  });

  test("mês fora do plano da parcela não conta nada", () => {
    const p: Parcela[] = [
      {
        id: "p1",
        descricao: "Telemóvel",
        total: 30000,
        numParcelas: 3,
        primeiroMes: "2026-06",
        pagoPorMes: {},
      },
    ];
    expect(despesaRealizadaMes([], [], p, veiculo(), "2026-10", "2026-12")).toBe(0);
  });

  // O bug relatado: uma parcela em débito automático que vence dia 27 já
  // contava como despesa realizada no dia 8. `hoje` dá precisão de dia.
  test("com `hoje`, débito direto só conta como realizada depois do dia de vencimento", () => {
    const p: Parcela[] = [
      {
        id: "p1",
        descricao: "iPhone",
        total: 30000,
        numParcelas: 3,
        primeiroMes: "2026-07",
        diaVencimento: 27,
        cartao: "AB Gold (C)",
        autoDebit: true,
        pagoPorMes: {},
      },
    ];
    expect(despesaRealizadaMes([], [], p, veiculo(), "2026-07", "2026-07", "2026-07-08")).toBe(0);
    expect(despesaRealizadaMes([], [], p, veiculo(), "2026-07", "2026-07", "2026-07-27")).toBe(
      10000,
    );
  });
});

test("resumoMesCompleto: saldo = receitas − (despesas correntes + fixas gerais + veículo)", () => {
  const receitas: Receita[] = [
    { id: "r1", descricao: "Salário", valor: 200000, data: "2026-07-01", fonte: "Trabalho" },
  ];
  const despesas: DespesaCorrente[] = [
    { id: "d1", descricao: "Mercado", valor: 15000, data: "2026-07-05", categoria: "Alimentação" },
  ];
  const fixas: DespesaFixa[] = [
    {
      id: "f1",
      descricao: "Streaming",
      valor: 999,
      categoria: "Assinaturas",
      pagoPorMes: { "2026-07": true },
    },
  ];
  const v = veiculo({
    despesas: [{ id: "vd1", data: "2026-07-06", valor: 5000, categoria: "Manutenção" }],
  });
  const r = resumoMesCompleto(receitas, despesas, fixas, [], v, "2026-07", "2026-07");
  expect(r).toEqual({ receitas: 200000, despesas: 20999, saldo: 179001 });
});

describe("janelaResumoAnual — onde a janela termina vs. o que é futuro", () => {
  const HOJE = "2026-07";

  test("sem ancoragem própria, são os n meses até hoje e nada é futuro", () => {
    const j = janelaResumoAnual(6, HOJE, HOJE);
    expect(j.map((c) => c.ym)).toEqual([
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
    ]);
    expect(j.some((c) => c.futuro)).toBe(false);
  });

  test("ancorada num mês passado, desloca a janela inteira e continua sem futuro", () => {
    const j = janelaResumoAnual(6, "2026-04", HOJE);
    expect(j.map((c) => c.ym)).toEqual([
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
    ]);
    // olhar para trás não inventa futuro: todos estes meses já aconteceram
    expect(j.some((c) => c.futuro)).toBe(false);
  });

  test("ancorada num mês adiante, marca como futuro só o que passa de hoje", () => {
    const j = janelaResumoAnual(6, "2026-09", HOJE);
    expect(j.map((c) => c.ym)).toEqual([
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
    ]);
    expect(j.filter((c) => c.futuro).map((c) => c.ym)).toEqual(["2026-08", "2026-09"]);
    // o próprio mês de hoje nunca é futuro
    expect(j.find((c) => c.ym === HOJE)?.futuro).toBe(false);
  });

  test("o que é futuro não depende de onde a janela termina", () => {
    for (const ate of ["2026-04", "2026-07", "2026-09"]) {
      for (const c of janelaResumoAnual(12, ate, HOJE)) {
        expect(c.futuro).toBe(c.ym > HOJE);
      }
    }
  });

  test("a janela vira o ano sem repetir mês", () => {
    const j = janelaResumoAnual(12, "2026-02", HOJE);
    expect(j[0].ym).toBe("2025-03");
    expect(j.at(-1)?.ym).toBe("2026-02");
    expect(new Set(j.map((c) => c.ym)).size).toBe(12);
  });
});

describe("primeiroMesComDespesa — desde quando há história do lado do gasto", () => {
  test("o mais antigo entre as quatro fontes, cada uma pela data que a faz começar", () => {
    const correntes: DespesaCorrente[] = [
      { id: "d1", descricao: "Mercado", valor: 5000, data: "2026-07-05", categoria: "Alimentação" },
    ];
    const fixas: DespesaFixa[] = [
      {
        id: "f1",
        descricao: "Netflix",
        valor: 1590,
        categoria: "Casa",
        pagoPorMes: {},
        inicio: "2026-05",
      },
    ];
    const parcelas: Parcela[] = [
      {
        id: "p1",
        descricao: "TV",
        total: 30000,
        numParcelas: 3,
        primeiroMes: "2026-06",
        pagoPorMes: {},
      },
    ];
    const v = veiculo({
      cargas: [{ id: "c1", data: "2026-04-10", kwh: 40, precoKwh: 25, custo: 1000, local: "Casa" }],
    });

    expect(primeiroMesComDespesa(correntes, fixas, parcelas, v)).toBe("2026-04");
    expect(primeiroMesComDespesa(correntes, fixas, parcelas, veiculo())).toBe("2026-05");
    expect(primeiroMesComDespesa(correntes, [], parcelas, veiculo())).toBe("2026-06");
    expect(primeiroMesComDespesa(correntes, [], [], veiculo())).toBe("2026-07");
  });

  test("fixa sem `inicio` vale desde sempre — como no 'vs mês passado' e no Resumo Anual", () => {
    const fixas: DespesaFixa[] = [
      { id: "f1", descricao: "Aluguel", valor: 45000, categoria: "Casa", pagoPorMes: {} },
    ];
    const desdeSempre = primeiroMesComDespesa([], fixas, [], veiculo());
    expect(desdeSempre).not.toBeNull();
    expect(desdeSempre! < "2000-01").toBe(true);
  });

  test("pagamento de fatura não abre história — a compra já contou (4.1)", () => {
    const correntes: DespesaCorrente[] = [
      {
        id: "d1",
        descricao: "Cartão de Crédito",
        valor: 9999,
        data: "2026-03-05",
        categoria: "Cartão de Crédito",
        origem: "fat",
      },
      { id: "d2", descricao: "Mercado", valor: 5000, data: "2026-07-05", categoria: "Alimentação" },
    ];
    expect(primeiroMesComDespesa(correntes, [], [], veiculo())).toBe("2026-07");
  });

  test("sem despesa nenhuma, é null", () => {
    expect(primeiroMesComDespesa([], [], [], veiculo())).toBeNull();
  });
});

// Bug relatado pelo Gabriel em 01/09/2026: pagou uma parcela atrasada
// (referente a Agosto, já em Setembro) e o total de Despesas do Início não
// mudou em nenhum dos dois meses — porque o KPI usava `despesaRealizadaMes`,
// que soma por CRONOGRAMA, não por quando o dinheiro saiu de verdade.
// `despesaRegistradaMes` é o par em fluxo de caixa, só para o Início.
describe("despesaRegistradaMes — fluxo de caixa, não cronograma", () => {
  test("soma despesas correntes + cargas/despesas do veículo pela data real", () => {
    const despesas: DespesaCorrente[] = [
      { id: "d1", descricao: "Mercado", valor: 5000, data: "2026-09-05", categoria: "Alimentação" },
    ];
    const v = veiculo({
      cargas: [{ id: "c1", data: "2026-09-10", kwh: 40, precoKwh: 25, custo: 1000, local: "Casa" }],
      despesas: [
        { id: "vd1", descricao: "Pneu", valor: 8000, data: "2026-09-12", categoria: "Manutenção" },
      ],
    });
    expect(despesaRegistradaMes(despesas, [], v, "2026-09", "2026-09")).toBe(14000);
  });

  test("'fat' e 'recon' ficam de fora, como em despesaRealizadaMes", () => {
    const despesas: DespesaCorrente[] = [
      {
        id: "d1",
        valor: 9999,
        data: "2026-09-05",
        descricao: "Fatura",
        categoria: "Cartão",
        origem: "fat",
      },
      {
        id: "d2",
        valor: 100,
        data: "2026-09-05",
        descricao: "Ajuste",
        categoria: "Outros",
        origem: "recon",
      },
    ];
    expect(despesaRegistradaMes(despesas, [], veiculo(), "2026-09", "2026-09")).toBe(0);
  });

  // O caso do advogado: parcela referente a Agosto, paga só em Setembro. O
  // espelho (origem 'parc') tem `data: "2026-09-01"` e `parcelaMes: "2026-08"`
  // — em fluxo de caixa, o que manda é a DATA, não o mês de referência.
  test("parcela paga com atraso conta no mês em que o dinheiro saiu, não no mês de referência", () => {
    const espelho: DespesaCorrente[] = [
      {
        id: "d1",
        descricao: "Advogado",
        valor: 10000,
        data: "2026-09-01",
        categoria: "Parcelas",
        origem: "parc",
        parcelaId: "p1",
        parcelaMes: "2026-08",
      },
    ];
    expect(despesaRegistradaMes(espelho, [], veiculo(), "2026-08", "2026-09")).toBe(0);
    expect(despesaRegistradaMes(espelho, [], veiculo(), "2026-09", "2026-09")).toBe(10000);
  });

  test("fixa geral já com espelho (paga depois de 01/09/2026): conta no mês real do pagamento", () => {
    const fixas: DespesaFixa[] = [
      {
        id: "f1",
        descricao: "Renda",
        valor: 45000,
        categoria: "Casa",
        diaVencimento: 5,
        pagoPorMes: { "2026-08": true },
      },
    ];
    const espelho: DespesaCorrente[] = [
      {
        id: "d1",
        descricao: "Renda",
        valor: 45000,
        data: "2026-09-03",
        categoria: "Casa",
        origem: "fixa",
        fixaId: "f1",
        fixaMes: "2026-08",
      },
    ];
    expect(despesaRegistradaMes(espelho, fixas, veiculo(), "2026-08", "2026-09")).toBe(0);
    expect(despesaRegistradaMes(espelho, fixas, veiculo(), "2026-09", "2026-09")).toBe(45000);
  });

  // Dado de antes de 01/09/2026: `pagoPorMes` gravado sem lançamento nenhum
  // (a funcionalidade não existia). Cai no mês de vencimento — o mesmo que
  // sempre foi, não é aproximação nova, é o comportamento preservado.
  test("fixa geral paga ANTES de existir o espelho: conta no mês de vencimento", () => {
    const fixas: DespesaFixa[] = [
      {
        id: "f1",
        descricao: "Renda",
        valor: 45000,
        categoria: "Casa",
        pagoPorMes: { "2026-06": true },
      },
    ];
    expect(despesaRegistradaMes([], fixas, veiculo(), "2026-06", "2026-09")).toBe(45000);
    expect(despesaRegistradaMes([], fixas, veiculo(), "2026-07", "2026-09")).toBe(0);
  });

  test("fixa geral não paga não conta nada — ao contrário de despesaRealizadaMes", () => {
    const fixas: DespesaFixa[] = [
      { id: "f1", descricao: "Renda", valor: 45000, categoria: "Casa", pagoPorMes: {} },
    ];
    // despesaRealizadaMes conta o valor cheio num mês fechado mesmo sem
    // pagamento (cronograma); despesaRegistradaMes não — sem pagamento não
    // há dinheiro nenhum que tenha saído.
    expect(despesaRealizadaMes([], fixas, [], veiculo(), "2026-06", "2026-08")).toBe(45000);
    expect(despesaRegistradaMes([], fixas, veiculo(), "2026-06", "2026-09")).toBe(0);
  });

  // O caso do Gabriel (02/09/2026): fixa em débito automático nunca grava
  // `pagoPorMes` — `fixaEfetivamentePaga` calcula "paga" pelo dia de
  // vencimento, sem ninguém nunca clicar em nada. Sem este caso, ela nunca
  // entrava no fluxo de caixa, mesmo com o dinheiro já tendo saído sozinho.
  test("fixa em débito direto conta pelo dia de vencimento, mesmo sem pagoPorMes", () => {
    const fixas: DespesaFixa[] = [
      {
        id: "f1",
        descricao: "Seguro Saúde",
        valor: 12000,
        categoria: "Saúde",
        contaCartao: "AB Gold (C)",
        autoDebit: true,
        diaVencimento: 10,
        pagoPorMes: {},
      },
    ];
    // Mês corrente, antes do vencimento: ainda não conta.
    expect(despesaRegistradaMes([], fixas, veiculo(), "2026-09", "2026-09", "2026-09-05")).toBe(0);
    // Mês corrente, depois do vencimento: conta.
    expect(despesaRegistradaMes([], fixas, veiculo(), "2026-09", "2026-09", "2026-09-15")).toBe(
      12000,
    );
    // Mês já fechado: conta sempre, sem olhar o dia.
    expect(despesaRegistradaMes([], fixas, veiculo(), "2026-08", "2026-09", "2026-09-01")).toBe(
      12000,
    );
    // Mês futuro: ainda não aconteceu, não conta.
    expect(despesaRegistradaMes([], fixas, veiculo(), "2026-10", "2026-09", "2026-09-15")).toBe(0);
  });

  test("fixa do veículo segue a mesma regra, com o espelho em veiculo.despesas", () => {
    // sem espelho (dado antigo): conta no mês de vencimento.
    const semEspelho = veiculo({
      despesasFixas: [
        {
          id: "f1",
          descricao: "Seguro",
          valor: 4500,
          categoria: "Veículo",
          pagoPorMes: { "2026-06": true },
        },
      ],
    });
    expect(despesaRegistradaMes([], [], semEspelho, "2026-06", "2026-09")).toBe(4500);

    // com espelho (pago depois de 01/09/2026): conta na data real.
    const comEspelho = veiculo({
      despesasFixas: [
        {
          id: "f1",
          descricao: "Seguro",
          valor: 4500,
          categoria: "Veículo",
          pagoPorMes: { "2026-06": true },
        },
      ],
      despesas: [
        {
          id: "vd1",
          descricao: "Seguro",
          valor: 4500,
          data: "2026-07-02",
          categoria: "Veículo",
          origem: "fixa",
          fixaId: "f1",
          fixaMes: "2026-06",
        },
      ],
    });
    expect(despesaRegistradaMes([], [], comEspelho, "2026-06", "2026-09")).toBe(0);
    expect(despesaRegistradaMes([], [], comEspelho, "2026-07", "2026-09")).toBe(4500);
  });
});

describe("prestação dividida no cartão", () => {
  const espelhos = [impressEspelhoSetembro];

  test("despesaRealizadaMes: setembro sem os 182,03 €, outubro com a fatia", () => {
    const realizada = (parcelas: Parcela[], ym: string) =>
      despesaRealizadaMes(
        espelhos,
        [],
        parcelas,
        VEICULO_VAZIO,
        ym,
        MES_REAL_DIVISAO,
        HOJE_DIVISAO,
      );
    expect(realizada(parcelasDivididas, "2026-09")).toBe(0);
    expect(realizada(parcelasSemDivisao, "2026-09")).toBe(18203);
    expect(realizada(parcelasDivididas, "2026-10")).toBe(18203 + 6172);
  });

  test("despesaRegistradaMes: com as parcelas, o espelho do mês dividido sai", () => {
    const registada = (parcelas?: Parcela[]) =>
      despesaRegistradaMes(
        espelhos,
        [],
        VEICULO_VAZIO,
        "2026-09",
        MES_REAL_DIVISAO,
        HOJE_DIVISAO,
        parcelas,
      );
    expect(registada(parcelasDivididas)).toBe(0);
    // Sem o parâmetro, ou sem os campos novos, o resultado de sempre.
    expect(registada()).toBe(18203);
    expect(registada(parcelasSemDivisao)).toBe(18203);
  });

  test("resultadoDoMes passa as parcelas a despesaRegistradaMes", () => {
    const r = (parcelas?: Parcela[]) =>
      resultadoDoMes(
        [],
        espelhos,
        [],
        VEICULO_VAZIO,
        "2026-09",
        MES_REAL_DIVISAO,
        HOJE_DIVISAO,
        parcelas,
      ).despesas;
    expect(r(parcelasDivididas)).toBe(0);
    expect(r()).toBe(18203);
  });
});
