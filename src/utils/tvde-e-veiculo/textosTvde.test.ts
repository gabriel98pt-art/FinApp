import { describe, expect, test } from "vitest";
import { TVDE_VAZIO } from "../../constants/tvdePadrao";
import type { DadosTvde, SemanaTvde } from "../../types";
import {
  ABAS_TVDE,
  FORMATADORES_TVDE,
  destaqueDoTvde,
  eurTvde,
  extrasDoTvde,
  hojeComoData,
  kpisDoTvde,
  linhasDasSemanas,
  linhasDosMeses,
} from "./textosTvde";

const semana = (extra: Partial<SemanaTvde>): SemanaTvde => ({
  fat: 0,
  port: 0,
  alu: 0,
  recF: 0,
  extra: 0,
  gorj: 0,
  recP: 0,
  horas: 0,
  viag: 0,
  pct: 0,
  ...extra,
});
const conta = (semanas: Record<string, SemanaTvde>): DadosTvde => ({ ...TVDE_VAZIO, semanas });
const HOJE = hojeComoData("2026-07-15");

describe("eurTvde (cópia literal do `eur` da web)", () => {
  test("escreve euros com milhares em ponto e cêntimos em vírgula", () => {
    expect(eurTvde(0)).toBe("€ 0,00");
    expect(eurTvde(123456)).toBe("€ 1.234,56");
    expect(eurTvde(5280000)).toBe("€ 52.800,00");
    expect(eurTvde(-10500)).toBe("−€ 105,00");
  });
  test("arredonda só ao mostrar e leva os meios para cima", () => {
    expect(eurTvde(959.5)).toBe("€ 9,60");
    expect(eurTvde(50.5)).toBe("€ 0,51");
    expect(eurTvde(961.4)).toBe("€ 9,61");
  });
  test("arredonda ANTES de tirar o sinal: -12,5 dá «−€ 0,12» e -0,4 dá «−€ 0,00»", () => {
    expect(eurTvde(-12.5)).toBe("−€ 0,12");
    expect(eurTvde(-0.4)).toBe("−€ 0,00");
    expect(eurTvde(-0.5)).toBe("−€ 0,00");
    expect(eurTvde(-0.6)).toBe("−€ 0,01");
  });
});

describe("hojeComoData", () => {
  test("é o dia de hoje à meia-noite local", () => {
    const d = hojeComoData("2026-10-26");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 9, 26, 0]);
  });
});

describe("as abas", () => {
  test("são as quatro da web, pela mesma ordem", () => {
    expect(ABAS_TVDE).toEqual([
      ["semanas", "Semanas"],
      ["meses", "Meses"],
      ["periodos", "Períodos"],
      ["extras", "Extras"],
    ]);
  });
});

describe("destaqueDoTvde", () => {
  test("sem nenhuma semana não há destaque", () => {
    expect(destaqueDoTvde(TVDE_VAZIO, HOJE, FORMATADORES_TVDE)).toBeNull();
  });
  test("horas fracionadas saem como a web as escreve (7.5h, com ponto)", () => {
    const d = destaqueDoTvde(
      conta({ "20": semana({ fat: 10000, horas: 7.5 }) }),
      HOJE,
      FORMATADORES_TVDE,
    );
    expect(d?.chips[0]).toBe("7.5h");
  });
  test("o texto lido troca os euros e só eles", () => {
    const oculto = { ver: () => "••••", ler: () => "valor oculto" };
    const d = destaqueDoTvde(
      conta({ "20": semana({ fat: 10000, horas: 5, viag: 2 }) }),
      HOJE,
      oculto,
    );
    expect(d?.valor).toBe("••••");
    expect(d?.valorLido).toBe("valor oculto");
    expect(d?.chips).toEqual(["5h", "••••/h", "2 viagens", "••••/viag."]);
    expect(d?.chipsLidos).toEqual(["5h", "valor oculto/h", "2 viagens", "valor oculto/viag."]);
  });
});

describe("kpisDoTvde", () => {
  test("a média por hora a 0 mostra «—» e não conta como dinheiro", () => {
    const k = kpisDoTvde(TVDE_VAZIO, eurTvde);
    expect(k[2]).toEqual({ rotulo: "Média €/hora", valor: "—", semEuros: true });
    expect(k[0].tom).toBe("tvde");
    expect(k[1].semEuros).toBeFalsy();
  });
  test("soma as frações e arredonda UMA vez (nunca a soma dos arredondados)", () => {
    const k = kpisDoTvde(
      conta({
        "19": semana({ fat: 1012, pct: 5 }),
        "20": semana({ fat: 1012, pct: 5 }),
      }),
      eurTvde,
    );
    expect(k[0].valor).toBe("€ 19,23");
  });
});

describe("linhasDasSemanas", () => {
  test("ordena pelos números (10 antes de 3), não pelo texto", () => {
    const r = linhasDasSemanas({
      dados: conta({
        "3": semana({ fat: 100 }),
        "10": semana({ fat: 100 }),
        "2": semana({ fat: 100 }),
      }),
      hoje: HOJE,
      formatadores: FORMATADORES_TVDE,
      visiveis: 15,
    });
    expect(r.linhas.map((l) => l.n)).toEqual([10, 3, 2]);
  });
  test("mostra só as pedidas e diz quantas há", () => {
    const todas = Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [String(i + 1), semana({ fat: 100 })]),
    );
    const r = linhasDasSemanas({
      dados: conta(todas),
      hoje: HOJE,
      formatadores: FORMATADORES_TVDE,
      visiveis: 15,
    });
    expect(r.linhas).toHaveLength(15);
    expect(r.total).toBe(20);
    expect(r.linhas[0].n).toBe(20);
  });
  test("o par «Fat. € x» não quebra a linha (espaço duro)", () => {
    const r = linhasDasSemanas({
      dados: conta({ "20": semana({ fat: 480 }) }),
      hoje: HOJE,
      formatadores: FORMATADORES_TVDE,
      visiveis: 15,
    });
    expect(r.linhas[0].detalhe).toBe("Fat. € 4,80 · Receita € 4,80 · Custos € 0,00");
  });
});

describe("linhasDosMeses e extrasDoTvde", () => {
  test("o mês do cabeçalho vem destacado e sem Seg. Social diz «—»", () => {
    const d = conta({ "20": semana({ fat: 10000 }) });
    const m = linhasDosMeses(d, FORMATADORES_TVDE, "2026-07");
    expect(m[0].destacada).toBe(true);
    expect(m[0].colunas[1].valor).toBe("—");
    expect(linhasDosMeses(d, FORMATADORES_TVDE, "2026-06")[0].destacada).toBe(false);
  });
  test("a conta destino que já não está na lista, ou nenhuma, diz «—»", () => {
    const cfgConta = { contasCartoes: ["a"], instituicoes: [] };
    const com = (contaReceita?: string): DadosTvde => ({
      ...TVDE_VAZIO,
      cfg: { ...TVDE_VAZIO.cfg, contaReceita },
    });
    const ex = (d: DadosTvde) =>
      extrasDoTvde({ dados: d, cfgConta, formatadores: FORMATADORES_TVDE });
    expect(ex(com("a")).conta.valor).toBe("a");
    expect(ex(com("apagada")).conta.valor).toBe("—");
    expect(ex(com()).conta.valor).toBe("—");
    expect(ex(com()).fonte.valor).toBe("TVDE");
  });
});
