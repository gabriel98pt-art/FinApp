/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Teste estático do design na nativa (ao jeito do `acessibilidadeEstatica.test.ts`): lê o código
// de `componentes/` e `ecras/`, fora dos testes, e fecha duas portas de `DESIGN.md`:
//  (a) nenhuma cor solta (`#abc`, `rgb(`, `rgba(`): as cores vêm do tema (`tema.ts`);
//  (b) nenhum `fontSize` fora da escala `letra.*` (um número, uma constante ou uma conta).
// Os cantos ficam de fora de propósito: os `borderRadius` numéricos são círculos (metade do lado) e
// um teste para eles seria mais regra do que proveito. Se aparecer um caso novo, ir ao tema; só
// entra aqui, com o porquê, o que o tema não pode dar.

const RAIZ = __dirname;
const PASTAS = ["componentes", "ecras"];

/** Cores soltas aceites, por ficheiro (basta o texto indicado aparecer na linha), com o porquê. */
const EXCECOES_DE_COR: Record<string, { texto: string; porque: string }> = {
  "componentes/base.ts": {
    texto: "rgba(",
    porque: "`comOpacidade` parte de uma cor do tema e devolve-a com opacidade (color-mix do CSS)",
  },
  "componentes/nomesAcessiveis.ts": {
    texto: '"#',
    porque: "tabela de nomes falados: os hex são as CHAVES da paleta da web, não cores desenhadas",
  },
};

/** `fontSize` fora de `letra.*` aceites, por ficheiro (o valor escrito, sem espaços), com o porquê. */
const EXCECOES_DE_LETRA: Record<string, { valores: string[]; porque: string }> = {
  "componentes/Segmentado.tsx": {
    valores: ["13"],
    porque: "13 nas pílulas e segmentados: exceção escrita em DESIGN.md",
  },
  "componentes/QuadroResumo.tsx": {
    valores: ["inteiro", "SIMBOLO"],
    porque: "o número grande do quadro acompanha a largura (e tem teto na letra do sistema)",
  },
  "componentes/CategoriaBolha.tsx": {
    valores: ["Math.round(tamanho*0.46)"],
    porque: "a inicial dentro de um círculo acompanha o tamanho do círculo",
  },
  "componentes/Avatar.tsx": {
    valores: ["Math.round(tamanho*0.4)"],
    porque: "as iniciais dentro de um círculo acompanham o tamanho do círculo",
  },
};

function ficheiros(pasta: string): string[] {
  return readdirSync(join(RAIZ, pasta), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.(test|spec)\./.test(f) && !/DeTeste\./.test(f))
    .map((f) => `${pasta}/${f}`);
}

/** O código sem comentários (os `//` de endereços ficam: o `:` antes protege-os). */
const semComentarios = (codigo: string) =>
  codigo.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const todos = PASTAS.flatMap(ficheiros).map((f) => ({
  f,
  linhas: semComentarios(readFileSync(join(RAIZ, f), "utf8")).split("\n"),
}));

const COR_SOLTA = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/;
const LETRA_DA_ESCALA = /^(letra\.\w+|[^?]+ \? letra\.\w+ : letra\.\w+)$/;

describe("design estático (componentes e ecrãs)", () => {
  it("encontra o código (o teste não está a olhar para o vazio)", () => {
    expect(todos.length).toBeGreaterThan(100);
  });

  it("nenhuma cor solta: as cores vêm do tema", () => {
    const soltas = todos.flatMap(({ f, linhas }) =>
      linhas.flatMap((l, i) => {
        if (!COR_SOLTA.test(l)) return [];
        const ok = EXCECOES_DE_COR[f];
        return ok && l.includes(ok.texto) ? [] : [`${f}:${i + 1}: ${l.trim()}`];
      }),
    );
    expect(soltas).toEqual([]);
  });

  it("todo o fontSize vem de letra.* (ou de uma exceção escrita)", () => {
    const fora = todos.flatMap(({ f, linhas }) =>
      linhas.flatMap((l, i) =>
        [...l.matchAll(/fontSize:\s*([^,}]+)/g)]
          .map((m) => (m[1] ?? "").trim())
          .filter((v) => !LETRA_DA_ESCALA.test(v))
          .filter((v) => !EXCECOES_DE_LETRA[f]?.valores.includes(v.replace(/\s/g, "")))
          .map((v) => `${f}:${i + 1}: fontSize ${v}`),
      ),
    );
    expect(fora).toEqual([]);
  });

  it("as exceções ainda existem (nenhuma ficou a mais)", () => {
    const codigo = (f: string) => todos.find((t) => t.f === f)?.linhas.join("\n") ?? "";
    for (const [f, e] of Object.entries(EXCECOES_DE_COR)) expect(codigo(f)).toContain(e.texto);
    for (const [f, e] of Object.entries(EXCECOES_DE_LETRA))
      for (const v of e.valores) {
        const achou = [...codigo(f).matchAll(/fontSize:\s*([^,}]+)/g)].some(
          (m) => (m[1] ?? "").replace(/\s/g, "") === v,
        );
        expect(achou).toBe(true);
      }
  });

  it("o leitor apanha o que deve (cor, rgb, número e conta; deixa a escala)", () => {
    expect(COR_SOLTA.test('color: "#ef4444"')).toBe(true);
    expect(COR_SOLTA.test("color: rgb(1, 2, 3)")).toBe(true);
    expect(COR_SOLTA.test("fundo: rgba(0,0,0,.5)")).toBe(true);
    expect(COR_SOLTA.test("color: tema.texto")).toBe(false);
    expect(LETRA_DA_ESCALA.test("letra.corpo")).toBe(true);
    expect(LETRA_DA_ESCALA.test("compacto ? letra.rotulo : letra.corpo")).toBe(true);
    expect(LETRA_DA_ESCALA.test("14")).toBe(false);
    expect(LETRA_DA_ESCALA.test("tamanho * 0.4")).toBe(false);
  });
});
