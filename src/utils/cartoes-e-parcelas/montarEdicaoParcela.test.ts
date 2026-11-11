import { describe, expect, test } from "vitest";
import { cfgEscrita, parcelasEscrita } from "../../testes/casosParcelasEscrita";
import {
  camposDaEdicao,
  MAX_PARCELAS_EDICAO,
  mesesPagosAfetados,
  montarEdicaoParcela,
  type EntradaEdicaoParcela,
} from "./montarEdicaoParcela";

const parcela = (id: string) => parcelasEscrita.find((p) => p.id === id)!;
const entrada = (id: string, muda: Partial<EntradaEdicaoParcela> = {}): EntradaEdicaoParcela => ({
  ...camposDaEdicao(parcela(id)),
  tipoCartao: cfgEscrita.tipoCartao,
  ...muda,
});
const erro = (id: string, muda: Partial<EntradaEdicaoParcela>) => {
  const r = montarEdicaoParcela(parcela(id), entrada(id, muda));
  return r.ok ? null : r.erro;
};

describe("camposDaEdicao", () => {
  test("a descrição e a nota antiga juntam-se no campo único", () => {
    expect(camposDaEdicao(parcela("pK")).descricao).toBe("Selo · Imposto de circulação");
    expect(camposDaEdicao(parcela("pH")).descricao).toBe("Frigorífico");
  });

  test("traz o que a parcela guarda, com vazio onde não há nada", () => {
    expect(camposDaEdicao(parcela("pH"))).toEqual({
      descricao: "Frigorífico",
      total: 10000,
      numParcelas: "3",
      primeiroMes: "2026-07",
      diaVencimento: "20",
      categoria: "Casa",
      cartao: "Visa A",
      intermediador: "",
      debitoDireto: false,
    });
    expect(camposDaEdicao(parcela("pK"))).toMatchObject({
      diaVencimento: "",
      categoria: "",
      cartao: "",
    });
  });
});

describe("montarEdicaoParcela", () => {
  test("sem mexer em nada, mantém o registo e tira a nota (já está na descrição)", () => {
    const r = montarEdicaoParcela(parcela("pK"), entrada("pK"));
    expect(r.ok && r.parcela.nota).toBeUndefined();
    expect(r.ok && r.parcela.descricao).toBe("Selo · Imposto de circulação");
    // Sem categoria cai em «Parcelas»; sem cartão fica null.
    expect(r.ok && [r.parcela.categoria, r.parcela.cartao]).toEqual(["Parcelas", null]);
  });

  test("mantém o que o formulário não mostra: as marcas de pago e os acertos", () => {
    const r = montarEdicaoParcela(parcela("pI"), entrada("pI", { total: 8000 }));
    expect(r.ok && r.parcela.pagoPorMes).toEqual({ "2026-06": true });
    expect(r.ok && r.parcela.overridePorMes).toEqual({ "2026-06": 3600, "2026-07": 3401 });
    expect(r.ok && r.parcela.id).toBe("pI");
  });

  test("o débito direto só vale num cartão de crédito", () => {
    const credito = montarEdicaoParcela(parcela("pH"), entrada("pH", { debitoDireto: true }));
    expect(credito.ok && credito.parcela.autoDebit).toBe(true);
    const debito = montarEdicaoParcela(
      parcela("pH"),
      entrada("pH", { debitoDireto: true, cartao: "Conta D" }),
    );
    expect(debito.ok && debito.parcela.autoDebit).toBe(false);
    const semCartao = montarEdicaoParcela(
      parcela("pH"),
      entrada("pH", { debitoDireto: true, cartao: "" }),
    );
    expect(semCartao.ok && [semCartao.parcela.cartao, semCartao.parcela.autoDebit]).toEqual([
      null,
      false,
    ]);
  });

  test("a descrição entra aparada", () => {
    const r = montarEdicaoParcela(parcela("pH"), entrada("pH", { descricao: "  Frigo  " }));
    expect(r.ok && r.parcela.descricao).toBe("Frigo");
  });

  test("1 cêntimo é um total válido; o dia vazio apaga-se", () => {
    const r = montarEdicaoParcela(parcela("pH"), entrada("pH", { total: 1, diaVencimento: "" }));
    expect(r.ok && [r.parcela.total, r.parcela.diaVencimento]).toEqual([1, undefined]);
  });

  test("recusas", () => {
    expect(erro("pH", { total: null })).toBe("Valor total inválido.");
    expect(erro("pH", { total: 0 })).toBe("Valor total inválido.");
    expect(erro("pH", { total: -100 })).toBe("Valor total inválido.");
    expect(erro("pH", { total: 12.5 })).toBe("Valor total inválido.");
    expect(erro("pH", { descricao: "   " })).toBe("Escreva uma descrição.");
    expect(erro("pH", { numParcelas: "" })).toBe("Nº de parcelas inválido.");
    expect(erro("pH", { numParcelas: "0" })).toBe("Nº de parcelas inválido.");
    expect(erro("pH", { numParcelas: "2,5" })).toBe("Nº de parcelas inválido.");
    expect(erro("pH", { numParcelas: "12abc" })).toBe("Nº de parcelas inválido.");
    expect(erro("pH", { numParcelas: String(MAX_PARCELAS_EDICAO + 1) })).toBe(
      "No máximo 120 parcelas.",
    );
    expect(erro("pH", { diaVencimento: "0" })).toBe("Dia do vencimento deve ser entre 1 e 31.");
    expect(erro("pH", { diaVencimento: "32" })).toBe("Dia do vencimento deve ser entre 1 e 31.");
    expect(erro("pH", { diaVencimento: "1,5" })).toBe("Dia do vencimento deve ser entre 1 e 31.");
    expect(erro("pH", { primeiroMes: "2026-13" })).toBe("Escolha o primeiro mês.");
    expect(erro("pH", { primeiroMes: "" })).toBe("Escolha o primeiro mês.");
  });

  test("os limites que valem: 1 e 120 parcelas, dias 1 e 31", () => {
    expect(erro("pH", { numParcelas: "1" })).toBeNull();
    expect(erro("pH", { numParcelas: "120" })).toBeNull();
    expect(erro("pH", { diaVencimento: "1" })).toBeNull();
    expect(erro("pH", { diaVencimento: "31" })).toBeNull();
  });

  test("a soma das prestações dá sempre o total, para qualquer total e número de parcelas", async () => {
    const { mesesDaParcela, valorDaParcela } = await import("./parcelas");
    for (const total of [1, 2, 99, 10000, 60001, 90001, 123457]) {
      for (const n of [1, 2, 3, 7, 12, 36, 120]) {
        const r = montarEdicaoParcela(
          { ...parcela("pH"), overridePorMes: undefined },
          entrada("pH", { total, numParcelas: String(n) }),
        );
        if (!r.ok) throw new Error(r.erro);
        const soma = mesesDaParcela(r.parcela).reduce(
          (s, m) => s + valorDaParcela(r.parcela, m),
          0,
        );
        expect(soma).toBe(total);
      }
    }
  });
});

