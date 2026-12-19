import { describe, expect, test } from "vitest";
import {
  cfgExemplo,
  despesasExemplo,
  fixasExemplo,
  parcelasExemplo,
  receitasExemplo,
  veiculoExemplo,
} from "../../testes/contaExemplo";
import { montarDadosFatura } from "../cartoes-e-parcelas/fatura";
import { mesDe } from "../lancamentos/calculos";
import { cartoesDaConta } from "../lancamentos/contagemCartoes";
import { resultadoDoMes } from "../lancamentos/resumoMensal";
import { todasNotificacoes } from "./notificacoes";
import { resumoParaWidget, type EntradaResumoWidget } from "./resumoWidget";
import type { Parcela } from "../../types";
import {
  impressEspelhoSetembro,
  parcelasDivididas,
  parcelasSemDivisao,
} from "../../testes/divisaoImpress";

function entrada(hoje: string, extra: Partial<EntradaResumoWidget> = {}): EntradaResumoWidget {
  return {
    hoje,
    geradoEm: "2026-07-15T12:00:00.000Z",
    cfg: cfgExemplo,
    receitas: receitasExemplo,
    despesas: despesasExemplo,
    despesasFixas: fixasExemplo,
    parcelas: parcelasExemplo,
    transferencias: [],
    veiculo: veiculoExemplo,
    ...extra,
  };
}

/** O sino, calculado à parte pelas funções que o Início e o sino usam. */
function sinoDe(e: EntradaResumoWidget) {
  const dados = montarDadosFatura({
    despesas: e.despesas,
    despesasFixas: e.despesasFixas,
    transferencias: e.transferencias,
    parcelas: e.parcelas,
    veiculo: e.veiculo,
    receitas: e.receitas,
  });
  return todasNotificacoes(e.hoje, mesDe(e.hoje), dados, e.cfg, e.parcelas, [
    ...e.despesasFixas,
    ...e.veiculo.despesasFixas,
  ]);
}

const CAMPOS_COM_NUMEROS = ["saldoMesCent", "receitasCent", "despesasCent"];

describe("resumoParaWidget: confere com o Início", () => {
  test.each(["2026-05-15", "2026-06-15", "2026-07-15"])("mês de %s", (hoje) => {
    const e = entrada(hoje);
    const mes = mesDe(hoje);
    const r = resultadoDoMes(
      e.receitas,
      e.despesas,
      e.despesasFixas,
      e.veiculo,
      mes,
      mes,
      hoje,
      e.parcelas,
      undefined,
      cartoesDaConta(e.cfg, e.transferencias, e.receitas),
    );
    const resumo = resumoParaWidget(e);
    expect(resumo.versao).toBe(1);
    expect(resumo.mes).toBe(mes);
    expect(resumo.geradoEm).toBe(e.geradoEm);
    expect(resumo.discreto).toBe(false);
    expect(resumo.receitasCent).toBe(r.receitas);
    expect(resumo.despesasCent).toBe(r.despesas);
    expect(resumo.saldoMesCent).toBe(r.saldo);
    expect(resumo.saldoMesCent).toBe(resumo.receitasCent! - resumo.despesasCent!);
    const sino = sinoDe(e).filter((n) => n.tipo !== "orcamento");
    expect(resumo.porPagar).toEqual(
      sino.slice(0, 3).map((n) => ({
        titulo: n.titulo,
        valorCent: n.valor,
        diasAtraso: n.diasAtraso,
      })),
    );
  });

  test("os números de julho, escritos à mão", () => {
    expect(resumoParaWidget(entrada("2026-07-15"))).toEqual({
      versao: 1,
      mes: "2026-07",
      geradoEm: "2026-07-15T12:00:00.000Z",
      discreto: false,
      saldoMesCent: 134000,
      receitasCent: 245000,
      despesasCent: 111000,
      porPagar: [{ titulo: "Fatura Visa", valorCent: 1200, diasAtraso: 20 }],
    });
  });

  test("um teto estourado não é «por pagar»", () => {
    // Alimentação passou do teto em julho: está no sino, mas não no widget.
    const e = entrada("2026-07-15");
    expect(sinoDe(e).some((n) => n.tipo === "orcamento")).toBe(true);
    expect(resumoParaWidget(e).porPagar.map((i) => i.titulo)).toEqual(["Fatura Visa"]);
  });
});

