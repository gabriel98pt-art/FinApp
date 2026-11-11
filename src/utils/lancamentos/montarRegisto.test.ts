import { describe, expect, test } from "vitest";
import {
  canonico,
  CASOS_APAGAR,
  CASOS_EDICAO,
  CASOS_EDICAO_BLOQUEADA,
  CASOS_REGISTO,
  HOJE_DOS_CASOS,
  ID_EDITADO,
  ID_FIXO,
} from "../../testes/casosRegisto";
import type { DespesaCorrente, Receita } from "../../types";
import { semIndefinidos } from "../dados/semIndefinidos";
import {
  bloqueioDeAcao,
  dataValida,
  montarEdicao,
  montarRegisto,
  type EntradaRegisto,
} from "./montarRegisto";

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
        reembolso: c.reembolso,
        reembolsoDeId: c.reembolsoDe,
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

// ---- edição e apagar (P4b) ----

const hojeIso = "2026-07-15";
const ontemIso = "2026-07-14";

describe("montarEdicao", () => {
  const despesa: DespesaCorrente = {
    id: "d1",
    descricao: "Café",
    valor: 1250,
    data: "2026-07-10",
    categoria: "Alimentação",
    contaCartao: "Nubank",
    origem: "fixa",
    fixaId: "f1",
    fixaMes: "2026-07",
    nota: "Ref. julho",
  };
  const receita: Receita = {
    id: "r1",
    descricao: "Salário",
    valor: 250000,
    data: "2026-07-01",
    fonte: "Salário",
    conta: "Carteira",
    recorrente: true,
    origem: "recon",
  };
  const doRegisto = (e: Partial<EntradaRegisto> = {}) =>
    entrada({
      data: "2026-07-10",
      contasCartoes: ["Nubank", "Carteira"],
      conta: "Nubank",
      ...e,
    });

  test("despesa: devolve o registo inteiro, com id e os campos que o formulário não mostra", () => {
    const r = montarEdicao(despesa, doRegisto({ valor: 999 }));
    expect(r).toEqual({ ok: true, tipo: "despesa", registo: { ...despesa, valor: 999 } });
  });

  test("receita: a origem recon e a recorrência mantêm-se", () => {
    const r = montarEdicao(
      receita,
      doRegisto({
        tipo: "receita",
        descricao: "Salário",
        valor: 250000,
        data: "2026-07-01",
        etiqueta: "TVDE",
        conta: "Carteira",
      }),
    );
    expect(r).toEqual({ ok: true, tipo: "receita", registo: { ...receita, fonte: "TVDE" } });
  });

  test("tirar a conta (sem contas na configuração) apaga o campo, sem gravar undefined", () => {
    const r = montarEdicao(despesa, entrada({ contasCartoes: [], conta: "" }));
    if (!r.ok) throw new Error(r.erro);
    const gravado = semIndefinidos({ ...r.registo, id: undefined });
    expect(Object.keys(gravado)).not.toContain("contaCartao");
    expect(Object.values(gravado)).not.toContain(undefined);
    expect(gravado).toMatchObject({ origem: "fixa", fixaId: "f1", nota: "Ref. julho" });
  });

  test("valida como o registo novo e não devolve nada quando recusa", () => {
    expect(montarEdicao(despesa, doRegisto({ valor: 0 }))).toEqual({
      ok: false,
      erro: "Valor inválido — use por exemplo 12,50.",
    });
    expect(montarEdicao(despesa, doRegisto({ descricao: " " }))).toMatchObject({ ok: false });
    expect(montarEdicao(despesa, doRegisto({ conta: "" }))).toEqual({
      ok: false,
      erro: "Escolha o cartão ou conta.",
    });
  });

  test("não edita pagamento de fatura nem de parcela, e só edita do lado em que está", () => {
    for (const origem of ["fat", "parc"] as const) {
      expect(montarEdicao({ ...despesa, origem }, doRegisto())).toMatchObject({ ok: false });
    }
    expect(montarEdicao(despesa, doRegisto({ tipo: "receita" }))).toEqual({
      ok: false,
      erro: "Este lançamento não é uma receita.",
    });
    expect(montarEdicao(receita, doRegisto())).toEqual({
      ok: false,
      erro: "Este lançamento não é uma despesa.",
    });
  });

  test.each(CASOS_EDICAO)("caso de paridade: $nome", (c) => {
    const antes = { id: ID_EDITADO, ...c.antes } as DespesaCorrente | Receita;
    const dominio = c.tipo === "receita" ? "receitas" : "despesasCorrentes";
    // Um reembolso está guardado negativo e o campo mostra-o positivo; marcar Reembolso limpa a conta.
    const eraReembolso = antes.origem === "reemb";
    const reembolso = c.muda.reembolso ?? eraReembolso;
    const digitos = c.muda.digitos ?? String(Math.abs(antes.valor));
    const data = c.muda.data;
    const contaGuardada = "fonte" in antes ? antes.conta : (antes as DespesaCorrente).contaCartao;
    const r = montarEdicao(antes, {
      tipo: c.tipo,
      descricao: c.muda.descricao ?? antes.descricao,
      valor: digitos === "" ? null : Number(digitos),
      data: data === "hoje" ? hojeIso : data === "ontem" ? ontemIso : (data ?? antes.data),
      etiqueta:
        c.muda.etiqueta ?? ("fonte" in antes ? antes.fonte : (antes as DespesaCorrente).categoria),
      conta: c.muda.conta ?? (reembolso && !eraReembolso ? "" : (contaGuardada ?? "")),
      opcoes: c.tipo === "receita" ? c.fontes : c.categorias,
      contasCartoes: c.contas,
      reembolso,
      reembolsoDeId: c.muda.reembolsoDe ?? (antes as DespesaCorrente).reembolsoDeId ?? undefined,
    });
    if ("erro" in c.esperado) {
      expect(r).toEqual({ ok: false, erro: c.esperado.erro });
      return;
    }
    if (!r.ok) throw new Error(r.erro);
    const { id, ...resto } = r.registo;
    expect(id).toBe(ID_EDITADO);
    expect(canonico({ [`${dominio}/${id}`]: semIndefinidos(resto) })).toBe(
      canonico(c.esperado.pacote),
    );
  });

  test.each(CASOS_EDICAO_BLOQUEADA)("caso bloqueado: $nome", (c) => {
    const antes = { id: ID_EDITADO, ...c.antes } as DespesaCorrente;
    expect(bloqueioDeAcao(antes, "editar")).toBe(c.bloqueado);
  });
});