describe("mesesPagosAfetados", () => {
  // pB: 6 prestações a partir de 2026-05, com 05, 06 e 07 pagos.
  const depoisDe = (muda: Partial<EntradaEdicaoParcela>) => {
    const r = montarEdicaoParcela(parcela("pB"), entrada("pB", muda));
    if (!r.ok) throw new Error(r.erro);
    return r.parcela;
  };

  test("sem mexer no plano: nada é afetado", () => {
    expect(mesesPagosAfetados(parcela("pB"), depoisDe({ descricao: "Outro nome" }))).toEqual({
      fora: [],
      deslocados: [],
    });
    expect(mesesPagosAfetados(parcela("pB"), depoisDe({ total: 99900 }))).toEqual({
      fora: [],
      deslocados: [],
    });
  });

  test("menos parcelas do que os meses já pagos: os pagos que sobram ficam fora", () => {
    expect(mesesPagosAfetados(parcela("pB"), depoisDe({ numParcelas: "2" }))).toEqual({
      fora: ["2026-07"],
      deslocados: [],
    });
  });

  test("mais parcelas: os pagos continuam dentro", () => {
    expect(mesesPagosAfetados(parcela("pB"), depoisDe({ numParcelas: "12" })).fora).toEqual([]);
  });

  test("adiantar o primeiro mês deixa o mais antigo de fora e desloca os que ficam", () => {
    expect(mesesPagosAfetados(parcela("pB"), depoisDe({ primeiroMes: "2026-06" }))).toEqual({
      fora: ["2026-05"],
      deslocados: ["2026-06", "2026-07"],
    });
  });

  test("mudar o primeiro mês para julho: os primeiros pagos ficam fora e julho desloca-se", () => {
    expect(mesesPagosAfetados(parcela("pB"), depoisDe({ primeiroMes: "2026-07" }))).toEqual({
      fora: ["2026-05", "2026-06"],
      deslocados: ["2026-07"],
    });
  });

  test("sem meses pagos nada se afeta, mesmo mudando o plano", () => {
    const r = montarEdicaoParcela(parcela("pH"), {
      ...camposDaEdicao(parcela("pH")),
      tipoCartao: cfgEscrita.tipoCartao,
      numParcelas: "1",
      primeiroMes: "2027-01",
    });
    if (!r.ok) throw new Error(r.erro);
    expect(mesesPagosAfetados(parcela("pH"), r.parcela)).toEqual({ fora: [], deslocados: [] });
  });

  test("uma marca «fatura» também é um mês pago", () => {
    const antes = { ...parcela("pH"), pagoPorMes: { "2026-08": "fatura" as const } };
    const depois = { ...antes, primeiroMes: "2026-09" };
    expect(mesesPagosAfetados(antes, depois).fora).toEqual(["2026-08"]);
  });
});
