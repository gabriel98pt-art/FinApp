import { describe, expect, test } from "vitest";
import { cfgExemplo } from "../../testes/contaExemplo";
import type { DespesaCorrente, ExistenteParaDedup } from "../../types";
import { calcularFatura, type DadosFatura } from "../cartoes-e-parcelas/fatura";
import {
  chaveDuplicadoAtalho,
  drenarFilaAtalho,
  idDoPagamentoAtalho,
  lerPagamentoAtalho,
  type ContextoAtalho,
  type PagamentoAtalho,
  type RegistoAtalho,
} from "./pagamentoAtalho";

const DATA = "2026-07-15T14:32:10+01:00";

function pedido(extra: Record<string, unknown> = {}) {
  return { valor: "12,50 €", comerciante: "Continente", cartao: "Visa", data: DATA, ...extra };
}

function cents(valor: unknown) {
  const r = lerPagamentoAtalho(pedido({ valor }), "EUR");
  return r.ok ? r.pagamento.valor : null;
}

describe("lerPagamentoAtalho: o valor", () => {
  test.each([
    ["12,50 €", 1250],
    ["€12.50", 1250],
    ["€ 12,50", 1250],
    ["1 234,56", 123456],
    ["1 234,56 €", 123456],
    ["1 234,56 €", 123456],
    ["1.234,56 €", 123456],
    ["1,234.56", 123456],
    ["EUR 12.50", 1250],
    ["12,5", 1250],
    ["0,99 €", 99],
    ["7", 700],
  ])("%s dá %i cêntimos", (texto, esperado) => {
    expect(cents(texto)).toBe(esperado);
  });

  test.each([
    ["zero", "0,00 €"],
    ["zero sem decimais", "0"],
    ["negativo", "-12,50 €"],
    ["negativo entre parênteses", "(12,50)"],
    ["lixo", "abc"],
    ["lixo com número", "12,50 euros"],
    ["vazio", ""],
    ["só espaços", "   "],
    ["letra no meio", "12,5x"],
    ["notação científica", "1e5"],
    ["dólares numa conta em euros", "$12.50"],
    ["código de outra moeda", "12,50 USD"],
    ["demasiado grande", "99999999999,00"],
    ["texto enorme", "1".repeat(200)],
    ["número em vez de texto", 12.5],
    ["nulo", null],
    ["lista", ["12,50"]],
  ])("recusa %s", (_nome, texto) => {
    expect(cents(texto)).toBeNull();
  });

  test("uma conta em reais aceita R$ e recusa €", () => {
    expect(lerPagamentoAtalho(pedido({ valor: "R$ 12,50" }), "BRL")).toMatchObject({ ok: true });
    expect(lerPagamentoAtalho(pedido({ valor: "12,50 €" }), "BRL")).toMatchObject({ ok: false });
  });
});

