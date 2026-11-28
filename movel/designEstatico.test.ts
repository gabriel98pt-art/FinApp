/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Teste estático do design na nativa (ao jeito do `acessibilidadeEstatica.test.ts`): lê o código
// de `componentes/` e `ecras/`, fora dos testes, e fecha duas portas de `DESIGN.md`:
//  (a) nenhuma cor solta (`#abc`, `rgb(`, `rgba(`, `hsl(`, ou um nome como `"red"` dentro de uma
//      propriedade `...Color`): as cores vêm do tema (`tema.ts`); `"transparent"` não é cor desenhada;
//  (b) nenhum `fontSize` fora da escala `letra.*` (um número, uma constante ou uma conta), escrito
//      na mesma linha, na seguinte ou abreviado (`{ fontSize }`, que esconde de onde vem o valor);
//  (c) nenhum número solto em `gap`, `padding*` e `margin*` (vêm de `espaco.*`; o 0 e um fator de
//      `* n` ou `/ n` sobre um token contam como token), nenhum `fontWeight` fora de `peso.*` e
//      nenhum tamanho de ícone escrito à mão (`size={16}`: vem de `icones.*`).
// Limite conhecido: o valor de uma propriedade lê-se até à primeira vírgula, por isso um nome de cor
// depois de uma vírgula dentro de uma chamada não se apanha.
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
  codigo: semComentarios(readFileSync(join(RAIZ, f), "utf8")),
}));

const COR_SOLTA = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\(/;
const NOMES_DE_COR =
  "aqua|black|blue|brown|coral|crimson|cyan|fuchsia|gold|gray|grey|green|indigo|lime|magenta|maroon|navy|olive|orange|pink|purple|red|salmon|silver|teal|tomato|violet|white|yellow";
/** Uma propriedade de cor (`color`, `backgroundColor`, `borderTopColor`, `tintColor`...) cujo valor
 *  traz um nome de cor entre aspas. Lê o valor até à vírgula, ao `}` ou ao fim da linha com `/>`. */
const PROPRIEDADE_DE_COR = /\b\w*[cC]olor\s*[:=]\s*\{?([^,}]*)/g;
const NOME_DE_COR = new RegExp(`["'\`](?:${NOMES_DE_COR})["'\`]`, "i");
const LETRA_DA_ESCALA = /^(letra\.\w+|[^?]+ \? letra\.\w+ : letra\.\w+)$/;
const FONTSIZE_COM_VALOR = /fontSize\s*:\s*([^,}]+)/g;
const FONTSIZE_ABREVIADO = /(?<![\w.])fontSize\s*(?=[,}])/g;

