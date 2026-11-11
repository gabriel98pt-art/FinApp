import { describe, expect, it } from "vitest";
import {
  descricaoParaEditar,
  montarTransferencia,
  type EntradaTransferencia,
} from "./montarTransferencia";

const base: EntradaTransferencia = {
  valor: 5000,
  data: "2026-07-15",
  de: "Conta D",
  para: "Visa A",
  descricao: "",
};

describe("montarTransferencia", () => {
  it("monta os dados sem a chave descrição quando está vazia", () => {
    const r = montarTransferencia(base);
    expect(r).toEqual({
      ok: true,
      dados: { data: "2026-07-15", de: "Conta D", para: "Visa A", valor: 5000 },
    });
    if (r.ok) expect("descricao" in r.dados).toBe(false);
  });

  it("apara a descrição; só espaços conta como vazia; nunca grava a nota nem undefined", () => {
    const r = montarTransferencia({ ...base, descricao: "  Renda  " });
    expect(r).toMatchObject({ ok: true, dados: { descricao: "Renda" } });
    const vazia = montarTransferencia({ ...base, descricao: "   " });
    if (!vazia.ok) throw new Error("devia passar");
    expect(Object.keys(vazia.dados).sort()).toEqual(["data", "de", "para", "valor"]);
    expect(Object.values(vazia.dados).includes(undefined as never)).toBe(false);
  });

  it("aceita 1 cêntimo e 120 caracteres", () => {
    expect(montarTransferencia({ ...base, valor: 1 }).ok).toBe(true);
    expect(montarTransferencia({ ...base, descricao: "a".repeat(120) }).ok).toBe(true);
  });

  it.each([null, 0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "recusa o valor %s com a frase da web",
    (valor) => {
      expect(montarTransferencia({ ...base, valor })).toEqual({
        ok: false,
        erro: "Valor inválido.",
      });
    },
  );

  it("recusa origem ou destino por escolher, e iguais, com as frases da web", () => {
    for (const parte of [{ de: "" }, { para: "" }, { de: "", para: "" }]) {
      expect(montarTransferencia({ ...base, ...parte })).toEqual({
        ok: false,
        erro: "Escolha origem e destino.",
      });
    }
    expect(montarTransferencia({ ...base, para: "Conta D" })).toEqual({
      ok: false,
      erro: "Origem e destino não podem ser iguais.",
    });
  });

  it("(mais estrita) recusa uma data que não existe", () => {
    for (const data of ["2026-02-30", "2026-13-01", "", "15/07/2026"]) {
      expect(montarTransferencia({ ...base, data })).toEqual({
        ok: false,
        erro: "Escolha uma data válida.",
      });
    }
  });

  it("(mais estrita) recusa uma descrição com mais de 120 caracteres depois de aparada", () => {
    expect(montarTransferencia({ ...base, descricao: "a".repeat(121) })).toEqual({
      ok: false,
      erro: "A descrição pode ter no máximo 120 caracteres.",
    });
    // Os espaços das pontas não contam.
    expect(montarTransferencia({ ...base, descricao: ` ${"a".repeat(120)} ` }).ok).toBe(true);
  });

  it("uma descrição antiga acima de 120 guarda-se como está se não foi alterada", () => {
    const antiga = `${"a".repeat(100)} — ${"b".repeat(50)}`;
    const r = montarTransferencia({ ...base, descricao: antiga, descricaoDeAbertura: antiga });
    expect(r).toMatchObject({ ok: true, dados: { descricao: antiga } });
    // Mexer na descrição volta a aplicar o limite.
    expect(
      montarTransferencia({ ...base, descricao: `${antiga}x`, descricaoDeAbertura: antiga }),
    ).toEqual({ ok: false, erro: "A descrição pode ter no máximo 120 caracteres." });
    // Sem texto de abertura (transferência nova) o limite aplica-se sempre.
    expect(montarTransferencia({ ...base, descricao: antiga }).ok).toBe(false);
  });

  it("a ordem das recusas é a da web: valor, origem e destino, iguais; só depois data e texto", () => {
    expect(montarTransferencia({ ...base, valor: 0, de: "", data: "x" })).toMatchObject({
      erro: "Valor inválido.",
    });
    expect(montarTransferencia({ ...base, de: "", data: "x" })).toMatchObject({
      erro: "Escolha origem e destino.",
    });
  });
});

describe("descricaoParaEditar", () => {
  it("junta a descrição e a nota de uma transferência antiga", () => {
    expect(descricaoParaEditar({ descricao: "Renda", nota: "Julho" })).toBe("Renda — Julho");
  });
  it("mostra só o que existe", () => {
    expect(descricaoParaEditar({ descricao: "Renda" })).toBe("Renda");
    expect(descricaoParaEditar({ nota: "Julho" })).toBe("Julho");
    expect(descricaoParaEditar({})).toBe("");
  });
});