describe("lerPagamentoAtalho: o resto do pedido", () => {
  test("lê o pedido certo e arruma o texto", () => {
    expect(lerPagamentoAtalho(pedido({ comerciante: "  Pingo \n Doce\t " }), "EUR")).toEqual({
      ok: true,
      pagamento: {
        valor: 1250,
        comerciante: "Pingo Doce",
        cartao: "Visa",
        data: "2026-07-15",
        minuto: "2026-07-15T14:32",
      },
    });
  });

  test("caracteres de controlo do comerciante viram espaços", () => {
    expect(lerPagamentoAtalho(pedido({ comerciante: "Loja\u0000X\u001b" }), "EUR")).toMatchObject({
      pagamento: { comerciante: "Loja X" },
    });
  });

  test.each([
    ["sem comerciante", { comerciante: "" }],
    ["comerciante só com espaços", { comerciante: "   " }],
    ["comerciante demasiado longo", { comerciante: "x".repeat(121) }],
    ["comerciante que não é texto", { comerciante: 5 }],
    ["sem cartão", { cartao: undefined }],
    ["cartão demasiado longo", { cartao: "x".repeat(81) }],
    ["data só com o dia", { data: "2026-07-15" }],
    ["data em UTC", { data: "2026-07-15T23:59:00Z" }],
    ["30 de fevereiro", { data: "2026-02-30T10:00:00" }],
    ["hora 25", { data: "2026-07-15T25:00:00" }],
    ["minuto 61", { data: "2026-07-15T10:61:00" }],
    ["data que não é texto", { data: 1752586330 }],
    ["data com lixo", { data: "ontem às 10h" }],
  ])("recusa %s", (_nome, extra) => {
    expect(lerPagamentoAtalho(pedido(extra), "EUR")).toMatchObject({ ok: false });
  });

  test.each([null, undefined, "texto", 3, [pedido()]])("recusa o que não é um pedido: %j", (b) => {
    expect(lerPagamentoAtalho(b, "EUR")).toMatchObject({ ok: false });
  });

  test("aceita a hora com e sem segundos, com desvio ou sem ele", () => {
    for (const data of [
      "2026-07-15T14:32",
      "2026-07-15T14:32:10",
      "2026-07-15 14:32:10",
      "2026-07-15T14:32:10.123+0100",
      "2026-07-15T14:32:10-03:00",
    ]) {
      expect(lerPagamentoAtalho(pedido({ data }), "EUR")).toMatchObject({
        ok: true,
        pagamento: { data: "2026-07-15", minuto: "2026-07-15T14:32" },
      });
    }
  });
});

function pagamento(extra: Partial<PagamentoAtalho> = {}): PagamentoAtalho {
  return {
    valor: 1250,
    comerciante: "Continente",
    cartao: "Visa",
    data: "2026-07-15",
    minuto: "2026-07-15T14:32",
    ...extra,
  };
}

describe("chaveDuplicadoAtalho", () => {
  test("a mesma compra repetida no mesmo minuto dá a mesma chave", () => {
    const a = chaveDuplicadoAtalho(pagamento());
    expect(chaveDuplicadoAtalho(pagamento())).toBe(a);
    // O comerciante normalizado: maiúsculas, acentos e espaços a mais não mudam a chave.
    expect(chaveDuplicadoAtalho(pagamento({ comerciante: "  CONTINENTÉ  " }))).toBe(a);
    expect(chaveDuplicadoAtalho(pagamento({ cartao: "visa" }))).toBe(a);
    expect(chaveDuplicadoAtalho(pagamento({ comerciante: "Pingo  Doce" }))).toBe(
      chaveDuplicadoAtalho(pagamento({ comerciante: "pingo doce" })),
    );
  });

  test("no minuto seguinte, com outro valor, outro comerciante ou outro cartão, é outra", () => {
    const a = chaveDuplicadoAtalho(pagamento());
    expect(chaveDuplicadoAtalho(pagamento({ minuto: "2026-07-15T14:33" }))).not.toBe(a);
    expect(chaveDuplicadoAtalho(pagamento({ valor: 1251 }))).not.toBe(a);
    expect(chaveDuplicadoAtalho(pagamento({ comerciante: "Lidl" }))).not.toBe(a);
    expect(chaveDuplicadoAtalho(pagamento({ cartao: "Conta" }))).not.toBe(a);
  });

  test("o id sai da chave: igual para a mesma, outro para outra, e válido no RTDB", () => {
    const a = idDoPagamentoAtalho(chaveDuplicadoAtalho(pagamento()));
    expect(idDoPagamentoAtalho(chaveDuplicadoAtalho(pagamento()))).toBe(a);
    expect(idDoPagamentoAtalho(chaveDuplicadoAtalho(pagamento({ valor: 1251 })))).not.toBe(a);
    expect(a).toMatch(/^[0-9a-z]{6,}$/);
  });
});

function contexto(existentes: ExistenteParaDedup[] = []): ContextoAtalho {
  return { cfg: cfgExemplo, existentes };
}

/** O que a conta passa a ter depois de gravar os registos (para a camada 2 da vez seguinte). */
function comoExistentes(registos: RegistoAtalho[]): ExistenteParaDedup[] {
  return registos.map((r) => {
    const [caminho, dados] = Object.entries(r.patch)[0] as [string, DespesaCorrente];
    return {
      id: caminho.split("/")[1],
      data: dados.data,
      valor: -dados.valor,
      descricao: `${dados.descricao} ${dados.categoria}`,
      origem: "despesa" as const,
    };
  });
}

