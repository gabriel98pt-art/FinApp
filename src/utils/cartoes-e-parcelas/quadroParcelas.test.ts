import { describe, expect, test } from "vitest";
import { cfgCartoes } from "../../testes/casosCartoes";
import {
  CASOS_PARCELAS,
  HOJE_PARCELAS,
  MESES_DA_MAQUINA,
  ORDENS_PARCELAS_JULHO,
  parcelasConta,
} from "../../testes/casosParcelas";
import type { OrdemParcela } from "./ordemParcelas";
import { quadroDeParcelas } from "./quadroParcelas";
import {
  HOJE_DIVISAO,
  MES_REAL_DIVISAO,
  parcelasDivididas,
  parcelasSemDivisao,
} from "../../testes/divisaoImpress";

const quadro = (mes: string, ordem: OrdemParcela = "recentes") =>
  quadroDeParcelas({
    parcelas: parcelasConta,
    cfg: cfgCartoes,
    mes,
    hoje: HOJE_PARCELAS,
    ordem,
  });

describe("quadroDeParcelas: a conta fixa de casosParcelas, mês a mês", () => {
  for (const caso of CASOS_PARCELAS) {
    test(caso.mes, () => {
      const q = quadro(caso.mes);
      expect(q.totalDoMes).toBe(caso.totalDoMes);
      expect(q.restanteTotal).toBe(caso.restanteTotal);
      for (const [lista, esperadas] of [
        [q.ativas, caso.ativas],
        [q.liquidadas, caso.liquidadas],
      ] as const) {
        expect(lista.map((l) => l.id)).toEqual(esperadas.map((x) => x.id));
        for (const [i, x] of esperadas.entries()) {
          const l = lista[i];
          expect(l.descricao).toBe(x.descricao);
          expect(l.nomeCartao).toBe(x.cartao);
          expect([l.pagas, l.total]).toEqual([x.pagas, x.total]);
          expect(l.porMes).toBe(x.porMes);
          expect(l.porPagar).toBe(x.porPagar);
          expect(l.proximoMes).toBe(x.proximoMes);
          expect(l.debitoDireto).toBe(x.debitoDireto);
          expect(l.quitada).toBe(lista === q.liquidadas);
        }
      }
    });
  }

  test("as outras ordens, em julho", () => {
    for (const [ordem, ids] of Object.entries(ORDENS_PARCELAS_JULHO)) {
      expect(quadro("2026-07", ordem as OrdemParcela).ativas.map((l) => l.id)).toEqual(ids);
    }
  });

  test("os meses de uma parcela com valor irregular, com o valor e o estado de cada um", () => {
    const maquina = quadro("2026-07").ativas.find((l) => l.id === "pF");
    expect(maquina?.meses).toEqual(MESES_DA_MAQUINA);
    // A soma dos meses é o total da compra: 125,00 + 130,00 + 120,00 + 125,00 = 500,00.
    expect(maquina?.meses.reduce((s, m) => s + m.valor, 0)).toBe(50000);
  });

  test("a soma dos meses de cada compra é o total dela (o resto fica para as primeiras)", () => {
    const q = quadro("2026-07");
    const todas = [...q.ativas, ...q.liquidadas];
    for (const l of todas) {
      const p = parcelasConta.find((x) => x.id === l.id);
      expect(l.meses.reduce((s, m) => s + m.valor, 0)).toBe(p?.total);
    }
    // 600,01 em 4: 150,01 + 150,00 + 150,00 + 150,00.
    expect(todas.find((l) => l.id === "pG")?.meses.map((m) => m.valor)).toEqual([
      15001, 15000, 15000, 15000,
    ]);
  });

  test("sem parcelas: tudo vazio e zero", () => {
    expect(
      quadroDeParcelas({
        parcelas: [],
        cfg: cfgCartoes,
        mes: "2026-07",
        hoje: HOJE_PARCELAS,
        ordem: "recentes",
      }),
    ).toEqual({ ativas: [], liquidadas: [], totalDoMes: 0, restanteTotal: 0 });
  });

  test("o nome do cartão é o de hoje (o cartão C foi renomeado)", () => {
    const q = quadroDeParcelas({
      parcelas: [{ ...parcelasConta[0], id: "x", cartao: "Amex C" }],
      cfg: cfgCartoes,
      mes: "2026-07",
      hoje: HOJE_PARCELAS,
      ordem: "recentes",
    });
    expect(q.ativas[0].nomeCartao).toBe("Amex Platinum");
    expect(q.ativas[0].cartao).toBe("Amex C");
  });

  test("débito direto sem cartão não conta como débito direto", () => {
    const q = quadroDeParcelas({
      parcelas: [{ ...parcelasConta[0], id: "x", cartao: null, autoDebit: true }],
      cfg: cfgCartoes,
      mes: "2026-07",
      hoje: HOJE_PARCELAS,
      ordem: "recentes",
    });
    expect(q.ativas[0].debitoDireto).toBe(false);
  });
});

describe("quadroDeParcelas: mês dividido no cartão", () => {
  test("marca dividida só o mês da original que uma fatia divide", () => {
    const q = quadroDeParcelas({
      parcelas: parcelasDivididas,
      cfg: cfgCartoes,
      mes: MES_REAL_DIVISAO,
      hoje: HOJE_DIVISAO,
      ordem: "recentes",
    });
    const original = [...q.ativas, ...q.liquidadas].find((l) => l.id === "impress")!;
    expect(original.meses.filter((m) => m.dividida).map((m) => m.mes)).toEqual(["2026-09"]);
    const fatia = [...q.ativas, ...q.liquidadas].find((l) => l.id === "impress-set")!;
    expect(fatia.meses.some((m) => "dividida" in m)).toBe(false);
  });

  test("sem a ligação, nenhum mês tem a marca", () => {
    const q = quadroDeParcelas({
      parcelas: parcelasSemDivisao,
      cfg: cfgCartoes,
      mes: MES_REAL_DIVISAO,
      hoje: HOJE_DIVISAO,
      ordem: "recentes",
    });
    const todos = [...q.ativas, ...q.liquidadas].flatMap((l) => l.meses);
    expect(todos.some((m) => "dividida" in m)).toBe(false);
  });
});
