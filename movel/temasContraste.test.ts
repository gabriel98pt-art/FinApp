// Contrastes dos 12 temas (cada um claro OU escuro): os pares da tabela de `docs/planos/temas-da-app.md`
// (WCAG 2.2: letra 4,5:1; elementos gráficos e contorno do botão 3:1). As cores translúcidas
// compõem-se primeiro sobre o que têm por baixo. Tudo se mede sobre o fundo liso e sobre o centro de
// cada mancha (ao rolar, os cartões passam pelos cantos do ecrã) e conta o pior caso. Os selos
// (Pago, A pagar, Estourou) são a cor sobre o seu fundo suave, no cartão.
import { razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { comOpacidade } from "./componentes/base";
import { TEMAS, type Tema } from "./tema";
import type { NomeTema } from "./temaEscolhido";

type Rgba = [number, number, number, number];

function lerCor(cor: string): Rgba {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(cor);
  if (hex) return [...hex.slice(1, 4).map((h) => parseInt(h, 16)), 1] as Rgba;
  const rgba = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(cor);
  if (rgba) return rgba.slice(1, 5).map(Number) as Rgba;
  throw new Error(`Cor que o teste não sabe ler: ${cor}`);
}

/** `cima` pintada sobre `baixo` (opaca), em `#rrggbb`. */
function compor(cima: string, baixo: string): string {
  const [r, g, b, a] = lerCor(cima);
  const [r2, g2, b2] = lerCor(baixo);
  const canal = (c: number, c2: number) =>
    Math.round(c * a + c2 * (1 - a))
      .toString(16)
      .padStart(2, "0");
  return `#${canal(r, r2)}${canal(g, g2)}${canal(b, b2)}`;
}

/** O pior contraste de `cor` sobre cada um dos `fundos` (a cor translúcida compõe-se em cada um). */
const pior = (cor: string, fundos: string[]) =>
  Math.min(...fundos.map((f) => razaoContraste(compor(cor, f), f)));

/** Os pares da especificação, com o mínimo de cada um. */
function pares(t: Tema): [string, number, number][] {
  const fundos = [t.fundo, ...t.fundoMesh];
  const cartoes = fundos.map((f) => compor(t.vidro, f));
  /** A cor de letra sobre um fundo translúcido que está pousado no cartão. */
  const noCartao = (letraCor: string, fundo: string) =>
    Math.min(...cartoes.map((c) => razaoContraste(letraCor, compor(fundo, c))));
  return [
    ["Texto principal no fundo (pior mancha)", 4.5, pior(t.texto, fundos)],
    ["Texto principal no cartão", 4.5, pior(t.texto, cartoes)],
    ["Texto secundário no fundo (pior mancha)", 4.5, pior(t.textoSuave, fundos)],
    ["Texto secundário no cartão", 4.5, pior(t.textoSuave, cartoes)],
    [
      "Texto principal na superfície 3 (balão do Copiloto)",
      4.5,
      razaoContraste(t.texto, t.superficie3),
    ],
    [
      "Receita (nota de sucesso do Separar) na superfície 2",
      4.5,
      razaoContraste(t.verde, t.superficie2),
    ],
    [
      "Despesa (nota de erro do Separar) na superfície 2",
      4.5,
      razaoContraste(t.vermelho, t.superficie2),
    ],
    ["Texto secundário na superfície 2", 4.5, pior(t.textoSuave, [t.superficie2])],
    ["Letra do botão primário", 4.5, razaoContraste(t.sobreBotao, t.botao)],
    [
      "Botão primário (ou o seu contorno) contra o fundo",
      3,
      Math.max(
        pior(t.botao, fundos),
        t.contornoBotao === "transparent" ? 0 : pior(t.contornoBotao, fundos),
      ),
    ],
    [
      "Botão primário (ou o seu contorno) contra o cartão",
      3,
      Math.max(
        pior(t.botao, cartoes),
        t.contornoBotao === "transparent" ? 0 : pior(t.contornoBotao, cartoes),
      ),
    ],
    [
      "Botão secundário: letra no seu fundo",
      4.5,
      noCartao(t.destaqueTexto, comOpacidade(t.destaque, 0.14)),
    ],
    ["Botão neutro: letra no seu fundo", 4.5, razaoContraste(t.texto, t.superficie2)],
    [
      "Botão de apagar: letra no seu fundo",
      4.5,
      noCartao(t.vermelho, comOpacidade(t.vermelho, 0.12)),
    ],
    ["Destaque como texto no fundo", 4.5, pior(t.destaqueTexto, fundos)],
    ["Destaque como texto no cartão", 4.5, pior(t.destaqueTexto, cartoes)],
    ["Letra sobre o destaque", 4.5, razaoContraste(t.sobreDestaque, t.destaque)],
    ["Destaque (anel, barra) contra o cartão", 3, pior(t.acentoGrafico, cartoes)],
    ["Receita no cartão", 4.5, pior(t.verde, cartoes)],
    ["Selo Pago: receita no seu fundo suave", 4.5, noCartao(t.verde, t.suaveVerde)],
    ["Despesa no cartão", 4.5, pior(t.vermelho, cartoes)],
    ["Selo Estourou: despesa no seu fundo suave", 4.5, noCartao(t.vermelho, t.suaveVermelho)],
    ["Aviso no cartão", 4.5, pior(t.amarelo, cartoes)],
    ["Selo A pagar: aviso no seu fundo suave", 4.5, noCartao(t.amarelo, t.suaveAmarelo)],
    ["Roxo no cartão", 4.5, pior(t.roxo, cartoes)],
    [
      "Letra no cartão de destaque (as duas pontas)",
      4.5,
      Math.min(...t.degrade.map((d) => razaoContraste(t.sobreDegrade, d))),
    ],
    ["Ícone da aba ativa no círculo", 4.5, razaoContraste(t.sobreAbaAtiva, t.abaAtiva)],
    ["Círculo da aba ativa contra a barra", 3, razaoContraste(t.abaAtiva, t.vidroSolido)],
    [
      "Ícone de aba inativa (texto secundário) na barra",
      4.5,
      razaoContraste(t.textoSuave, t.vidroSolido),
    ],
  ];
}

const NOMES = Object.keys(TEMAS) as NomeTema[];
const casos = NOMES.flatMap((nome) =>
  pares(TEMAS[nome]).map(([par, minimo, valor]) => [nome, par, minimo, valor] as const),
);

describe("contraste dos 12 temas", () => {
  it("cobre os 12 temas, seis claros e seis escuros", () => {
    expect(new Set(casos.map(([nome]) => nome)).size).toBe(12);
    expect(NOMES.filter((n) => TEMAS[n].modo === "claro")).toHaveLength(6);
  });

  it.each(casos)("%s: %s (mínimo %s)", (_nome, _par, minimo, valor) => {
    expect(valor).toBeGreaterThanOrEqual(minimo);
  });

  it("sabe ler e compor as cores do tema", () => {
    expect(compor("rgba(0, 0, 0, 0.5)", "#ffffff")).toBe("#808080");
    expect(compor("#123456", "#ffffff")).toBe("#123456");
    expect(() => lerCor("vermelho")).toThrow();
  });
});

// Diferença real entre temas (remodelação de 01/12/2026, refeita a 02/12/2026 com o modo fixo).
/** Temas em que o acento é cinzento: ficam fora do teste de matiz do destaque. */
const NEUTROS: NomeTema[] = ["papel-e-tinta", "grafite"];
const MODOS = ["claro", "escuro"] as const;
const doModo = (modo: (typeof MODOS)[number]) => NOMES.filter((n) => TEMAS[n].modo === modo);

function matiz(cor: string): number {
  const [r, g, b] = lerCor(cor)
    .slice(0, 3)
    .map((c) => c / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

const distanciaAngular = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
const cartaoSobreFundo = (t: Tema) => compor(t.vidro, t.fundo);

describe("temas diferentes de verdade", () => {
  it("os fundos dos 12 temas nunca são iguais", () => {
    const fundos = NOMES.map((nome) => TEMAS[nome].fundo);
    expect(new Set(fundos).size).toBe(fundos.length);
  });

  it.each(NOMES)(
    "%s: uma mancha a pelo menos 1,12:1 do fundo (isento só nos temas neutros e lisos)",
    (nome) => {
      const t = TEMAS[nome];
      if (NEUTROS.includes(nome)) return;
      const melhor = Math.max(...t.fundoMesh.map((m) => razaoContraste(m, t.fundo)));
      expect(melhor).toBeGreaterThanOrEqual(1.12);
    },
  );

  it.each(NOMES)("%s: cartão a pelo menos 1,07:1 do fundo", (nome) => {
    const t = TEMAS[nome];
    expect(razaoContraste(cartaoSobreFundo(t), t.fundo)).toBeGreaterThanOrEqual(1.07);
  });

  it.each(NOMES)(
    "%s: verde e vermelho na faixa fixa de matiz e destaque a 32 graus de ambos",
    (nome) => {
      const t = TEMAS[nome];
      // Arredondados ao grau: é assim que o documento dá as faixas.
      const verde = Math.round(matiz(t.verde));
      const vermelho = Math.round(matiz(t.vermelho));
      expect(verde).toBeGreaterThanOrEqual(142);
      expect(verde).toBeLessThanOrEqual(172);
      expect(vermelho).toBeGreaterThanOrEqual(342);
      expect(vermelho).toBeLessThanOrEqual(350);
      if (NEUTROS.includes(nome)) return;
      const destaque = matiz(t.destaque);
      expect(Math.round(distanciaAngular(destaque, verde))).toBeGreaterThanOrEqual(32);
      expect(Math.round(distanciaAngular(destaque, vermelho))).toBeGreaterThanOrEqual(32);
    },
  );

  it("nenhum tema reutiliza as superfícies, as manchas ou o cartão de destaque de outro", () => {
    const temas = NOMES.map((nome) => TEMAS[nome]);
    const conjuntos = temas.map((t) => [t.superficie, t.superficie2, t.superficie3].join());
    expect(new Set(conjuntos).size).toBe(conjuntos.length);
    expect(new Set(temas).size).toBe(temas.length);
    // Nem as listas de dentro (manchas e cartão de destaque) são o mesmo objeto.
    expect(new Set(temas.map((t) => t.fundoMesh)).size).toBe(temas.length);
    expect(new Set(temas.map((t) => t.degrade)).size).toBe(temas.length);
  });

  it("só a Ameixa e a Lavanda trocam o roxo por azul (o roxo não se confunde com o acento)", () => {
    for (const nome of NOMES) {
      const h = matiz(TEMAS[nome].roxo);
      if (nome === "ameixa" || nome === "lavanda") {
        expect(h).toBeGreaterThanOrEqual(200);
        expect(h).toBeLessThanOrEqual(230);
      } else {
        expect(h).toBeGreaterThanOrEqual(250);
      }
    }
  });
});

/** Croma OKLCH (Björn Ottosson) de uma cor opaca em `#rrggbb`. */
function croma(cor: string): number {
  const lin = lerCor(cor)
    .slice(0, 3)
    .map((c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
  const [r, g, b] = lin;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return Math.hypot(a, bb);
}

/** OKLab (Ottosson) de uma cor opaca em `#rrggbb`. */
function oklab(cor: string): [number, number, number] {
  const [r, g, b] = lerCor(cor)
    .slice(0, 3)
    .map((c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Distância OKLab × 100 entre dois pontos. */
const distancia = (a: number[], b: number[]) =>
  100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** O fundo com as manchas: a média do fundo e das 3 manchas em OKLab (o que a vista vê no ecrã). */
function fundoComManchas(t: Tema): number[] {
  const labs = [t.fundo, ...t.fundoMesh].map(oklab);
  return [0, 1, 2].map((i) => labs.reduce((soma, x) => soma + x[i], 0) / labs.length);
}

/** Todos os pares de temas do mesmo modo (claro com claro, escuro com escuro). */
const paresDoModo = (modo: (typeof MODOS)[number]) =>
  doModo(modo).flatMap((a, i) =>
    doModo(modo)
      .slice(i + 1)
      .map((b) => [modo, a, b] as const),
  );

// Limiares de 02/12/2026 (`docs/planos/temas-12-modo-fixo.md`; mínimos medidos: 5,6 nos claros e 7,4
// nos escuros). Um tema que se aproxime de outro abaixo disto faz o teste falhar.
const MIN_FUNDO = { claro: 5.5, escuro: 7 } as const;
const MIN_SUPERFICIE2 = { claro: 3.5, escuro: 7 } as const;
// Com manchas o limiar é mais baixo: o Papel e tinta e o Grafite são lisos.
const MIN_COM_MANCHAS = { claro: 4.5, escuro: 3.5 } as const;

describe("distância visível entre temas do mesmo modo (OKLab x 100)", () => {
  const casosPares = MODOS.flatMap(paresDoModo);

  it("há 15 pares em cada modo", () => {
    expect(paresDoModo("claro")).toHaveLength(15);
    expect(paresDoModo("escuro")).toHaveLength(15);
  });

  it.each(casosPares)("%s: %s e %s têm fundos bem diferentes", (modo, a, b) => {
    const d = distancia(oklab(TEMAS[a].fundo), oklab(TEMAS[b].fundo));
    expect(d).toBeGreaterThanOrEqual(MIN_FUNDO[modo]);
  });

  it.each(casosPares)("%s: %s e %s têm fundo com manchas bem diferente", (modo, a, b) => {
    const d = distancia(fundoComManchas(TEMAS[a]), fundoComManchas(TEMAS[b]));
    expect(d).toBeGreaterThanOrEqual(MIN_COM_MANCHAS[modo]);
  });

  it.each(casosPares)("%s: %s e %s têm superfícies 2 diferentes", (modo, a, b) => {
    const d = distancia(oklab(TEMAS[a].superficie2), oklab(TEMAS[b].superficie2));
    expect(d).toBeGreaterThanOrEqual(MIN_SUPERFICIE2[modo]);
  });
});

describe("Papel e tinta e Grafite: neutros de verdade", () => {
  it("os neutros são o Papel e tinta (claro) e o Grafite (escuro)", () => {
    expect(NEUTROS).toEqual(["papel-e-tinta", "grafite"]);
    expect(TEMAS["papel-e-tinta"].modo).toBe("claro");
    expect(TEMAS.grafite.modo).toBe("escuro");
  });

  it.each(NEUTROS)("%s: fundo, superfícies, texto e acento com croma até 0,02", (nome) => {
    const t = TEMAS[nome];
    const neutros = [
      t.fundo,
      t.superficie,
      t.superficie2,
      t.superficie3,
      t.texto,
      t.textoSuave,
      t.destaque,
      t.vidro,
    ];
    for (const cor of neutros) expect(croma(cor)).toBeLessThanOrEqual(0.02);
  });
});