describe("drenarFilaAtalho", () => {
  test("uma despesa igual a qualquer outra: no cartão, em «Outros», sem origem nem undefined", () => {
    const r = drenarFilaAtalho([pedido()], contexto());
    expect(r.aRever).toEqual([]);
    expect(r.ignorados).toEqual([]);
    expect(r.registos).toHaveLength(1);
    const reg = r.registos[0];
    expect(Object.keys(reg.patch)).toEqual([`despesasCorrentes/${reg.id}`]);
    expect(reg.patch[`despesasCorrentes/${reg.id}`]).toEqual({
      descricao: "Continente",
      valor: 1250,
      data: "2026-07-15",
      categoria: "Outros",
      contaCartao: "Visa",
    });
    expect(JSON.stringify(reg.patch)).not.toContain("undefined");
  });

  test("o cartão acha-se sem maiúsculas nem acentos", () => {
    const r = drenarFilaAtalho([pedido({ cartao: " VISA " })], contexto());
    expect(r.registos).toHaveLength(1);
  });

  test("a automação a correr duas vezes não duplica (no mesmo minuto)", () => {
    // Dentro da mesma fila.
    const mesma = drenarFilaAtalho(
      [pedido(), pedido({ comerciante: "continenté", data: "2026-07-15T14:32:59+01:00" })],
      contexto(),
    );
    expect(mesma.registos).toHaveLength(1);
    expect(mesma.ignorados).toEqual([{ indice: 1, motivo: "Já registado." }]);
    // Fila lida outra vez depois de a despesa estar na conta.
    const depois = drenarFilaAtalho([pedido()], contexto(comoExistentes(mesma.registos)));
    expect(depois.registos).toEqual([]);
    expect(depois.ignorados).toHaveLength(1);
    expect(depois.aRever).toEqual([]);
  });

  test("fila lida duas vezes antes de gravar: o mesmo caminho, nunca outra despesa", () => {
    const a = drenarFilaAtalho([pedido()], contexto());
    const b = drenarFilaAtalho([pedido()], contexto());
    expect(b.registos[0].patch).toEqual(a.registos[0].patch);
  });

  test("duas compras iguais em minutos diferentes: a segunda vai para «a rever», não se perde", () => {
    const r = drenarFilaAtalho(
      [pedido(), pedido({ data: "2026-07-15T18:05:00+01:00" })],
      contexto(),
    );
    expect(r.registos).toHaveLength(1);
    expect(r.aRever).toHaveLength(1);
    expect(r.aRever[0]).toMatchObject({ indice: 1 });
    expect(r.aRever[0].motivo).toMatch(/repetido/);
  });

  test("a camada 2 vê o que a conta já tem (mesmo dia, valor e comerciante)", () => {
    const existente: ExistenteParaDedup = {
      id: "-Nabc",
      data: "2026-07-15",
      valor: -1250,
      descricao: "Continente Alimentação",
      origem: "despesa",
    };
    const r = drenarFilaAtalho([pedido()], contexto([existente]));
    expect(r.registos).toEqual([]);
    expect(r.aRever).toHaveLength(1);
  });

  test("um valor igual noutro dia longe não é duplicado", () => {
    const existente: ExistenteParaDedup = {
      id: "-Nabc",
      data: "2026-06-01",
      valor: -1250,
      descricao: "Continente Alimentação",
      origem: "despesa",
    };
    expect(drenarFilaAtalho([pedido()], contexto([existente])).registos).toHaveLength(1);
  });

  test("cartão desconhecido vai para «a rever», com o pedido resumido", () => {
    const r = drenarFilaAtalho([pedido({ cartao: "Cartão que não existe" })], contexto());
    expect(r.registos).toEqual([]);
    expect(r.aRever).toEqual([
      {
        indice: 0,
        motivo: "Cartão desconhecido: não é nenhum da conta.",
        resumo: "12,50 € · Continente · Cartão que não existe · " + DATA,
      },
    ]);
  });

  test("dois cartões com o mesmo nome: «a rever», nunca se escolhe um", () => {
    const ctx = { cfg: { ...cfgExemplo, contasCartoes: ["Visa", "VISA"] }, existentes: [] };
    const r = drenarFilaAtalho([pedido({ cartao: " visa " })], ctx);
    expect(r.registos).toEqual([]);
    expect(r.aRever).toMatchObject([{ indice: 0, motivo: "Há mais de um cartão com este nome." }]);
  });

  test("__proto__ e símbolos do RTDB no comerciante: vai como valor, nunca como chave", () => {
    const comerciante = "a/b.c#d$e[f]g";
    const r = drenarFilaAtalho(
      JSON.parse(
        `[{"valor":"5","comerciante":"${comerciante}","cartao":"Visa","data":"${DATA}","__proto__":{"x":1}}]`,
      ),
      contexto(),
    );
    expect(r.aRever).toEqual([]);
    const { id, patch } = r.registos[0];
    expect(id).toMatch(/^[0-9a-z]+$/);
    expect(Object.keys(patch)).toEqual([`despesasCorrentes/${id}`]);
    expect(patch[`despesasCorrentes/${id}`]).toMatchObject({ descricao: comerciante });
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("o que não se entende vai para «a rever» e nada rebenta", () => {
    const itens = [
      pedido({ valor: "0,00 €" }),
      pedido({ valor: "-5" }),
      pedido({ valor: "abc" }),
      pedido({ data: "ontem" }),
      pedido({ comerciante: "" }),
      null,
      "texto",
      [],
      {},
    ];
    const r = drenarFilaAtalho(itens, contexto());
    expect(r.registos).toEqual([]);
    expect(r.aRever.map((x) => x.indice)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(r.aRever.every((x) => x.motivo !== "" && x.resumo.length <= 4 * 40 + 12)).toBe(true);
  });

  test("cada pedido fica numa só lista", () => {
    const itens = [
      pedido(),
      pedido(),
      pedido({ valor: "0" }),
      pedido({ comerciante: "Lidl", valor: "3,20 €" }),
      null,
    ];
    const r = drenarFilaAtalho(itens, contexto());
    const indices = [...r.registos, ...r.aRever, ...r.ignorados].map((x) => x.indice).sort();
    expect(indices).toEqual([0, 1, 2, 3, 4]);
  });

  test("fila vazia", () => {
    expect(drenarFilaAtalho([], contexto())).toEqual({ registos: [], aRever: [], ignorados: [] });
  });
});

describe("drenarFilaAtalho: a fatura certa perto do dia de fecho", () => {
  // O Visa de exemplo fecha no dia 20: até ao dia 20 a compra é do ciclo de julho (fatura de
  // agosto); a partir do 21 é do ciclo de agosto (fatura de setembro).
  function fatura(registos: RegistoAtalho[], mes: string) {
    const despesasCorrentes = registos.map((r, i): DespesaCorrente => {
      const dados = Object.values(r.patch)[0] as Omit<DespesaCorrente, "id">;
      return { id: `d${i}`, ...dados };
    });
    const dados: DadosFatura = {
      despesasFixas: [],
      despesasFixasVeiculo: [],
      despesasCorrentes,
      parcelas: [],
      transferencias: [],
    };
    return calcularFatura("Visa", mes, dados, cfgExemplo).devidoAutomatico;
  }

  test("no dia do fecho entra na fatura de agosto", () => {
    const r = drenarFilaAtalho([pedido({ data: "2026-07-20T23:58:00+01:00" })], contexto());
    expect(fatura(r.registos, "2026-08")).toBe(1250);
    expect(fatura(r.registos, "2026-09")).toBe(0);
  });

  test("no dia a seguir ao fecho entra na fatura de setembro", () => {
    const r = drenarFilaAtalho([pedido({ data: "2026-07-21T00:02:00+01:00" })], contexto());
    expect(fatura(r.registos, "2026-08")).toBe(0);
    expect(fatura(r.registos, "2026-09")).toBe(1250);
  });
});
