import { describe, expect, test } from "vitest";
import { nomeAtualDoMetodo } from "../cartoes-e-parcelas/instituicoes";
import { cfgCartoes } from "../../testes/casosCartoes";
import {
  CASOS_EXTRATO,
  CASOS_FILTRO_EXTRATO,
  dadosExtrato,
  HOJE_EXTRATO,
  MES_ATUAL_EXTRATO,
} from "../../testes/casosExtrato";
import {
  detalheDaTransacao,
  diasDoExtrato,
  extratoDoMes,
  FILTROS_VAZIOS,
  filtroAtivo,
  filtrosDoPainel,
  type FiltrosExtrato,
} from "./quadroExtrato";

const nomeDaConta = (id: string) => nomeAtualDoMetodo(cfgCartoes, id);
const extrato = (mes: string, filtros: FiltrosExtrato = FILTROS_VAZIOS) =>
  extratoDoMes({
    dados: dadosExtrato,
    mes,
    mesAtual: MES_ATUAL_EXTRATO,
    hoje: HOJE_EXTRATO,
    nomeDaConta,
    filtros,
  });

describe("extratoDoMes e diasDoExtrato: a conta fixa de casosExtrato, mês a mês", () => {
  for (const caso of CASOS_EXTRATO) {
    test(caso.mes, () => {
      const { todas, filtradas } = extrato(caso.mes);
      expect(todas).toHaveLength(caso.contagem);
      expect(filtradas).toHaveLength(caso.contagem);
      const dias = diasDoExtrato(filtradas, 1000, nomeDaConta);
      expect(dias.map((d) => d.rotulo)).toEqual(caso.dias.map((d) => d.rotulo));
      for (const [i, esperado] of caso.dias.entries()) {
        const d = dias[i];
        expect(d.mostrarTotal).toBe(esperado.total !== null);
        if (esperado.total !== null) expect(d.liquido).toBe(esperado.total);
        expect(
          d.linhas.map((l) => ({
            titulo: l.titulo,
            detalhe: l.detalhe,
            entrada: l.entrada,
            valor: l.valor,
          })),
        ).toEqual(esperado.linhas);
      }
    });
  }
});

describe("filtros do extrato", () => {
  for (const c of CASOS_FILTRO_EXTRATO) {
    test(c.nome, () => {
      const { todas, filtradas } = extrato(c.mes, {
        categoria: c.categoria ?? "",
        conta: c.conta ?? "",
        busca: c.busca ?? "",
        de: (c.de ?? "") as FiltrosExtrato["de"],
        ate: (c.ate ?? "") as FiltrosExtrato["ate"],
      });
      expect(filtradas.map((t) => t.titulo)).toEqual(c.titulos);
      // O filtro nunca mexe no mês inteiro por baixo.
      expect(todas).toHaveLength(CASOS_EXTRATO.find((x) => x.mes === c.mes)?.contagem ?? -1);
    });
  }

  test("um período de outro mês não conta (ao mudar de mês não esvazia a lista)", () => {
    const { filtradas } = extrato("2026-07", {
      ...FILTROS_VAZIOS,
      de: "2026-06-10",
      ate: "2026-06-20",
    });
    expect(filtradas).toHaveLength(15);
    // Só um dos dois limites é de outro mês: esse é ignorado, o outro vale.
    const so = extrato("2026-07", { ...FILTROS_VAZIOS, de: "2026-06-10", ate: "2026-07-02" });
    expect(so.filtradas.map((t) => t.titulo)).toEqual(["Compra", "Salário"]);
  });

  test("os filtros combinam-se por E lógico e não mudam a ordem", () => {
    const { filtradas } = extrato("2026-07", {
      ...FILTROS_VAZIOS,
      conta: "Conta D",
      busca: "fatura",
      de: "2026-07-05",
      ate: "2026-07-12",
    });
    expect(filtradas.map((t) => [t.data, t.valor])).toEqual([
      ["2026-07-12", 3000],
      ["2026-07-05", 5000],
    ]);
  });

  test("filtroAtivo e filtrosDoPainel: a busca só com espaços não conta", () => {
    expect(filtroAtivo(FILTROS_VAZIOS)).toBe(false);
    expect(filtroAtivo({ ...FILTROS_VAZIOS, busca: "   " })).toBe(false);
    expect(filtroAtivo({ ...FILTROS_VAZIOS, busca: "a" })).toBe(true);
    expect(filtroAtivo({ ...FILTROS_VAZIOS, ate: "2026-07-02" })).toBe(true);
    expect(filtrosDoPainel(FILTROS_VAZIOS)).toBe(0);
    expect(
      filtrosDoPainel({
        categoria: "Receita",
        conta: "Visa A",
        busca: "x",
        de: "2026-07-01",
        ate: "2026-07-03",
      }),
    ).toBe(3);
    expect(filtrosDoPainel({ ...FILTROS_VAZIOS, ate: "2026-07-03" })).toBe(1);
  });
});

