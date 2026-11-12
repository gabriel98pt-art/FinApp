import { describe, expect, it } from "vitest";
import { CORES_CATEGORIA, ICONES_CATEGORIA } from "../../constants/aparenciaCategoria";
import { KPIS_POR_PAGINA } from "../../constants/kpis";
import {
  CORES_GRELHA,
  DIAS_SEMANA_NOMES,
  MOEDAS,
  MSG_VALOR_INVALIDO,
  PAGINAS_COR_BOTAO,
  montarCorCategoria,
  montarIcone,
  montarInicioSemana,
  montarKpiDestaque,
  montarMoeda,
  montarNotificacoesAtivas,
  montarTipoVeiculo,
  tiposAtivos,
} from "./montarDefinicoes";
import { TIPOS_NOTIFICACAO } from "./notificacoes";

const recusa = { ok: false, erro: MSG_VALOR_INVALIDO };

describe("montarMoeda", () => {
  it.each(MOEDAS.map((m) => m.valor))("aceita %s", (m) => {
    expect(montarMoeda(m)).toEqual({ ok: true, valor: m });
  });
  it.each(["", "eur", "JPY", "EUR ", null, undefined, 1])("recusa %j", (v) => {
    expect(montarMoeda(v)).toEqual(recusa);
  });
});

describe("montarInicioSemana", () => {
  it("há um nome por dia, de domingo a sábado", () => {
    expect(DIAS_SEMANA_NOMES).toHaveLength(7);
    expect(DIAS_SEMANA_NOMES[0]).toBe("Domingo");
    expect(DIAS_SEMANA_NOMES[6]).toBe("Sábado");
  });
  it.each([0, 1, 6, "0", "1", "6"])("aceita %j", (v) => {
    expect(montarInicioSemana(v)).toEqual({ ok: true, valor: Number(v) });
  });
  it.each([
    -1,
    7,
    1.5,
    NaN,
    Infinity,
    "7",
    "01",
    " 1",
    "1.0",
    "-1",
    "",
    "a",
    null,
    undefined,
    true,
  ])("recusa %j", (v) => {
    expect(montarInicioSemana(v)).toEqual(recusa);
  });
});

describe("montarTipoVeiculo", () => {
  it.each(["eletrico", "combustao", "hibrido"])("aceita %s", (t) => {
    expect(montarTipoVeiculo(t)).toEqual({ ok: true, valor: t });
  });
  it.each(["", "Elétrico", "diesel", null, undefined, 0])("recusa %j", (v) => {
    expect(montarTipoVeiculo(v)).toEqual(recusa);
  });
});

// ---------------------------------------------------------------------------------------------
// P9b
// ---------------------------------------------------------------------------------------------

describe("CORES_GRELHA", () => {
  it("é a grelha da web (CORES_CATEGORIA), cor a cor e pela mesma ordem", () => {
    expect([...CORES_GRELHA]).toEqual(CORES_CATEGORIA);
  });
  it("não tem cores repetidas nem o verde das receitas", () => {
    expect(new Set(CORES_GRELHA).size).toBe(CORES_GRELHA.length);
  });
});

describe("montarCorCategoria", () => {
  it("aceita cada cor da grelha tal como está", () => {
    for (const c of CORES_GRELHA) expect(montarCorCategoria(c)).toEqual({ ok: true, valor: c });
  });
  it("null e texto vazio apagam a escolha", () => {
    expect(montarCorCategoria(null)).toEqual({ ok: true, valor: null });
    expect(montarCorCategoria("")).toEqual({ ok: true, valor: null });
  });
  it.each(["#zzz", "#123456", "#0F172A", " #0f172a", "red", "0f172a", undefined, 5, {}])(
    "recusa %j (não é uma cor da grelha)",
    (v) => {
      expect(montarCorCategoria(v)).toEqual(recusa);
    },
  );
});

describe("PAGINAS_COR_BOTAO", () => {
  it("são as três da folha da web", () => {
    expect([...PAGINAS_COR_BOTAO]).toEqual(["Despesa", "Receita", "Veículo"]);
  });
});

describe("montarIcone", () => {
  const ids = ICONES_CATEGORIA.map((i) => i.id);
  it("aceita cada id da lista", () => {
    for (const id of ids) expect(montarIcone(id, ids)).toEqual({ ok: true, valor: id });
  });
  it("null e texto vazio tiram o ícone", () => {
    expect(montarIcone(null, ids)).toEqual({ ok: true, valor: null });
    expect(montarIcone("", ids)).toEqual({ ok: true, valor: null });
  });
  it.each(["nao-existe", "Home", " home", undefined, 3])("recusa %j", (v) => {
    expect(montarIcone(v, ids)).toEqual(recusa);
  });
  it("com uma lista vazia só aceita apagar", () => {
    expect(montarIcone("home", [])).toEqual(recusa);
  });
});

