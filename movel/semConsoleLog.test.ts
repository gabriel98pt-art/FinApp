/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Teste estático (ao jeito do `acessibilidadeEstatica.test.ts`): `console.log` não entra no código da
// app, porque o que lá se escreve pode ser um valor da conta e fica no registo do aparelho.
// `console.warn` e `console.error` continuam permitidos: é por eles que os erros se veem.
// A guarda principal é a regra `no-console` do ESLint (`eslint.config.mjs`, corre no `npm run lint`);
// este teste fica como segunda rede para quem só corre o jest.
// Ficam de fora os testes, `scripts/` (ferramentas de linha de comandos), `dev/` (vitrine da variante
// dev) e as pastas geradas.

const RAIZ = __dirname;
const IGNORADAS = new Set(["node_modules", "ios", "android", "build", "dist", "scripts", "dev"]);

function ficheiros(): string[] {
  return readdirSync(RAIZ, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(tsx?|jsx?|mjs)$/.test(f) && !/\.(test|spec)\./.test(f))
    .filter((f) => !f.split(/[\\/]/).some((parte) => IGNORADAS.has(parte)));
}

/** Troca os comentários por espaços (mantendo as quebras de linha, para os números de linha não
 *  mudarem). O `//` de um endereço (`https://`) não conta como comentário. */
function semComentarios(codigo: string): string {
  const branquear = (m: string) => m.replace(/[^\n]/g, " ");
  return codigo.replace(/\/\*[\s\S]*?\*\//g, branquear).replace(/(^|[^:])\/\/[^\n]*/g, branquear);
}

/** Os usos de `console.log(` fora de comentários, como `ficheiro:linha`; apanha também
 *  `console` e `.log` em linhas diferentes. */
export function usosDeConsoleLog(ficheiro: string, codigo: string): string[] {
  const limpo = semComentarios(codigo);
  return [...limpo.matchAll(/\bconsole\s*\.\s*log\s*\(/g)].map(
    (m) => `${ficheiro}:${limpo.slice(0, m.index).split("\n").length}`,
  );
}

describe("sem console.log no código da app", () => {
  const todos = ficheiros();

  it("encontra o código (o teste não está a olhar para o vazio)", () => {
    expect(todos.length).toBeGreaterThan(100);
  });

  it("nenhum ficheiro da app usa console.log", () => {
    const usos = todos.flatMap((f) => usosDeConsoleLog(f, readFileSync(join(RAIZ, f), "utf8")));
    expect(usos).toEqual([]);
  });

  it("o leitor apanha o uso e deixa passar warn, error e comentários", () => {
    const amostra = [
      "console.log(x);",
      "  console . log (x)",
      "console.warn(x);",
      "console.error(x);",
      "// console.log(x)",
      "/**",
      " * console.log(x)",
      " */",
      "/* x */ console.log(x);",
      "console",
      "  .log(x);",
      "/* console.log(x)",
      "   console.log(x) */",
      'const u = "https://a.pt"; console.log(u);',
    ].join("\n");
    expect(usosDeConsoleLog("x.ts", amostra)).toEqual([
      "x.ts:1",
      "x.ts:2",
      "x.ts:9",
      "x.ts:10",
      "x.ts:14",
    ]);
  });
});
