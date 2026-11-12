import { describe, expect, it } from "vitest";
import textoDoHook from "../../hooks/useAplicarCoresPersonalizadas.ts?raw";
import {
  CORES_CATEGORIA,
  CORES_FONTE_RECEITA,
  ICONES_CATEGORIA,
} from "../../constants/aparenciaCategoria";
import { KPIS_POR_PAGINA } from "../../constants/kpis";
import {
  CORES_GRELHA,
  CORES_GRELHA_FONTE,
  CONTRASTE_MINIMO_COR_APP,
  DIAS_SEMANA_NOMES,
  MOEDAS,
  MSG_DIA_FATURA,
  MSG_VALOR_INVALIDO,
  PAGINAS_COR_BOTAO,
  montarCorApp,
  montarCorCategoria,
  montarDiaFatura,
  montarIcone,
  montarInicioSemana,
  montarKpiDestaque,
  montarMoeda,
  montarNotificacoesAtivas,
  montarTipoVeiculo,
  ROTULO_TOKEN,
  TOKENS_COR_APP,
  tiposAtivos,
} from "./montarDefinicoes";
import { TIPOS_NOTIFICACAO } from "./notificacoes";
import { razaoContraste } from "../interface/categoriaVisual";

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

describe("CORES_GRELHA_FONTE", () => {
  it("é a grelha das fontes da web (CORES_FONTE_RECEITA), cor a cor e pela mesma ordem", () => {
    expect([...CORES_GRELHA_FONTE]).toEqual(CORES_FONTE_RECEITA);
  });
});

