import { describe, expect, test } from "vitest";
import { diferencaDeEstados } from "./diferencaEstados";

type Arvore = Record<string, unknown>;

/** Aplica um mapa de caminhos como o RTDB faz (`null` apaga, objetos vazios somem). */
function aplicar(base: Arvore, patch: Record<string, unknown>): Arvore {
  const r = structuredClone(base);
  for (const [caminho, valor] of Object.entries(patch)) {
    const partes = caminho.split("/");
    let no = r;
    for (const p of partes.slice(0, -1)) {
      if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
      no = no[p] as Arvore;
    }
    const ultima = partes[partes.length - 1];
    if (valor === null) delete no[ultima];
    else no[ultima] = structuredClone(valor);
  }
  return r;
}

/** Tira o que o RTDB não guarda, para comparar estados. */
function limpar(v: unknown): unknown {
  if (Array.isArray(v)) return v.length ? v.map(limpar) : undefined;
  if (typeof v === "object" && v !== null) {
    const o = Object.fromEntries(
      Object.entries(v)
        .map(([k, x]) => [k, limpar(x)] as const)
        .filter(([, x]) => x !== undefined),
    );
    return Object.keys(o).length ? o : undefined;
  }
  return v;
}

const atual: Arvore = {
  receitas: { r1: { valor: 100, fonte: "A" }, r2: { valor: 200, fonte: "B" } },
  despesasCorrentes: { d1: { valor: 50, categoria: "X" } },
  cfg: { categoriasDespesa: ["A", "B"], orcamentos: { A: 100 } },
  fundos: {},
};

describe("diferencaDeEstados", () => {
  test("estados iguais não geram nada, mesmo com vazios diferentes", () => {
    expect(diferencaDeEstados(atual, structuredClone(atual))).toEqual({});
    expect(diferencaDeEstados({ a: {} }, { a: [] })).toEqual({});
    expect(diferencaDeEstados({ a: null }, {})).toEqual({});
  });

  test("registo criado: o registo inteiro; registo apagado: null", () => {
    const alvo = structuredClone(atual) as Arvore;
    (alvo.receitas as Arvore).r3 = { valor: 1, fonte: "C" };
    delete (alvo.receitas as Arvore).r1;
    expect(diferencaDeEstados(atual, alvo)).toEqual({
      "receitas/r3": { valor: 1, fonte: "C" },
      "receitas/r1": null,
    });
  });

  test("campo alterado: só a folha, sem tocar nos outros campos nem nos outros registos", () => {
    const alvo = structuredClone(atual) as Arvore;
    ((alvo.receitas as Arvore).r2 as Arvore).valor = 999;
    expect(diferencaDeEstados(atual, alvo)).toEqual({ "receitas/r2/valor": 999 });
  });

  test("lista conta como uma folha; lista que fica vazia apaga-se", () => {
    const alvo = structuredClone(atual) as Arvore;
    (alvo.cfg as Arvore).categoriasDespesa = ["A"];
    expect(diferencaDeEstados(atual, alvo)).toEqual({ "cfg/categoriasDespesa": ["A"] });
    (alvo.cfg as Arvore).categoriasDespesa = [];
    expect(diferencaDeEstados(atual, alvo)).toEqual({ "cfg/categoriasDespesa": null });
  });

  test("domínio que passa a vazio apaga cada registo, sem escrever o domínio inteiro", () => {
    const alvo = { ...structuredClone(atual), receitas: {} };
    expect(diferencaDeEstados(atual, alvo)).toEqual({ "receitas/r1": null, "receitas/r2": null });
  });

  test("um domínio que o alvo não traz fica intocado", () => {
    expect(diferencaDeEstados(atual, { receitas: {} })).toEqual({
      "receitas/r1": null,
      "receitas/r2": null,
    });
  });

  test("aplicar o resultado a `atual` dá `alvo`", () => {
    const alvo: Arvore = {
      receitas: { r2: { valor: 200, fonte: "Z" }, r9: { valor: 5, fonte: "N" } },
      despesasCorrentes: {},
      cfg: { categoriasDespesa: ["A", "B", "C"], orcamentos: {} },
      fundos: { f1: { nome: "Férias", atual: 0 } },
    };
    const patch = diferencaDeEstados(atual, alvo);
    expect(limpar(aplicar(atual, patch))).toEqual(limpar(alvo));
    // Idempotente: reaplicar não muda nada.
    expect(limpar(aplicar(aplicar(atual, patch), patch))).toEqual(limpar(alvo));
  });
});
