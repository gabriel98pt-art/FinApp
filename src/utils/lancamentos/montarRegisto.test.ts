import { describe, expect, test } from "vitest";
import { canonico, CASOS_REGISTO, HOJE_DOS_CASOS, ID_FIXO } from "../../testes/casosRegisto";
import { semIndefinidos } from "../dados/semIndefinidos";
import { dataValida, montarRegisto, type EntradaRegisto } from "./montarRegisto";

const entrada = (e: Partial<EntradaRegisto> = {}): EntradaRegisto => ({
  tipo: "despesa",
  descricao: "Café",
  valor: 1250,
  data: "2026-07-15",
  etiqueta: "Alimentação",
  conta: "",
  opcoes: ["Alimentação", "Outros"],
  contasCartoes: [],
  ...e,
});

describe("montarRegisto", () => {
  test("despesa: a conta vazia fica undefined e a categoria vai como foi escolhida", () => {
    const r = montarRegisto(entrada());
    expect(r).toEqual({
      ok: true,
      tipo: "despesa",
      dados: {
        descricao: "Café",
        valor: 1250,
        data: "2026-07-15",
        categoria: "Alimentação",
        contaCartao: undefined,
      },
    });
  });

  test("receita: a etiqueta é a fonte e a conta tem o nome `conta`", () => {
    const r = montarRegisto(entrada({ tipo: "receita", etiqueta: "TVDE", conta: "Nubank" }));
    expect(r).toMatchObject({ tipo: "receita", dados: { fonte: "TVDE", conta: "Nubank" } });
  });

  test("o pacote que segue para o banco não leva undefined", () => {
    const r = montarRegisto(entrada());
    if (!r.ok) throw new Error(r.erro);
    expect(Object.values(semIndefinidos(r.dados))).not.toContain(undefined);
    expect(Object.keys(semIndefinidos(r.dados))).not.toContain("contaCartao");
  });

  test("sem etiqueta cai em Outros pelo nome, não pela última da lista", () => {
    const r = montarRegisto(entrada({ etiqueta: "", opcoes: ["Outros", "Criada depois"] }));
    expect(r).toMatchObject({ dados: { categoria: "Outros" } });
  });

  test("sem etiqueta e sem Outros cai na primeira; sem lista, em Outros", () => {
    expect(montarRegisto(entrada({ etiqueta: "", opcoes: ["Saúde", "Casa"] }))).toMatchObject({
      dados: { categoria: "Saúde" },
    });
    expect(montarRegisto(entrada({ etiqueta: "", opcoes: [] }))).toMatchObject({
      dados: { categoria: "Outros" },
    });
  });

  test.each([
    ["vazio", null],
    ["zero", 0],
    ["negativo", -100],
    ["NaN", NaN],
    ["fração de cêntimo", 12.5],
    ["infinito", Infinity],
  ])("valor %s é recusado", (_nome, valor) => {
    expect(montarRegisto(entrada({ valor }))).toEqual({
      ok: false,
      erro: "Valor inválido — use por exemplo 12,50.",
    });
  });

  test("descrição vazia ou só com espaços é recusada; a escrita guarda-se como veio", () => {
    expect(montarRegisto(entrada({ descricao: "" }))).toMatchObject({ ok: false });
    expect(montarRegisto(entrada({ descricao: "   " }))).toMatchObject({ ok: false });
    expect(montarRegisto(entrada({ descricao: " Café " }))).toMatchObject({
      dados: { descricao: " Café " },
    });
  });

  test("havendo contas, escolher uma é obrigatório; sem contas cadastradas não se pede", () => {
    expect(montarRegisto(entrada({ contasCartoes: ["Nubank"] }))).toEqual({
      ok: false,
      erro: "Escolha o cartão ou conta.",
    });
    expect(montarRegisto(entrada({ contasCartoes: ["Nubank"], conta: "Nubank" }))).toMatchObject({
      ok: true,
    });
    expect(montarRegisto(entrada({ contasCartoes: [] }))).toMatchObject({ ok: true });
  });

  test("a data tem de existir no calendário", () => {
    expect(montarRegisto(entrada({ data: "2026-02-30" }))).toEqual({
      ok: false,
      erro: "Escolha uma data válida.",
    });
    expect(montarRegisto(entrada({ data: "" }))).toMatchObject({ ok: false });
  });

  test("os casos da prova de paridade dão o pacote esperado", () => {
    const ontem = `${HOJE_DOS_CASOS.ano}-0${HOJE_DOS_CASOS.mes}-${HOJE_DOS_CASOS.dia - 1}`;
    const hoje = `${HOJE_DOS_CASOS.ano}-0${HOJE_DOS_CASOS.mes}-${HOJE_DOS_CASOS.dia}`;
    for (const c of CASOS_REGISTO) {
      const r = montarRegisto({
        tipo: c.tipo,
        descricao: c.descricao,
        valor: Number(c.digitos),
        data: c.data === "hoje" ? hoje : c.data === "ontem" ? ontem : c.data,
        etiqueta: c.etiqueta,
        conta: c.conta,
        opcoes: c.tipo === "receita" ? c.fontes : c.categorias,
        contasCartoes: c.contas,
      });
      if ("erro" in c.esperado) {
        expect(r, c.nome).toEqual({ ok: false, erro: c.esperado.erro });
        continue;
      }
      if (!r.ok) throw new Error(`${c.nome}: ${r.erro}`);
      const dominio = r.tipo === "receita" ? "receitas" : "despesasCorrentes";
      expect(canonico({ [`${dominio}/${ID_FIXO}`]: semIndefinidos(r.dados) }), c.nome).toBe(
        canonico(c.esperado.pacote),
      );
    }
  });
});

describe("dataValida", () => {
  test.each([
    ["2026-07-15", true],
    ["2024-02-29", true],
    ["2026-02-29", false],
    ["2026-13-01", false],
    ["2026-7-5", false],
    ["15/07/2026", false],
    ["", false],
  ])("%s", (data, esperado) => {
    expect(dataValida(data)).toBe(esperado);
  });
});