describe("montarCorCategoria com a grelha das fontes (P9e)", () => {
  const VERDE = CORES_GRELHA_FONTE[0];
  it("o verde só passa com a grelha das fontes", () => {
    expect(CORES_GRELHA).not.toContain(VERDE);
    expect(montarCorCategoria(VERDE)).toEqual({ ok: false, erro: MSG_VALOR_INVALIDO });
    expect(montarCorCategoria(VERDE, CORES_GRELHA)).toEqual({
      ok: false,
      erro: MSG_VALOR_INVALIDO,
    });
    expect(montarCorCategoria(VERDE, CORES_GRELHA_FONTE)).toEqual({ ok: true, valor: VERDE });
  });
  it("as cores da grelha normal passam também nas fontes; null apaga em qualquer uma", () => {
    for (const c of CORES_GRELHA) {
      expect(montarCorCategoria(c, CORES_GRELHA_FONTE)).toEqual({ ok: true, valor: c });
    }
    expect(montarCorCategoria(null, CORES_GRELHA_FONTE)).toEqual({ ok: true, valor: null });
    expect(montarCorCategoria("#zzz", CORES_GRELHA_FONTE).ok).toBe(false);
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

// ---------------------------------------------------------------------------------------------
// P9c
// ---------------------------------------------------------------------------------------------

describe("TOKENS_COR_APP e ROTULO_TOKEN", () => {
  // O hook da web traz o DOM e não se importa na nativa: lê-se o texto dele.
  const hook = textoDoHook;

  it("são os do hook da web, pela mesma ordem", () => {
    const lista = /export const TOKENS_COR_APP: TokenCorApp\[\] = \[([^\]]*)\]/.exec(hook);
    expect(lista).not.toBeNull();
    expect([...(lista?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1])).toEqual([
      ...TOKENS_COR_APP,
    ]);
  });
  it("os nomes são os do hook da web", () => {
    const corpo = /export const ROTULO_TOKEN[^=]*= \{([^}]*)\}/.exec(hook);
    expect(corpo).not.toBeNull();
    const web = Object.fromEntries(
      [...(corpo?.[1] ?? "").matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]),
    );
    expect(ROTULO_TOKEN).toEqual(web);
  });
});

describe("montarCorApp", () => {
  const escuros = ["#2a201a", "#332820"];
  const claros = ["#fffaf5", "#f4eadf"];

  it("aceita uma cor da grelha que passa o contraste contra os dois fundos", () => {
    expect(montarCorApp("dark", "blu", "#f97316", escuros)).toEqual({ ok: true, valor: "#f97316" });
    expect(montarCorApp("light", "pur", "#0f172a", claros)).toEqual({ ok: true, valor: "#0f172a" });
  });
  it("aceita cada um dos 5 tokens, nos dois temas", () => {
    for (const t of TOKENS_COR_APP) {
      expect(montarCorApp("dark", t, "#facc15", escuros).ok).toBe(true);
      expect(montarCorApp("light", t, "#334155", claros).ok).toBe(true);
    }
  });
  it("null e texto vazio voltam ao padrão (e não precisam de contraste)", () => {
    expect(montarCorApp("dark", "blu", null, escuros)).toEqual({ ok: true, valor: null });
    expect(montarCorApp("light", "red", "", claros)).toEqual({ ok: true, valor: null });
  });
  it.each(["sepia", "", "DARK", "system", null, undefined, 1])("recusa o tema %j", (modo) => {
    expect(montarCorApp(modo, "blu", "#f97316", escuros)).toEqual(recusa);
  });
  it.each(["tvde", "", "BLU", "destaque", null, undefined, 1])("recusa o token %j", (token) => {
    expect(montarCorApp("dark", token, "#f97316", escuros)).toEqual(recusa);
  });
  it.each(["#ffffff", "#22c55e", "#F97316", "#12", "#GGGGGG", "f97316", "red", 5, {}, []])(
    "recusa a cor %j (não é da grelha)",
    (cor) => {
      expect(montarCorApp("dark", "blu", cor, escuros)).toEqual(recusa);
    },
  );
  it("recusa a cor da grelha que reprova o contraste contra QUALQUER dos fundos", () => {
    // #ef4444 dá 3,81 contra o fundo do cartão escuro; #f97316 dá 2,36 contra o claro.
    expect(montarCorApp("dark", "red", "#ef4444", escuros)).toEqual(recusa);
    expect(montarCorApp("light", "blu", "#f97316", claros)).toEqual(recusa);
    // Passa contra o primeiro fundo e reprova contra o segundo: tem de recusar.
    const so1 = razaoContraste("#f97316", "#2a201a");
    expect(so1).toBeGreaterThanOrEqual(CONTRASTE_MINIMO_COR_APP);
    expect(montarCorApp("dark", "blu", "#f97316", ["#2a201a", "#ffffff"])).toEqual(recusa);
    expect(montarCorApp("dark", "blu", "#f97316", ["#ffffff", "#2a201a"])).toEqual(recusa);
  });
  it("o mínimo é o AA para texto normal, 4,5", () => {
    expect(CONTRASTE_MINIMO_COR_APP).toBe(4.5);
  });
  it("na grelha, as cores que passam nos dois temas são as que a escrita aceita", () => {
    // Fixa os números do `casosCoresApp.ts`: no escuro passam 10 cores e no claro 7.
    expect(CORES_GRELHA.filter((c) => montarCorApp("dark", "blu", c, escuros).ok)).toHaveLength(10);
    expect(CORES_GRELHA.filter((c) => montarCorApp("light", "blu", c, claros).ok)).toHaveLength(7);
  });
});

describe("montarDiaFatura (P9f)", () => {
  it.each([
    ["1", 1],
    ["15", 15],
    ["31", 31],
    [" 7 ", 7],
    ["05", 5],
  ])("aceita «%s»", (texto, dia) => {
    expect(montarDiaFatura(texto)).toEqual({ ok: true, valor: dia });
  });

  it.each(["", "   "])("vazio («%s») apaga o dia", (texto) => {
    expect(montarDiaFatura(texto)).toEqual({ ok: true, valor: null });
  });

  it.each(["0", "00", "32", "45", "100", "9999999", "abc", "1,5", "1.5", "-3", "+3", "1 5", "١٥"])(
    "recusa «%s» (a web apagava o dia sem dizer nada)",
    (texto) => {
      expect(montarDiaFatura(texto)).toEqual({ ok: false, erro: MSG_DIA_FATURA });
    },
  );

  it("a frase da recusa", () => {
    expect(MSG_DIA_FATURA).toBe("Escolha um dia de 1 a 31.");
  });
});
