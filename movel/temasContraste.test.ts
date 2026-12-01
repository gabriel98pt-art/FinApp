// Contrastes dos 4 temas, em claro e escuro: os pares da tabela de `docs/planos/temas-da-app.md`
// (WCAG 2.2: letra 4,5:1; elementos gráficos e contorno do botão 3:1). As cores translúcidas
// compõem-se primeiro sobre o que têm por baixo. Tudo se mede sobre o fundo liso e sobre o centro de
// cada mancha (ao rolar, os cartões passam pelos cantos do ecrã) e conta o pior caso. Os selos
// (Pago, A pagar, Estourou) são a cor sobre o seu fundo suave, no cartão.
import { razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { comOpacidade } from "./componentes/base";
import { TEMAS, type Tema } from "./tema";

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

const casos = Object.entries(TEMAS).flatMap(([nome, par]) =>
  (["claro", "escuro"] as const).flatMap((modo) =>
    pares(par[modo]).map(([par2, minimo, valor]) => [nome, modo, par2, minimo, valor] as const),
  ),
);

describe("contraste dos 4 temas", () => {
  it("cobre os 4 temas nos 2 modos", () => {
    expect(new Set(casos.map(([nome, modo]) => `${nome} ${modo}`)).size).toBe(8);
  });

  it.each(casos)("%s %s: %s (mínimo %s)", (_nome, _modo, _par, minimo, valor) => {
    expect(valor).toBeGreaterThanOrEqual(minimo);
  });

  it("sabe ler e compor as cores do tema", () => {
    expect(compor("rgba(0, 0, 0, 0.5)", "#ffffff")).toBe("#808080");
    expect(compor("#123456", "#ffffff")).toBe("#123456");
    expect(() => lerCor("vermelho")).toThrow();
  });
});