describe("diasDoExtrato: ver mais e o total do dia", () => {
  test("mostra só os primeiros N movimentos e mantém a ordem", () => {
    const { filtradas } = extrato("2026-07");
    const dias = diasDoExtrato(filtradas, 4, nomeDaConta);
    expect(dias.flatMap((d) => d.linhas.map((l) => l.titulo))).toEqual([
      "Compra",
      "Jantar",
      "Pagamento da fatura",
      "Pagamento da fatura",
    ]);
  });

  test("um dia partido pelo limite mostra o total do dia inteiro, não só das linhas à vista", () => {
    const { filtradas } = extrato("2026-07");
    // Limite 3: 18/07 (1 linha), 14/07 (2) ... 12/07 fica de fora. Limite 4: 12/07 entra com 1 de 3.
    const dias = diasDoExtrato(filtradas, 4, nomeDaConta);
    const doze = dias.find((d) => d.dia === "2026-07-12");
    expect(doze?.linhas).toHaveLength(1);
    // Pagamento 30,00 + Sofá 100,00 - Cashback 15,00 = -115,00, mesmo com 1 linha à vista.
    expect(doze?.liquido).toBe(-11500);
    expect(doze?.mostrarTotal).toBe(true);
  });

  test("limite 0 e lista vazia não dão nenhum dia", () => {
    expect(diasDoExtrato(extrato("2026-07").filtradas, 0, nomeDaConta)).toEqual([]);
    expect(diasDoExtrato([], 15, nomeDaConta)).toEqual([]);
  });

  test("só receita e despesa são editáveis; fixa, parcela, transferência e carga não", () => {
    const porOrigem = (mes: string) =>
      new Map(
        diasDoExtrato(extrato(mes).filtradas, 100, nomeDaConta).flatMap((d) =>
          d.linhas.map((l) => [l.origem, l.editavel] as const),
        ),
      );
    expect(porOrigem("2026-06").get("fixa")).toBe(false);
    expect(porOrigem("2026-06").get("parcela")).toBe(false);
    expect(porOrigem("2026-06").get("carga")).toBe(false);
    expect(porOrigem("2026-06").get("receita")).toBe(true);
    expect(porOrigem("2026-06").get("despesa")).toBe(true);
    expect(porOrigem("2026-07").get("transferencia")).toBe(false);
  });
});

describe("detalheDaTransacao", () => {
  const base = {
    chave: "k",
    refId: "k",
    ordemId: "k",
    origem: "despesa" as const,
    data: "2026-07-01",
    titulo: "T",
    valor: 100,
    entrada: false,
  };
  test("sem partes vazias", () => {
    expect(detalheDaTransacao({ ...base }, nomeDaConta)).toBe("");
    expect(detalheDaTransacao({ ...base, categoria: "Casa", conta: "Amex C" }, nomeDaConta)).toBe(
      "Casa · Amex Platinum",
    );
    expect(detalheDaTransacao({ ...base, categoria: "Casa", nota: "n" }, nomeDaConta)).toBe(
      "Casa · n",
    );
  });
  test("pagamento de fatura e carga a combustível trocam a categoria", () => {
    expect(
      detalheDaTransacao(
        { ...base, categoria: "Cartão de Crédito", pagamentoFatura: true },
        nomeDaConta,
      ),
    ).toBe("Pagamento de fatura");
    expect(
      detalheDaTransacao({ ...base, categoria: "Carga Elétrica", combustivel: true }, nomeDaConta),
    ).toBe("Carga");
  });
});