describe("resumoParaWidget: modo discreto", () => {
  test("não leva nenhum valor, só os títulos", () => {
    const e = entrada("2026-07-31", { cfg: { ...cfgExemplo, modoDiscreto: true } });
    const resumo = resumoParaWidget(e);
    expect(resumo.discreto).toBe(true);
    for (const campo of CAMPOS_COM_NUMEROS) expect(resumo).not.toHaveProperty(campo);
    expect(resumo.porPagar.map((i) => i.titulo)).toEqual(["Fatura Visa", "Telemóvel", "Ginásio"]);
    for (const item of resumo.porPagar) expect(Object.keys(item)).toEqual(["titulo"]);
    // Nenhum dos números da conta aparece em lado nenhum do JSON.
    const json = JSON.stringify(resumo);
    for (const numero of ["245000", "111000", "134000", "1200", "30000", "3500"]) {
      expect(json).not.toContain(numero);
    }
  });

  test("o mesmo dia sem discreto leva os valores", () => {
    const resumo = resumoParaWidget(entrada("2026-07-31"));
    expect(resumo.receitasCent).toBe(245000);
    expect(resumo.porPagar[0]).toEqual({ titulo: "Fatura Visa", valorCent: 1200, diasAtraso: 36 });
  });
});

describe("resumoParaWidget: sempre JSON limpo", () => {
  function semLixo(valor: unknown, caminho = "resumo"): void {
    if (valor === undefined) throw new Error(`${caminho} é undefined`);
    if (typeof valor === "number" && !Number.isInteger(valor)) {
      throw new Error(`${caminho} não é inteiro: ${valor}`);
    }
    if (Array.isArray(valor)) valor.forEach((v, i) => semLixo(v, `${caminho}[${i}]`));
    else if (valor !== null && typeof valor === "object") {
      for (const [k, v] of Object.entries(valor)) semLixo(v, `${caminho}.${k}`);
    }
  }

  test.each(["2026-05-15", "2026-07-15", "2026-07-31"])("%s, normal e discreto", (hoje) => {
    for (const modoDiscreto of [false, true]) {
      const resumo = resumoParaWidget(entrada(hoje, { cfg: { ...cfgExemplo, modoDiscreto } }));
      semLixo(resumo);
      expect(JSON.parse(JSON.stringify(resumo))).toEqual(resumo);
    }
  });

  test("conta vazia: zeros e lista vazia", () => {
    const resumo = resumoParaWidget(
      entrada("2026-07-15", {
        receitas: [],
        despesas: [],
        despesasFixas: [],
        parcelas: [],
        veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
      }),
    );
    expect(resumo).toMatchObject({
      saldoMesCent: 0,
      receitasCent: 0,
      despesasCent: 0,
      porPagar: [],
    });
    semLixo(resumo);
  });

  test("um valor estragado (NaN) é omitido, nunca gravado", () => {
    const resumo = resumoParaWidget(
      entrada("2026-07-15", {
        receitas: [
          { id: "x", descricao: "Estragada", valor: NaN, data: "2026-07-02", fonte: "Salário" },
        ],
      }),
    );
    expect(resumo).not.toHaveProperty("receitasCent");
    expect(resumo).not.toHaveProperty("saldoMesCent");
    expect(resumo.despesasCent).toBe(111000);
    expect(JSON.stringify(resumo)).not.toMatch(/NaN|null|undefined/);
  });
});

describe("resumoParaWidget: no máximo 3, os mais atrasados", () => {
  test("com mais de 3 em atraso corta em 3 pelos mais atrasados", () => {
    const e = entrada("2026-07-31");
    const todos = sinoDe(e).filter((n) => n.tipo !== "orcamento");
    expect(todos.length).toBeGreaterThan(3);
    const { porPagar } = resumoParaWidget(e);
    expect(porPagar).toHaveLength(3);
    const atrasos = porPagar.map((i) => i.diasAtraso!);
    expect(atrasos).toEqual([...atrasos].sort((a, b) => b - a));
    const cortados = todos.slice(3).map((n) => n.diasAtraso ?? 0);
    expect(Math.max(...cortados)).toBeLessThanOrEqual(Math.min(...atrasos));
  });
});

describe("resumoParaWidget: prestação dividida no cartão", () => {
  const despesas = (parcelas: Parcela[]) =>
    resumoParaWidget(
      entrada("2026-09-20", {
        receitas: [],
        despesas: [impressEspelhoSetembro],
        despesasFixas: [],
        parcelas,
        veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
      }),
    ).despesasCent;

  test("as despesas do mês deixam de contar o espelho do mês dividido", () => {
    expect(despesas(parcelasDivididas)).toBe(0);
    expect(despesas(parcelasSemDivisao)).toBe(18203);
  });
});