const ESPACO_COM_VALOR = /\b((?:gap|rowGap|columnGap|padding\w*|margin\w*))\s*:\s*([^,}]+)/g;
/** Um número que não é parte de um nome nem fator de uma conta com um token (`espaco.margem * 2`). */
const NUMERO_SOLTO = /(?<![\w.*/]\s*)(?<![\w.])\d+(?:\.\d+)?(?![\w.])/g;
const PESO_DO_TOKEN = /^(peso\.\w+|[^?]+ \? peso\.\w+ : peso\.\w+)$/;
const FONTWEIGHT_COM_VALOR = /fontWeight\s*:\s*([^,}]+)/g;
const TAMANHO_DE_ICONE_SOLTO = /\bsize(?:=\{|\s*:)\s*-?\d/g;

/** O número da linha (a partir de 1) onde começa o índice `i` do código. */
const linhaDe = (codigo: string, i: number) => codigo.slice(0, i).split("\n").length;

/** Cores soltas de um código: `[linha, texto]`. */
function coresSoltas(codigo: string): [number, string][] {
  const achadas: [number, string][] = [];
  codigo.split("\n").forEach((l, i) => {
    if (COR_SOLTA.test(l)) achadas.push([i + 1, l.trim()]);
  });
  for (const m of codigo.matchAll(PROPRIEDADE_DE_COR))
    if (NOME_DE_COR.test(m[1] ?? "")) achadas.push([linhaDe(codigo, m.index), m[0].trim()]);
  return achadas;
}

/** `fontSize` de um código fora da escala: `[linha, descrição]`, valor na mesma linha ou na seguinte. */
function letrasForaDaEscala(codigo: string, valoresAceites: string[] = []): [number, string][] {
  const fora: [number, string][] = [];
  for (const m of codigo.matchAll(FONTSIZE_COM_VALOR)) {
    const v = (m[1] ?? "").replace(/\s+/g, " ").trim();
    if (!LETRA_DA_ESCALA.test(v) && !valoresAceites.includes(v.replace(/\s/g, "")))
      fora.push([linhaDe(codigo, m.index), `fontSize ${v}`]);
  }
  for (const m of codigo.matchAll(FONTSIZE_ABREVIADO))
    fora.push([linhaDe(codigo, m.index), "fontSize abreviado (a origem do valor não se vê)"]);
  return fora;
}

/** Espaços, pesos e tamanhos de ícone fora dos tokens: `[linha, descrição]`. */
function foraDosTokens(codigo: string): [number, string][] {
  const fora: [number, string][] = [];
  for (const m of codigo.matchAll(ESPACO_COM_VALOR)) {
    const v = (m[2] ?? "").replace(/\s+/g, " ").trim();
    const soltos = [...v.matchAll(NUMERO_SOLTO)].filter((n) => Number(n[0]) !== 0);
    if (soltos.length > 0) fora.push([linhaDe(codigo, m.index), `${m[1]} ${v}`]);
  }
  for (const m of codigo.matchAll(FONTWEIGHT_COM_VALOR)) {
    const v = (m[1] ?? "").replace(/\s+/g, " ").trim();
    if (!PESO_DO_TOKEN.test(v)) fora.push([linhaDe(codigo, m.index), `fontWeight ${v}`]);
  }
  for (const m of codigo.matchAll(TAMANHO_DE_ICONE_SOLTO))
    fora.push([linhaDe(codigo, m.index), m[0].trim()]);
  return fora;
}

describe("design estático (componentes e ecrãs)", () => {
  it("encontra o código (o teste não está a olhar para o vazio)", () => {
    expect(todos.length).toBeGreaterThan(100);
  });

  it("nenhuma cor solta: as cores vêm do tema", () => {
    const soltas = todos.flatMap(({ f, codigo }) =>
      coresSoltas(codigo)
        .filter(([, l]) => !(EXCECOES_DE_COR[f] && l.includes(EXCECOES_DE_COR[f].texto)))
        .map(([n, l]) => `${f}:${n}: ${l}`),
    );
    expect(soltas).toEqual([]);
  });

  it("todo o fontSize vem de letra.* (ou de uma exceção escrita)", () => {
    const fora = todos.flatMap(({ f, codigo }) =>
      letrasForaDaEscala(codigo, EXCECOES_DE_LETRA[f]?.valores).map(([n, d]) => `${f}:${n}: ${d}`),
    );
    expect(fora).toEqual([]);
  });

  it("espaços, pesos e tamanhos de ícone só pelos tokens (espaco.*, peso.*, icones.*)", () => {
    const fora = todos.flatMap(({ f, codigo }) =>
      foraDosTokens(codigo).map(([n, d]) => `${f}:${n}: ${d}`),
    );
    expect(fora).toEqual([]);
  });

  it("o leitor de tokens apanha o número solto e deixa o token, o 0 e o fator", () => {
    expect(foraDosTokens("{ gap: 10 }")).toEqual([[1, "gap 10"]]);
    expect(foraDosTokens("{ paddingHorizontal:\n  12 }")).toHaveLength(1);
    expect(foraDosTokens("{ marginLeft: -8 }")).toHaveLength(1);
    expect(foraDosTokens("{ gap: letraGrande ? 2 : espaco.bloco }")).toHaveLength(1);
    expect(foraDosTokens("{ gap: espaco.medio + 2 }")).toHaveLength(1);
    expect(foraDosTokens('{ fontWeight: "700" }')).toHaveLength(1);
    expect(foraDosTokens("<Plus size={18} />")).toHaveLength(1);
    expect(foraDosTokens("createElement(I, { size: 17 })")).toHaveLength(1);
    expect(foraDosTokens("{ padding: 0, marginTop: espaco.fino }")).toEqual([]);
    expect(foraDosTokens("{ paddingVertical: c ? espaco.margem * 2 : espaco.margem * 2 }")).toEqual(
      [],
    );
    expect(foraDosTokens("{ fontWeight: ativa ? peso.medio : peso.normal }")).toEqual([]);
    expect(foraDosTokens("<Plus size={icones.medio} />")).toEqual([]);
  });

  it("as exceções ainda existem (nenhuma ficou a mais)", () => {
    const codigo = (f: string) => todos.find((t) => t.f === f)?.codigo ?? "";
    for (const [f, e] of Object.entries(EXCECOES_DE_COR)) expect(codigo(f)).toContain(e.texto);
    for (const [f, e] of Object.entries(EXCECOES_DE_LETRA))
      for (const v of e.valores) {
        const achou = [...codigo(f).matchAll(FONTSIZE_COM_VALOR)].some(
          (m) => (m[1] ?? "").replace(/\s/g, "") === v,
        );
        expect(achou).toBe(true);
      }
  });

  it("o leitor apanha o que deve (cor, rgb, número e conta; deixa a escala)", () => {
    expect(COR_SOLTA.test('color: "#ef4444"')).toBe(true);
    expect(COR_SOLTA.test("color: rgb(1, 2, 3)")).toBe(true);
    expect(COR_SOLTA.test("fundo: rgba(0,0,0,.5)")).toBe(true);
    expect(COR_SOLTA.test("fundo: hsl(10 50% 50%)")).toBe(true);
    expect(COR_SOLTA.test("color: tema.texto")).toBe(false);
    expect(LETRA_DA_ESCALA.test("letra.corpo")).toBe(true);
    expect(LETRA_DA_ESCALA.test("compacto ? letra.rotulo : letra.corpo")).toBe(true);
    expect(LETRA_DA_ESCALA.test("14")).toBe(false);
    expect(LETRA_DA_ESCALA.test("tamanho * 0.4")).toBe(false);
  });

  it("apanha a cor escrita por nome, só dentro de uma propriedade de cor", () => {
    expect(coresSoltas('<Icone color="red" />')).toHaveLength(1);
    expect(coresSoltas('estilo = { backgroundColor: "white" }')).toHaveLength(1);
    expect(coresSoltas('{ borderColor: ativo ? tema.destaque : "black" }')).toHaveLength(1);
    expect(coresSoltas('{ tintColor:\n  "Red" }')).toHaveLength(1);
    // Não é cor: uma etiqueta com o mesmo nome, o «transparent» e as cores do tema.
    expect(coresSoltas('const rotulo = "red"; <Texto>{"white"}</Texto>')).toHaveLength(0);
    expect(coresSoltas('{ backgroundColor: "transparent", color: tema.texto }')).toHaveLength(0);
  });

  it("apanha o fontSize com o valor na linha seguinte e o abreviado", () => {
    expect(letrasForaDaEscala("{ fontSize:\n  14 }")).toEqual([[1, "fontSize 14"]]);
    expect(letrasForaDaEscala("{ a: 1,\n fontSize:\n  letra.corpo }")).toEqual([]);
    expect(letrasForaDaEscala("{ fontSize: c\n ? letra.corpo\n : letra.rotulo }")).toEqual([]);
    expect(letrasForaDaEscala("const e = { fontSize };")).toHaveLength(1);
    expect(letrasForaDaEscala("const e = { fontSize, cor };")).toHaveLength(1);
    expect(letrasForaDaEscala("const e = { fontSize: 13 };", ["13"])).toEqual([]);
    // O que não é abreviado: uma propriedade de outro objeto e o acesso a um membro.
    expect(letrasForaDaEscala("const e = { tamanho, x: letra.fontSize };")).toEqual([]);
  });
});