describe("bloqueioDeAcao", () => {
  test("pagamento de fatura: nem editar nem apagar, com o verbo certo", () => {
    expect(bloqueioDeAcao({ origem: "fat" }, "editar")).toBe(
      "Pagamento de fatura — gerencie na folha do cartão, em Cartões.",
    );
    expect(bloqueioDeAcao({ origem: "fat" }, "apagar")).toBe(
      "Pagamento de fatura — gerencie na folha do cartão, em Cartões.",
    );
  });

  test("pagamento de parcela: o formulário não o edita e apaga-se pela parcela", () => {
    expect(bloqueioDeAcao({ origem: "parc" }, "editar")).toBe(
      "O pagamento de uma parcela só deixa mudar o cartão.",
    );
    expect(bloqueioDeAcao({ origem: "parc" }, "apagar")).toBe(
      "Lançamento de parcela — gerencie na aba Parcelas, em Cartões.",
    );
  });

  test("reembolso e ajuste recon editam-se e apagam-se, como na web", () => {
    expect(bloqueioDeAcao({ origem: "reemb" }, "editar")).toBeNull();
    expect(bloqueioDeAcao({ origem: "reemb" }, "apagar")).toBeNull();
    expect(bloqueioDeAcao({ origem: "recon" }, "editar")).toBeNull();
    expect(bloqueioDeAcao({ origem: "recon" }, "apagar")).toBeNull();
  });

  test("sem origem, ou com a de uma fixa, pode-se tudo", () => {
    for (const origem of [undefined, "fixa"] as const) {
      expect(bloqueioDeAcao({ origem }, "editar")).toBeNull();
      expect(bloqueioDeAcao({ origem }, "apagar")).toBeNull();
    }
  });

  test.each(CASOS_APAGAR)("caso de paridade: $nome", (c) => {
    const antes = { id: ID_EDITADO, ...c.antes } as DespesaCorrente;
    const r = bloqueioDeAcao(antes, "apagar");
    if ("bloqueado" in c.esperado) expect(r).toBe(c.esperado.bloqueado);
    else expect(r).toBeNull();
  });
});