describe("tiposAtivos e montarNotificacoesAtivas", () => {
  it("ausente quer dizer os quatro, pela ordem de TIPOS_NOTIFICACAO (e é uma cópia)", () => {
    const t = tiposAtivos(undefined);
    expect(t).toEqual(["parcela", "fixa", "fatura", "orcamento"]);
    expect(t).not.toBe(TIPOS_NOTIFICACAO);
  });
  it.each(["parcela", "fixa", "fatura", "orcamento"] as const)(
    "a partir de «ausente», desligar %s tira só esse",
    (tipo) => {
      const r = montarNotificacoesAtivas(undefined, tipo);
      expect(r).toEqual({ ok: true, valor: TIPOS_NOTIFICACAO.filter((x) => x !== tipo) });
    },
  );
  it("numa lista parcial, ligar põe no fim e desligar tira", () => {
    expect(montarNotificacoesAtivas(["fixa", "orcamento"], "parcela")).toEqual({
      ok: true,
      valor: ["fixa", "orcamento", "parcela"],
    });
    expect(montarNotificacoesAtivas(["fixa", "orcamento"], "fixa")).toEqual({
      ok: true,
      valor: ["orcamento"],
    });
  });
  it("desligar o último dá a lista vazia (como na web)", () => {
    expect(montarNotificacoesAtivas(["fatura"], "fatura")).toEqual({ ok: true, valor: [] });
  });
  it("uma lista estragada perde antes os tipos inválidos", () => {
    expect(montarNotificacoesAtivas(["fatura", "push", 3, null, "fixa"], "parcela")).toEqual({
      ok: true,
      valor: ["fatura", "fixa", "parcela"],
    });
    expect(montarNotificacoesAtivas(["push", "fatura"], "fatura")).toEqual({
      ok: true,
      valor: [],
    });
  });
  it("algo que não é uma lista conta como «ausente»", () => {
    expect(montarNotificacoesAtivas("fatura", "fixa")).toEqual({
      ok: true,
      valor: ["parcela", "fatura", "orcamento"],
    });
    expect(tiposAtivos({ 0: "fatura" })).toEqual([...TIPOS_NOTIFICACAO]);
  });
  it.each(["push", "", "Fatura", undefined, null, 1])("recusa o tipo %j", (v) => {
    expect(montarNotificacoesAtivas(undefined, v)).toEqual(recusa);
  });
});

describe("montarKpiDestaque", () => {
  it("devolve o mapa inteiro com a escolha da página, sem tocar nas outras", () => {
    expect(montarKpiDestaque({ receitas: "Maior fonte" }, "despesas", "Maior categoria")).toEqual({
      ok: true,
      valor: { receitas: "Maior fonte", despesas: "Maior categoria" },
    });
  });
  it("substitui a escolha da mesma página, e escolher a que já está dá o mesmo mapa", () => {
    const atual = { despesas: "Total do mês" };
    expect(montarKpiDestaque(atual, "despesas", "Km")).toMatchObject({ ok: false });
    expect(montarKpiDestaque(atual, "despesas", "Total do mês")).toEqual({
      ok: true,
      valor: atual,
    });
  });
  it("sem mapa (ausente ou estragado) começa de um vazio; entradas que não são texto largam-se", () => {
    const esperado = { ok: true, valor: { veiculo: "Km no mês" } };
    expect(montarKpiDestaque(undefined, "veiculo", "Km no mês")).toEqual(esperado);
    expect(montarKpiDestaque(null, "veiculo", "Km no mês")).toEqual(esperado);
    expect(montarKpiDestaque(["x"], "veiculo", "Km no mês")).toEqual(esperado);
    expect(
      montarKpiDestaque({ metas: 4, receitas: "Maior fonte" }, "veiculo", "Km no mês"),
    ).toEqual({ ok: true, valor: { receitas: "Maior fonte", veiculo: "Km no mês" } });
  });
  it("não muda o mapa que recebe", () => {
    const atual = { receitas: "Maior fonte" };
    montarKpiDestaque(atual, "despesas", "Maior categoria");
    expect(atual).toEqual({ receitas: "Maior fonte" });
  });
  it("aceita cada chave de cada página de KPIS_POR_PAGINA", () => {
    for (const p of KPIS_POR_PAGINA)
      for (const r of p.rotulos)
        expect(montarKpiDestaque({}, p.id, r)).toEqual({ ok: true, valor: { [p.id]: r } });
  });
  it.each([
    ["x", "Total do mês"],
    ["", "Total do mês"],
    ["despesas", "Km no mês"],
    ["despesas", "Total"],
    ["despesas", ""],
    ["despesas", undefined],
    [undefined, "Total do mês"],
    ["planejamento", "Total dos tetos"],
  ])("recusa a página %j com a chave %j", (pagina, chave) => {
    expect(montarKpiDestaque({}, pagina, chave)).toEqual(recusa);
  });
});
