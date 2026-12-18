// Tokens de `src/styles/tokens.css` e `motion.css` em TS ("vidro + terracota"), mais os 12 temas de
// cores da nativa, cada um claro OU escuro por natureza (`docs/planos/temas-12-modo-fixo.md`). O fundo
// em mesh é desenhado por `FundoMesh`, a partir de `fundoMesh` (as manchas de `--fundo-mesh`).

import { useEffect, useMemo } from "react";
import { Appearance, useColorScheme, type TextStyle } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { TokenCorApp } from "@partilhado/types";
import { TOKENS_COR_APP } from "@partilhado/utils/dados/montarDefinicoes";
import { hexParaRgb, razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { demoLigado } from "./sessao/modoDemo";
import { useTemaEscolhidoStore, type NomeTema } from "./temaEscolhido";

/** Sombra no formato do RN (o `blur` do CSS passa a raio = blur / 2; sem spread). */
export interface Sombra {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
}

export interface Tema {
  /** Cada tema é claro OU escuro: o modo do aparelho e da barra de estado seguem este. */
  modo: "claro" | "escuro";
  /** `--bg` */
  fundo: string;
  /** Manchas de `--fundo-mesh` (canto de cima à esquerda, direita em cima, canto de baixo à direita). */
  fundoMesh: readonly [string, string, string];
  /** `--s1`, `--s2`, `--s3`: superfícies opacas. */
  superficie: string;
  superficie2: string;
  superficie3: string;
  /** `--txt` e `--mut`. */
  texto: string;
  textoSuave: string;
  /** `--brd` e `--linha`. */
  contorno: string;
  separador: string;
  /** `--blu` (terracota): preenchimentos, anéis e barras. `--blu-txt`: como texto. */
  destaque: string;
  destaqueTexto: string;
  /** `--on-blu`: tinta sobre um preenchimento `destaque`. */
  sobreDestaque: string;
  /** `--btn-bg` e `--btn-txt`: botão primário. */
  botao: string;
  sobreBotao: string;
  /** Só da nativa: contorno de 1 pt, por dentro, do botão primário. `transparent` onde o botão já
   *  se vê contra o fundo; só o Anel laranja claro o usa (o laranja dá 2,1:1 contra o papel). */
  contornoBotao: string;
  /** Só da nativa: o destaque quando é gráfico (anéis, barras, linhas). Igual a `destaque`, menos
   *  no Anel laranja claro e no Terracota claro, mais escuro para dar 3:1 contra o cartão. */
  acentoGrafico: string;
  verde: string;
  vermelho: string;
  amarelo: string;
  roxo: string;
  /** `--destaque-grad` (150 graus) e o texto sobre ele. */
  degrade: readonly [string, string];
  sobreDegrade: string;
  /** `--vidro-bg`, `--vidro-solido`, `--vidro-brd`. */
  vidro: string;
  vidroSolido: string;
  vidroContorno: string;
  /** `--soft-*` */
  suaveVerde: string;
  suaveVermelho: string;
  suaveAmarelo: string;
  /** `--aba-ativa-bg` e `--aba-ativa-txt`: o círculo da aba ativa na barra e o ícone sobre ele. */
  abaAtiva: string;
  sobreAbaAtiva: string;
  /** `--veu`: atrás de folhas e diálogos. */
  veu: string;
  sombraCartao: Sombra;
  /** `--destaque-sh`: a sombra do cartão terracota (igual em claro e escuro). */
  sombraDestaque: Sombra;
  /** Só da nativa (a web usa `--sh-vidro`): a sombra da barra de abas em duas camadas (contacto e larga), como `boxShadow`. */
  sombraBarra: string;
  /** Só da nativa: o brilho de 1 pt no topo do vidro da barra de abas (`inset 0 1px 0`). */
  vidroBrilho: string;
}

/** Os valores de um tema sem o modo: as bases de que os 12 temas finais partem. */
type SemModo = Omit<Tema, "modo">;

const sombra = (cor: string, y: number, blur: number, opacidade: number): Sombra => ({
  shadowColor: cor,
  shadowOffset: { width: 0, height: y },
  shadowOpacity: opacidade,
  shadowRadius: blur / 2,
  elevation: Math.round(blur / 5),
});

/** Só da nativa: opacidade das sombras coloridas (o cartão terracota e o «+» da barra), mais leve
 *  do que o 0,32 do `--destaque-sh` da web, para a cor não manchar o fundo. */
export const opacidadeSombraCor = 0.2;

/** Só da nativa: opacidade do vidro da barra de abas sobre o desfoque. Alta para o conteúdo que
 *  passa por trás não se ler meio cortado (era 0,9). */
export const opacidadeVidroBarra = 0.96;

/** Base do Terracota claro (o tema de sempre, igual à web); o tema final está mais abaixo. */
const baseTerracotaClaro: SemModo = {
  fundo: "#fbf3ea",
  fundoMesh: ["#ffe2c8", "#ffd3b0", "#f9d9bf"],
  superficie: "#fffaf5",
  superficie2: "#f4eadf",
  superficie3: "#e9dccb",
  texto: "#1c1712",
  textoSuave: "#64584e",
  contorno: "rgba(60, 40, 20, 0.12)",
  separador: "rgba(60, 40, 20, 0.1)",
  destaque: "#e8703a",
  // `--blu-txt` é um color-mix (65% de --blu sobre preto): 0,65 * (232, 112, 58).
  destaqueTexto: "#974926",
  sobreDestaque: "#1c1712",
  botao: "#b84718",
  sobreBotao: "#ffffff",
  contornoBotao: "transparent",
  // 3 % mais escuro que o destaque: 3:1 no cartão também sobre o centro das manchas.
  acentoGrafico: "#e16d38",
  verde: "#096b5e",
  vermelho: "#b11f4b",
  amarelo: "#7f520f",
  roxo: "#6d42c4",
  degrade: ["#c94e1a", "#b34314"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(255, 255, 255, 0.74)",
  vidroSolido: "#fffaf5",
  vidroContorno: "rgba(255, 255, 255, 0.75)",
  suaveVerde: "#ddf3ee",
  suaveVermelho: "#fbe3ea",
  suaveAmarelo: "#fbefd6",
  // Pílula ativa no tom terracota profundo da paleta: harmoniza com o «+» vibrante sem preto intruso.
  abaAtiva: "#b84718",
  sobreAbaAtiva: "#ffffff",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#783c1e", 10, 30, 0.1),
  sombraDestaque: sombra("#b34314", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(60, 40, 20, 0.1), 0 6px 24px rgba(120, 60, 30, 0.18)",
  vidroBrilho: "rgba(255, 255, 255, 0.9)",
};

/** Base do Terracota escuro. */
const baseTerracotaEscuro: SemModo = {
  fundo: "#15100c",
  fundoMesh: ["#3a2416", "#40220f", "#3a2215"],
  superficie: "#2a201a",
  superficie2: "#332820",
  superficie3: "#3e3128",
  texto: "#f6eee7",
  textoSuave: "#b9aa9d",
  contorno: "rgba(255, 235, 215, 0.1)",
  separador: "rgba(255, 235, 215, 0.09)",
  destaque: "#f0844f",
  destaqueTexto: "#f0844f",
  sobreDestaque: "#1a120d",
  botao: "#f0844f",
  sobreBotao: "#1a120d",
  contornoBotao: "transparent",
  acentoGrafico: "#f0844f",
  verde: "#3ccbb5",
  vermelho: "#fd7b97",
  amarelo: "#f2c14e",
  roxo: "#b08dfc",
  degrade: ["#c94e1a", "#b34314"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(48, 36, 29, 0.62)",
  vidroSolido: "#2a201a",
  vidroContorno: "rgba(255, 235, 215, 0.08)",
  suaveVerde: "rgba(60, 203, 181, 0.16)",
  suaveVermelho: "rgba(253, 123, 151, 0.16)",
  suaveAmarelo: "rgba(242, 193, 78, 0.16)",
  abaAtiva: "#f0844f",
  sobreAbaAtiva: "#1a120d",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#000000", 10, 30, 0.28),
  sombraDestaque: sombra("#b34314", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)",
  vidroBrilho: "rgba(255, 235, 215, 0.14)",
};

// A base do ícone (tinta `#0a1622`, papel `#f5f7fa`, verde e cor-de-rosa): só o Anel laranja a usa. Os outros
// temas têm base própria, sem partilhar objetos.
const friaClara = {
  superficie: "#ffffff",
  superficie2: "#eaeef3",
  superficie3: "#dce3ea",
  texto: "#0a1622",
  textoSuave: "#4d5c6c",
  contorno: "rgba(10, 22, 34, 0.12)",
  separador: "rgba(10, 22, 34, 0.1)",
  contornoBotao: "transparent",
  verde: "#12753a",
  vermelho: "#c2213f",
  amarelo: "#7a5200",
  roxo: "#6d42c4",
  sobreDegrade: "#ffffff",
  vidroSolido: "#ffffff",
  suaveVerde: "#dcf5e6",
  suaveVermelho: "#fce4e9",
  suaveAmarelo: "#fbefd6",
  abaAtiva: "#0a1622",
  sobreAbaAtiva: "#ffffff",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraBarra: "0 1px 2px rgba(10, 22, 34, 0.1), 0 6px 24px rgba(10, 22, 34, 0.16)",
  vidroBrilho: "rgba(255, 255, 255, 0.9)",
} as const satisfies Partial<Tema>;

const friaEscura = {
  superficie: "#142232",
  superficie2: "#1b2c3f",
  superficie3: "#24384d",
  texto: "#f5f7fa",
  textoSuave: "#9aaabb",
  contorno: "rgba(214, 230, 250, 0.12)",
  separador: "rgba(214, 230, 250, 0.1)",
  contornoBotao: "transparent",
  verde: "#4bde80",
  vermelho: "#fc7188",
  amarelo: "#f2c14e",
  roxo: "#b08dfc",
  sobreDegrade: "#ffffff",
  vidroSolido: "#142232",
  suaveVerde: "rgba(75, 222, 128, 0.16)",
  suaveVermelho: "rgba(252, 113, 136, 0.16)",
  suaveAmarelo: "rgba(242, 193, 78, 0.16)",
  abaAtiva: "#f5f7fa",
  sobreAbaAtiva: "#0a1622",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#000000", 10, 30, 0.28),
  sombraBarra: "0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)",
  vidroBrilho: "rgba(214, 230, 250, 0.14)",
} as const satisfies Partial<Tema>;

/** Noite azul: fria, calma e exata. Fundo e manchas azuis a sério (claro: céu de manhã; escuro:
 *  azul-marinho profundo), cartões de vidro frio, botão no acento. Base própria: não herda de ninguém. */
const noiteAzulClaro: SemModo = {
  fundo: "#c5dafc",
  fundoMesh: ["#afcafb", "#e3eefa", "#bfcefb"],
  superficie: "#f4f9ff",
  superficie2: "#cee2fb",
  superficie3: "#bed3f1",
  texto: "#0b1730",
  textoSuave: "#44546e",
  contorno: "rgba(11, 23, 48, 0.12)",
  separador: "rgba(11, 23, 48, 0.1)",
  destaque: "#1c64c8",
  destaqueTexto: "#154d9e",
  sobreDestaque: "#ffffff",
  botao: "#1c64c8",
  sobreBotao: "#ffffff",
  contornoBotao: "transparent",
  acentoGrafico: "#1c64c8",
  verde: "#12753a",
  vermelho: "#b91d3a",
  amarelo: "#7a5200",
  roxo: "#6d42c4",
  degrade: ["#1752a4", "#14468c"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(255, 255, 255, 0.74)",
  vidroSolido: "#f4f9ff",
  vidroContorno: "rgba(255, 255, 255, 0.75)",
  suaveVerde: "#dcf5e6",
  suaveVermelho: "#fce4e9",
  suaveAmarelo: "#fbefd6",
  abaAtiva: "#1752a4",
  sobreAbaAtiva: "#ffffff",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#0b1730", 10, 30, 0.1),
  sombraDestaque: sombra("#14468c", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(11, 23, 48, 0.1), 0 6px 24px rgba(11, 23, 48, 0.16)",
  vidroBrilho: "rgba(255, 255, 255, 0.9)",
};

const noiteAzulEscuro: SemModo = {
  fundo: "#020728",
  fundoMesh: ["#0f2a5f", "#00204b", "#172259"],
  superficie: "#081538",
  superficie2: "#132349",
  superficie3: "#1e305b",
  texto: "#f2f6ff",
  textoSuave: "#9db0d4",
  contorno: "rgba(190, 210, 250, 0.12)",
  separador: "rgba(190, 210, 250, 0.1)",
  destaque: "#60a6fc",
  destaqueTexto: "#7fb8fd",
  sobreDestaque: "#020728",
  botao: "#60a6fc",
  sobreBotao: "#020728",
  contornoBotao: "transparent",
  acentoGrafico: "#60a6fc",
  verde: "#4bde80",
  vermelho: "#fc889b",
  amarelo: "#f2c14e",
  roxo: "#b08dfc",
  degrade: ["#1752a4", "#14468c"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(19, 35, 73, 0.62)",
  vidroSolido: "#081538",
  vidroContorno: "rgba(190, 210, 250, 0.1)",
  suaveVerde: "rgba(75, 222, 128, 0.16)",
  suaveVermelho: "rgba(252, 113, 136, 0.16)",
  suaveAmarelo: "rgba(242, 193, 78, 0.16)",
  abaAtiva: "#60a6fc",
  sobreAbaAtiva: "#020728",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#000000", 10, 30, 0.28),
  sombraDestaque: sombra("#14468c", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)",
  vidroBrilho: "rgba(190, 210, 250, 0.14)",
};

/** Anel laranja (o de omissão): o laranja do anel sobre o azul-marinho e o papel do ícone. Cartões
 *  sólidos (`vidro` opaco), manchas muito leves das três cores do anel; botão no acento. */
const anelLaranjaClaro: SemModo = {
  ...friaClara,
  fundo: "#f5f7fa",
  fundoMesh: ["#ffd9b8", "#cfe0fb", "#cdeedd"],
  destaque: "#fa933c",
  destaqueTexto: "#984a08",
  sobreDestaque: "#0a1622",
  botao: "#b4570a",
  sobreBotao: "#ffffff",
  contornoBotao: "transparent",
  // O laranja do ícone dá 2,2:1 no cartão branco; nos gráficos usa-se este, com 3,2:1.
  acentoGrafico: "#de6f0a",
  // O laranja escuro do ícone, cor única: letra branca a 4,9:1.
  degrade: ["#b4570a", "#b4570a"],
  abaAtiva: "#b4570a",
  sobreAbaAtiva: "#ffffff",
  vidro: "#ffffff",
  vidroContorno: "#dde3ea",
  sombraCartao: sombra("#0a1622", 6, 18, 0.07),
  sombraDestaque: sombra("#b4570a", 12, 30, opacidadeSombraCor),
};

const anelLaranjaEscuro: SemModo = {
  ...friaEscura,
  fundo: "#0a1622",
  fundoMesh: ["#352214", "#133250", "#0f3629"],
  destaque: "#fa933c",
  destaqueTexto: "#fa933c",
  sobreDestaque: "#0a1622",
  botao: "#fa933c",
  sobreBotao: "#0a1622",
  acentoGrafico: "#fa933c",
  // O laranja escuro do ícone, cor única: letra branca a 4,9:1.
  degrade: ["#b4570a", "#b4570a"],
  abaAtiva: "#fa933c",
  sobreAbaAtiva: "#0a1622",
  vidro: "#142232",
  vidroContorno: "#24364a",
  sombraDestaque: sombra("#b4570a", 12, 30, opacidadeSombraCor),
};

/** Papel e tinta: neutro de verdade, liso e sóbrio como um extrato. Claro: marfim-cinza; escuro:
 *  carvão. Superfícies e texto com croma muito baixa (OKLCH 0,005 a 0,02), contorno fino, cartões
 *  sólidos sem sombra, SEM manchas (as três são o próprio fundo) e acento neutro-escuro. O topo e a barra
 *  mantêm o vidro. Base própria: não herda de ninguém. */
const papelETintaClaro: SemModo = {
  fundo: "#dad9d2",
  fundoMesh: ["#dad9d2", "#dad9d2", "#dad9d2"],
  superficie: "#f8f7f2",
  superficie2: "#dddcd8",
  superficie3: "#cdccc6",
  texto: "#181817",
  textoSuave: "#58574f",
  contorno: "rgba(24, 24, 23, 0.1)",
  separador: "rgba(24, 24, 23, 0.08)",
  destaque: "#181817",
  destaqueTexto: "#181817",
  sobreDestaque: "#dad9d2",
  botao: "#181817",
  sobreBotao: "#dad9d2",
  contornoBotao: "transparent",
  acentoGrafico: "#181817",
  verde: "#12753a",
  vermelho: "#b91d3a",
  amarelo: "#7a5200",
  roxo: "#6d42c4",
  degrade: ["#2c2c2a", "#181817"],
  sobreDegrade: "#ffffff",
  vidro: "#f8f7f2",
  vidroSolido: "#f8f7f2",
  vidroContorno: "#cdccc6",
  suaveVerde: "#dcf5e6",
  suaveVermelho: "#fce4e9",
  suaveAmarelo: "#fbefd6",
  abaAtiva: "#181817",
  sobreAbaAtiva: "#ffffff",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#181817", 0, 0, 0),
  sombraDestaque: sombra("#181817", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(24, 24, 23, 0.1), 0 6px 24px rgba(24, 24, 23, 0.16)",
  vidroBrilho: "rgba(255, 255, 255, 0.9)",
};

const papelETintaEscuro: SemModo = {
  fundo: "#292a2b",
  fundoMesh: ["#292a2b", "#292a2b", "#292a2b"],
  superficie: "#343637",
  superficie2: "#3f4142",
  superficie3: "#4b4d4f",
  texto: "#f1f0ee",
  textoSuave: "#b3b2ae",
  contorno: "rgba(240, 238, 232, 0.1)",
  separador: "rgba(240, 238, 232, 0.08)",
  destaque: "#f1f0ee",
  destaqueTexto: "#f1f0ee",
  sobreDestaque: "#292a2b",
  botao: "#f1f0ee",
  sobreBotao: "#292a2b",
  contornoBotao: "transparent",
  acentoGrafico: "#f1f0ee",
  verde: "#4bde80",
  vermelho: "#fe9aab",
  amarelo: "#f2c14e",
  roxo: "#b08dfc",
  degrade: ["#2e2f31", "#242526"],
  sobreDegrade: "#ffffff",
  vidro: "#343637",
  vidroSolido: "#343637",
  vidroContorno: "#4b4d4f",
  suaveVerde: "rgba(75, 222, 128, 0.16)",
  suaveVermelho: "rgba(252, 113, 136, 0.16)",
  suaveAmarelo: "rgba(242, 193, 78, 0.16)",
  abaAtiva: "#f1f0ee",
  sobreAbaAtiva: "#292a2b",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#000000", 0, 0, 0),
  sombraDestaque: sombra("#242526", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)",
  vidroBrilho: "rgba(240, 238, 232, 0.14)",
};

/** Ameixa: violeta calmo, claro de lavanda e escuro de ameixa. O `roxo` passa a azul só aqui, para não
 *  se confundir com o acento (é a cor das despesas fixas no calendário). Base própria. */
const ameixaClaro: SemModo = {
  fundo: "#f1dffe",
  fundoMesh: ["#e1c4f3", "#f6ecf9", "#ddd1fc"],
  superficie: "#fcf9fe",
  superficie2: "#e9daf6",
  superficie3: "#deccec",
  texto: "#1c1230",
  textoSuave: "#5a4d70",
  contorno: "rgba(28, 18, 48, 0.12)",
  separador: "rgba(28, 18, 48, 0.1)",
  destaque: "#6d3fc4",
  destaqueTexto: "#5b31ab",
  sobreDestaque: "#ffffff",
  botao: "#6d3fc4",
  sobreBotao: "#ffffff",
  contornoBotao: "transparent",
  acentoGrafico: "#6d3fc4",
  verde: "#12753a",
  vermelho: "#b91d3a",
  amarelo: "#7a5200",
  roxo: "#1c5fc0",
  degrade: ["#5a2fa8", "#4a2590"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(255, 255, 255, 0.74)",
  vidroSolido: "#fcf9fe",
  vidroContorno: "rgba(255, 255, 255, 0.75)",
  suaveVerde: "#dcf5e6",
  suaveVermelho: "#fce4e9",
  suaveAmarelo: "#fbefd6",
  abaAtiva: "#5a2fa8",
  sobreAbaAtiva: "#ffffff",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#1c1230", 10, 30, 0.1),
  sombraDestaque: sombra("#4a2590", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(28, 18, 48, 0.1), 0 6px 24px rgba(28, 18, 48, 0.16)",
  vidroBrilho: "rgba(255, 255, 255, 0.9)",
};

const ameixaEscuro: SemModo = {
  fundo: "#1e0b2c",
  fundoMesh: ["#42255e", "#451749", "#261d57"],
  superficie: "#2a1839",
  superficie2: "#38224a",
  superficie3: "#472d5c",
  texto: "#f6f0ff",
  textoSuave: "#b3a3cf",
  contorno: "rgba(220, 200, 250, 0.12)",
  separador: "rgba(220, 200, 250, 0.1)",
  destaque: "#b99bfd",
  destaqueTexto: "#c4abfd",
  sobreDestaque: "#1e0b2c",
  botao: "#b99bfd",
  sobreBotao: "#1e0b2c",
  contornoBotao: "transparent",
  acentoGrafico: "#b99bfd",
  verde: "#4bde80",
  vermelho: "#fc889b",
  amarelo: "#f2c14e",
  roxo: "#60a6fc",
  degrade: ["#5a2fa8", "#4a2590"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(56, 34, 74, 0.62)",
  vidroSolido: "#2a1839",
  vidroContorno: "rgba(220, 200, 250, 0.1)",
  suaveVerde: "rgba(75, 222, 128, 0.16)",
  suaveVermelho: "rgba(252, 113, 136, 0.16)",
  suaveAmarelo: "rgba(242, 193, 78, 0.16)",
  abaAtiva: "#b99bfd",
  sobreAbaAtiva: "#1e0b2c",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#000000", 10, 30, 0.28),
  sombraDestaque: sombra("#4a2590", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)",
  vidroBrilho: "rgba(220, 200, 250, 0.14)",
};

/** Petróleo: azul-esverdeado calmo (matiz perto de 200 graus). O acento fica a 45 graus ou mais do verde
 *  do dinheiro, para a receita não se confundir com ele. Cartões de vidro frio. Base própria. */
const petroleoClaro: SemModo = {
  fundo: "#c3f2f4",
  fundoMesh: ["#99dfe5", "#e3f6f6", "#aee6f4"],
  superficie: "#f3fcfd",
  superficie2: "#c5eced",
  superficie3: "#b2e0e2",
  texto: "#0a1f26",
  textoSuave: "#3b5760",
  contorno: "rgba(10, 31, 38, 0.12)",
  separador: "rgba(10, 31, 38, 0.1)",
  destaque: "#0b6f8a",
  destaqueTexto: "#095a70",
  sobreDestaque: "#ffffff",
  botao: "#0b6f8a",
  sobreBotao: "#ffffff",
  contornoBotao: "transparent",
  acentoGrafico: "#0b6f8a",
  verde: "#12753a",
  vermelho: "#b91d3a",
  amarelo: "#7a5200",
  roxo: "#6d42c4",
  degrade: ["#0a5d75", "#084b5f"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(255, 255, 255, 0.74)",
  vidroSolido: "#f3fcfd",
  vidroContorno: "rgba(255, 255, 255, 0.75)",
  suaveVerde: "#dcf5e6",
  suaveVermelho: "#fce4e9",
  suaveAmarelo: "#fbefd6",
  abaAtiva: "#0a5d75",
  sobreAbaAtiva: "#ffffff",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#0a1f26", 10, 30, 0.1),
  sombraDestaque: sombra("#084b5f", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(10, 31, 38, 0.1), 0 6px 24px rgba(10, 31, 38, 0.16)",
  vidroBrilho: "rgba(255, 255, 255, 0.9)",
};

const petroleoEscuro: SemModo = {
  fundo: "#002428",
  fundoMesh: ["#0c3d42", "#023536", "#083740"],
  superficie: "#053035",
  superficie2: "#0e3e43",
  superficie3: "#174c52",
  texto: "#eefafc",
  textoSuave: "#9bbcc4",
  contorno: "rgba(190, 235, 245, 0.12)",
  separador: "rgba(190, 235, 245, 0.1)",
  destaque: "#4cc6e3",
  destaqueTexto: "#6fd2e9",
  sobreDestaque: "#002428",
  botao: "#4cc6e3",
  sobreBotao: "#002428",
  contornoBotao: "transparent",
  acentoGrafico: "#4cc6e3",
  verde: "#4bde80",
  vermelho: "#fd96a8",
  amarelo: "#f2c14e",
  roxo: "#b08dfc",
  degrade: ["#0a5d75", "#084b5f"],
  sobreDegrade: "#ffffff",
  vidro: "rgba(14, 62, 67, 0.62)",
  vidroSolido: "#053035",
  vidroContorno: "rgba(190, 235, 245, 0.1)",
  suaveVerde: "rgba(75, 222, 128, 0.16)",
  suaveVermelho: "rgba(252, 113, 136, 0.16)",
  suaveAmarelo: "rgba(242, 193, 78, 0.16)",
  abaAtiva: "#4cc6e3",
  sobreAbaAtiva: "#002428",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#000000", 10, 30, 0.28),
  sombraDestaque: sombra("#084b5f", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)",
  vidroBrilho: "rgba(190, 235, 245, 0.14)",
};

// Os 12 temas. Cada um parte de uma das bases de cima e muda só o que o documento
// `docs/planos/temas-12-modo-fixo.md` lista; o resto herda da base.

/** Pêssego quente. T2b (decidido a 02/12/2026, o Gabriel ainda confirma): o fundo passa de `#fbf3ea`
 *  para `#f8dabd`. ATENÇÃO: isto não se reverte trocando só este valor. O `terracota` mudou junto o
 *  `fundoMesh`, a `superficie2`, a `superficie3`, o `destaqueTexto` e o `acentoGrafico` (valores de
 *  `docs/planos/temas-12-modo-fixo.md`); reverter exige repor todos pelo valor do commit anterior
 *  (`baseTerracotaClaro` abaixo tem os de antes) e o vizinho afasta-se, pelo piso de distância. */
const FUNDO_TERRACOTA_CLARO = "#f8dabd";

const terracota: Tema = {
  ...baseTerracotaClaro,
  modo: "claro",
  fundo: FUNDO_TERRACOTA_CLARO,
  fundoMesh: ["#ffcfa8", "#ffc79c", "#f5ccaa"],
  superficie2: "#f2d9bf",
  superficie3: "#e8cbae",
  destaqueTexto: "#8c4322",
  acentoGrafico: "#d8642f",
};

const terracotaEscura: Tema = {
  ...baseTerracotaEscuro,
  modo: "escuro",
  fundo: "#2d170c",
  fundoMesh: ["#56301a", "#5e2f10", "#522c18"],
  superficie: "#33241b",
  superficie2: "#3d2c22",
  superficie3: "#48362b",
  vidro: "rgba(62, 45, 35, 0.62)",
  vidroSolido: "#33241b",
  destaqueTexto: "#f7a274",
  vermelho: "#ff9cb0",
};

const anelClaro: Tema = { ...anelLaranjaClaro, modo: "claro" };

// Só as manchas sobem: o fundo continua o do ecrã de arranque.
const anelLaranja: Tema = {
  ...anelLaranjaEscuro,
  modo: "escuro",
  fundoMesh: ["#4a2c14", "#143a66", "#0f3629"],
};

// O verde do documento (`#12753a`) dava 4,38:1 sobre a superfície 2 (mínimo 4,5): o mínimo que passa.
const ceu: Tema = { ...noiteAzulClaro, modo: "claro", verde: "#127239" };

const noiteAzul: Tema = {
  ...noiteAzulEscuro,
  modo: "escuro",
  fundo: "#0b1f5e",
  fundoMesh: ["#16399a", "#0a2f80", "#2a2f93"],
  superficie: "#13296d",
  superficie2: "#1b337c",
  superficie3: "#263f8c",
  vidro: "rgba(30, 54, 128, 0.62)",
  vidroSolido: "#13296d",
  textoSuave: "#b3c3e6",
  destaqueTexto: "#9cc8fe",
  sobreDestaque: "#0b1f5e",
  sobreBotao: "#0b1f5e",
  abaAtiva: "#60a6fc",
  sobreAbaAtiva: "#0b1f5e",
  vermelho: "#ffa3b3",
  roxo: "#c3aaff",
};

const papelETinta: Tema = {
  ...papelETintaClaro,
  modo: "claro",
  fundo: "#d0cfc8",
  fundoMesh: ["#d0cfc8", "#d0cfc8", "#d0cfc8"],
  superficie: "#f8f7f2",
  superficie2: "#dddcd8",
  superficie3: "#cdccc6",
  vidro: "#f8f7f2",
  textoSuave: "#504f48",
  contorno: "rgba(24, 24, 23, 0.1)",
  sobreDestaque: "#f8f7f2",
  sobreBotao: "#f8f7f2",
  // O verde do documento dava 4,21:1 sobre a superfície 2: o mínimo que passa.
  verde: "#117038",
};

const grafite: Tema = {
  ...papelETintaEscuro,
  modo: "escuro",
  fundo: "#333435",
  fundoMesh: ["#333435", "#333435", "#333435"],
  superficie: "#3e4041",
  superficie2: "#494b4d",
  superficie3: "#555759",
  vidro: "#3e4041",
  vidroSolido: "#3e4041",
  vidroContorno: "#555759",
  textoSuave: "#c4c3bf",
  sobreDestaque: "#333435",
  sobreBotao: "#333435",
  sobreAbaAtiva: "#333435",
  verde: "#6ee69a",
  vermelho: "#ffa9b7",
  amarelo: "#f5cb62",
  roxo: "#c3aaff",
};

const menta: Tema = {
  ...petroleoClaro,
  modo: "claro",
  fundo: "#bfeed6",
  fundoMesh: ["#98dfc0", "#e2f7eb", "#aee8d8"],
  superficie: "#f4fcf8",
  superficie2: "#c5ead8",
  superficie3: "#b1dec9",
  vidroSolido: "#f4fcf8",
  texto: "#0b211c",
  textoSuave: "#39584f",
  // O verde do documento dava 4,44:1 sobre a superfície 2: o mínimo que passa.
  verde: "#12743a",
};

const lavanda: Tema = {
  ...ameixaClaro,
  modo: "claro",
  fundo: "#efd3f6",
  fundoMesh: ["#e2b6ee", "#f7e8f9", "#dcc6fa"],
  superficie2: "#e7cdef",
  superficie3: "#dbbfe4",
  textoSuave: "#55486b",
  // O verde e o vermelho do documento davam 3,96:1 e 4,36:1 sobre a superfície 2: o mínimo que passa.
  verde: "#116b35",
  vermelho: "#b51c39",
};

const petroleo: Tema = {
  ...petroleoEscuro,
  modo: "escuro",
  fundo: "#002b31",
  fundoMesh: ["#08464c", "#003f3f", "#073d4c"],
  superficie: "#04363b",
  superficie2: "#0c4348",
  superficie3: "#165156",
  vidro: "rgba(12, 67, 72, 0.62)",
  vidroSolido: "#04363b",
  textoSuave: "#a9c9d0",
  destaqueTexto: "#8fe0f2",
  sobreDestaque: "#002b31",
  sobreBotao: "#002b31",
  abaAtiva: "#4cc6e3",
  sobreAbaAtiva: "#002b31",
  verde: "#7dedaa",
  vermelho: "#ffb3c0",
  amarelo: "#f7d070",
  roxo: "#cbb5ff",
};

const ameixa: Tema = {
  ...ameixaEscuro,
  modo: "escuro",
  fundo: "#2c0f40",
  fundoMesh: ["#552c78", "#5a1c5e", "#33266f"],
  superficie: "#38194d",
  superficie2: "#46255d",
  superficie3: "#55316e",
  vidro: "rgba(70, 37, 93, 0.62)",
  vidroSolido: "#38194d",
  textoSuave: "#c0b0db",
  sobreDestaque: "#2c0f40",
  sobreBotao: "#2c0f40",
  abaAtiva: "#b99bfd",
  sobreAbaAtiva: "#2c0f40",
  vermelho: "#ffa0b2",
};

/** Os 12 temas, pela ordem de Definições: primeiro os claros, depois os escuros. */
export const TEMAS: Record<NomeTema, Tema> = {
  "anel-claro": anelClaro,
  terracota,
  ceu,
  "papel-e-tinta": papelETinta,
  menta,
  lavanda,
  "anel-laranja": anelLaranja,
  "terracota-escura": terracotaEscura,
  "noite-azul": noiteAzul,
  grafite,
  petroleo,
  ameixa,
};

/** O Terracota claro e o escuro: os dois que aceitam as Cores do aplicativo (`cfg.coresApp`). */
export const claro = TEMAS.terracota;
export const escuro = TEMAS["terracota-escura"];

/** Escala própria da nativa, à medida do iPhone: texto corrente de listas/botões `titulo` 15,
 *  texto corrido `corpo` 14, rótulos/metadados `rotulo` 12, títulos de cartão `cabecalho` 17 e
 *  `destaque` 20. `micro` fica em 11 (aba e selos de tamanho fixo). */
export const letra = {
  micro: 11,
  rotulo: 12,
  corpo: 14,
  titulo: 15,
  cabecalho: 17,
  destaque: 20,
  /** Largetitle (34, negrito) do título de página e 2,5rem do número de `CampoValorDestaque`:
   *  os dois tamanhos que o CSS usa fora da escala de 6. */
  pagina: 34,
  numero: 40,
  /** O saldo de uma meta em Planear (o quadro de resumo usa `destaque` para um nome e `pagina`
   *  para o número). */
  valorTexto: 28,
} as const;

/** Espaçamentos que o CSS repete: margem lateral da página (16), espaço entre secções
 *  (16 no telemóvel), entre linhas de um bloco (8 e 12). */
export const espaco = {
  /** Entre o título e a segunda linha de uma linha de lista; entre opções coladas de uma folha. */
  fino: 2,
  pequeno: 4,
  /** Entre o rótulo de um campo e o campo (os seletores e a descrição do registo); espaço curto
   *  entre peças pequenas da mesma linha. */
  rotulo: 6,
  medio: 8,
  bloco: 12,
  margem: 16,
  secao: 24,
  /** Margem lateral de um selo (Pago, A pagar...). */
  selo: 10,
  /** Margem de cima e de baixo do balão de uma resposta do Copiloto. */
  balao: 10,
} as const;

/** Entrelinha do texto corrido: 1,5 vezes o corpo de 14, e a do `titulo` de 17 (as perguntas e as
 *  respostas do Copiloto, que quebram em várias linhas e levam negrito no meio). */
export const entrelinha = { corpo: 21, titulo: 24 } as const;

/** Larguras de referência. `campoComBotao`: o campo de texto com um botão ao lado ocupa pelo menos
 *  isto; com letra grande o botão passa para a linha de baixo em vez de o esmagar. */
export const largura = { campoComBotao: 180 } as const;

/** Alturas mínimas de linha (a de toque nunca fica abaixo de `alvo`; a compacta é só de leitura). */
export const altura = {
  /** Linha de lista com ícone e duas linhas de texto. */
  linhaLista: 56,
  /** Linha só de leitura (um pagamento dentro da folha de uma fatura). */
  linhaCompacta: 32,
  /** Pílula de sugestão: cresce com a letra grande (o alvo de 44 completa-se com `hitSlop`). */
  pilula: 32,
  /** Barras de progresso: fina (as linhas de uma lista) e normal (um quadro). */
  barraFina: 4,
  barra: 8,
  /** Cabeçalho de um dia no extrato (só de leitura: o total do dia). */
  cabecalhoDia: 24,
  /** Caixa de texto para colar um extrato: mínima e máxima (depois rola). */
  areaTexto: 140,
  areaTextoMax: 260,
  /** O ícone da app no ecrã de entrada: grande no modo inicial, pequeno nos outros e com letra grande. */
  iconeEntrada: 96,
  iconeEntradaPequeno: 56,
} as const;

/** Pesos de letra (a web usa 600, 700 e 800). Teto 700: o `extra` (800) é só do número grande de
 *  `CampoValorDestaque`. */
export const peso = {
  /** Texto corrido sem ênfase (o que não está escolhido num seletor). */
  normal: "400",
  /** Texto de linha de lista (nome de um lançamento). */
  leve: "500",
  medio: "600",
  forte: "700",
  extra: "800",
} as const;

/** Família editorial da app (Plus Jakarta Sans, carregada na raiz via `expo-font`). */
export const fonte = {
  regular: "PlusJakartaSans-Regular",
  medio: "PlusJakartaSans-Medium",
  semi: "PlusJakartaSans-SemiBold",
  forte: "PlusJakartaSans-Bold",
  extra: "PlusJakartaSans-ExtraBold",
} as const;

/** Devolve o ficheiro estático certo para cada peso, garantindo renderização nítida no iOS/Android. */
export function fontePorPeso(p?: TextStyle["fontWeight"]): string {
  switch (p) {
    case "500":
      return fonte.medio;
    case "600":
      return fonte.semi;
    case "700":
    case "bold":
      return fonte.forte;
    case "800":
    case "900":
      return fonte.extra;
    default:
      return fonte.regular;
  }
}

/** Ícones Lucide: 3 tamanhos e um traço único (posto uma vez, no `LucideProvider` de `app/_layout.tsx`).
 *  `mais` (24) é só o «+» da barra de abas. */
export const icones = {
  pequeno: 16,
  medio: 18,
  grande: 20,
  mais: 24,
  traco: 1.75,
  /** O quadrado de fundo de um ícone de linha (com `raio.pequeno`). */
  quadrado: 32,
} as const;

/** Raios `--r-*`. */
export const raio = {
  cartao: 22,
  destaque: 24,
  pequeno: 9,
  interno: 7,
  capsula: 99,
  folha: 22,
} as const;

/** Alvo mínimo de toque (HIG). */
export const alvo = 44;

/** `motion.css`: durações em ms. */
export const duracao = {
  rapido: 150,
  saida: 200,
  entrada: 450,
  mola: 500,
  entradaGrande: 500,
  /** Meio ciclo do pulso do esqueleto. A web não tem esqueleto no CSS (`motion.css` não o define):
   *  900 ms é o que se escolheu na nativa, devagar para não cansar a vista. */
  pulso: 900,
  /** Atraso entre barras vizinhas a entrar (uma de cada vez, da esquerda para a direita). Só da
   *  nativa: a web não escalona. */
  escalonar: 60,
  /** Atraso entre botões vizinhos a abrir (e a fechar, ao contrário) no leque do «+» e do «Mais»
   *  (`MenuEmLeque`). Só da nativa; mais curto que `escalonar` porque são só 3 ou 4 botões. */
  escalonarMenu: 35,
  /** Arranque animado (`componentes/ArranqueAnimado.tsx`): uma volta do anel e a pausa a seguir. */
  arranqueVolta: 1200,
  arranquePausa: 200,
  /** Uma linha do papel a escrever-se (as duas primeiras; a curta, rosa, leva `arranqueLinhaCurta`,
   *  à mesma velocidade de caneta). */
  arranqueLinha: 300,
  arranqueLinhaCurta: 220,
  /** Quanto a camada fica, no mínimo e no máximo, em todos os arranques a frio. */
  arranqueMinimo: 1400,
  arranqueMaximo: 4200,
} as const;

/** As cores do arranque animado: fixas e iguais nos 12 temas (tiradas do `icon.png`), porque o
 *  sistema mostra a imagem parada antes de a app saber o tema. `fundo` é o `FUNDO_ARRANQUE` do
 *  `app.config.ts` e o fundo do Anel laranja. */
export const CORES_ARRANQUE = {
  fundo: "#0a1622",
  laranja: "#fa933c",
  verde: "#4bde80",
  azul: "#60a6fc",
  papel: "#f5f7fa",
  tinta: "#0a1622",
  rosa: "#fc7188",
} as const;

/** `motion.css`: mola crítica de resposta 0,35 s (rigidez (2π/0,35)², amortecimento
 *  2√rigidez), sem ressalto; `salto` (amortecimento menor) só para gestos com momentum. */
export const mola = {
  padrao: { stiffness: 322, damping: 35.9, mass: 1 },
  salto: { stiffness: 322, damping: 28.7, mass: 1 },
} as const;

/** Que campo do tema cada um dos 5 acentos de `cfg.coresApp` troca (`--blu` é o `destaque`). */
export const CAMPO_DO_TOKEN = {
  blu: "destaque",
  grn: "verde",
  red: "vermelho",
  ylw: "amarelo",
  pur: "roxo",
} as const satisfies Record<TokenCorApp, keyof Tema>;

const hex2 = (n: number) => n.toString(16).padStart(2, "0");

/** O que está guardado em `cfg.coresApp` para um tema, JÁ VALIDADO: o valor vem da base de dados
 *  (entrada não confiável), por isso só conta um objeto, só os 5 tokens e só um texto que passe o
 *  `hexParaRgb`, normalizado para `#rrggbb` minúsculo (o `comOpacidade` só aceita esse formato).
 *  Qualquer outra coisa (número, «vermelho», «#12», «#GGGGGG», lista, `null`) é como não haver
 *  escolha. A web passa o texto original; aqui normaliza-se, e a cor vista é a mesma. */
export function coresEscolhidas(
  coresApp: unknown,
  modo: "dark" | "light",
): Partial<Record<TokenCorApp, string>> {
  const todos = typeof coresApp === "object" && coresApp !== null ? coresApp : null;
  const doModo = (todos as Record<string, unknown> | null)?.[modo];
  if (typeof doModo !== "object" || doModo === null || Array.isArray(doModo)) return {};
  const escolhidas: Partial<Record<TokenCorApp, string>> = {};
  for (const token of TOKENS_COR_APP) {
    const bruto = (doModo as Record<string, unknown>)[token];
    const rgb = typeof bruto === "string" ? hexParaRgb(bruto) : null;
    if (rgb) escolhidas[token] = `#${rgb.map(hex2).join("")}`;
  }
  return escolhidas;
}

/** V6: o degradê dos cartões de destaque nasce do acento escolhido: a mesma cor, escurecida
 *  (início 82 %, fim 70 %). O texto sobre ele é branco, por isso, se ainda não houver 4,5:1
 *  no início (o ponto mais claro), escurece-se mais, em passos de 8 %, até haver: um acento
 *  claro (amarelo) dá um cartão acastanhado, nunca texto ilegível. */
export function degradeDoAcento(acento: string): readonly [string, string] {
  const rgb = hexParaRgb(acento) as [number, number, number];
  const mais = (f: number) => `#${rgb.map((c) => hex2(Math.round(c * f))).join("")}`;
  let f = 1;
  while (razaoContraste(mais(f * 0.82), "#ffffff") < 4.5) f *= 0.92;
  return [mais(f * 0.82), mais(f * 0.7)];
}

/** O tema com os acentos que a pessoa escolheu em Definições › Cores do aplicativo (`cfg.coresApp`),
 *  como a web faz com `--blu`, `--grn`, `--red`, `--ylw` e `--pur`. O resto do tema não muda (o
 *  `--on-blu`, os gradientes e os `--soft-*` são fixos também na web). `destaqueTexto` (`--blu-txt`)
 *  deriva do destaque: no claro é 65 % dele sobre preto (o `color-mix` do CSS, cada canal × 0,65
 *  arredondado); no escuro é o próprio destaque. Sem nenhuma cor válida devolve o MESMO `base`. */
export function temaComCores(base: Tema, modo: "dark" | "light", coresApp: unknown): Tema {
  const escolhidas = coresEscolhidas(coresApp, modo);
  if (TOKENS_COR_APP.every((t) => escolhidas[t] === undefined)) return base;
  const tema: Tema = { ...base };
  for (const token of TOKENS_COR_APP) {
    const cor = escolhidas[token];
    if (cor !== undefined) tema[CAMPO_DO_TOKEN[token]] = cor;
  }
  const destaque = escolhidas.blu;
  if (destaque !== undefined) {
    // Só os dois Terracota recebem as cores da conta, e lá o acento dos gráficos é o próprio destaque.
    tema.acentoGrafico = destaque;
    const rgb = hexParaRgb(destaque) as [number, number, number];
    // `* 65 / 100` e não `* 0.65`: a conta inteira não tem ruído de vírgula flutuante.
    tema.destaqueTexto =
      modo === "dark" ? destaque : `#${rgb.map((c) => hex2(Math.round((c * 65) / 100))).join("")}`;
    // V6 (só na nativa): o cartão de destaque acompanha o acento; sem escolha fica o terracota.
    tema.degrade = degradeDoAcento(destaque);
    tema.sombraDestaque = sombra(tema.degrade[1], 12, 30, opacidadeSombraCor);
    if (modo === "light") {
      tema.abaAtiva = tema.degrade[0];
      tema.sobreAbaAtiva = "#ffffff";
      tema.botao = tema.degrade[0];
      tema.sobreBotao = "#ffffff";
    } else if (
      razaoContraste(destaque, tema.sobreDestaque) >= 4.5 &&
      razaoContraste(destaque, tema.vidroSolido) >= 3
    ) {
      tema.abaAtiva = destaque;
      tema.sobreAbaAtiva = tema.sobreDestaque;
      tema.botao = destaque;
      tema.sobreBotao = tema.sobreDestaque;
    } else {
      tema.abaAtiva = tema.degrade[0];
      tema.sobreAbaAtiva = "#ffffff";
      tema.botao = tema.degrade[0];
      tema.sobreBotao = "#ffffff";
    }
  }
  return tema;
}

/** O tema escolhido que está em uso. No modo demo segue o aparelho (`anel-claro` ou `anel-laranja`):
 *  a escolha guardada no telemóvel não pode fixar as capturas num só tema. */
export function useNomeTema(): NomeTema {
  const escolhido = useTemaEscolhidoStore((s) => s.tema);
  const aparelho = useColorScheme();
  if (!demoLigado()) return escolhido;
  return aparelho === "dark" ? "anel-laranja" : "anel-claro";
}

/** O modo do tema em uso (cada tema é claro OU escuro). Para quem precisa de saber o modo (o
 *  desfoque, o painel das cores). */
export function useModoTema(): "dark" | "light" {
  return TEMAS[useNomeTema()].modo === "escuro" ? "dark" : "light";
}

/** Os elementos do sistema (teclado, alertas de confirmação, menus, barra de estado) seguem o modo
 *  do tema e não o do aparelho. Forma comum do RN: no iOS muda o estilo das janelas, no Android o
 *  modo noturno da app. Só no modo demo a decisão fica com o aparelho (o tema segue-o, ver
 *  `useNomeTema`; fixá-lo aqui prendia o demo ao primeiro modo). Chamar uma vez, na raiz. */
export function useTemaNoSistema(): void {
  const modo = useModoTema();
  const demo = demoLigado();
  useEffect(() => {
    Appearance.setColorScheme(demo ? "unspecified" : modo);
  }, [modo, demo]);
}

/** Estilo da barra de estado para o modo EFETIVO da app (não o do sistema): fundo escuro, texto claro. */
export const estiloBarraDeEstado = (modo: "dark" | "light"): "light" | "dark" =>
  modo === "dark" ? "light" : "dark";

/** O tema base, SEM as cores da conta (os fundos, onde se mede o contraste de uma cor). */
export const temaBase = (nome: NomeTema): Tema => TEMAS[nome];

/** O Terracota do modo: o único par de temas que aceita as cores da conta. */
export const terracotaDoModo = (modo: "dark" | "light"): Tema =>
  modo === "dark" ? TEMAS["terracota-escura"] : TEMAS.terracota;

/** Um tema, com as cores da conta (`cfg.coresApp`) só se for um dos dois Terracota (`terracota` lê
 *  `coresApp.light`, `terracota-escura` lê `coresApp.dark`); nos outros temas ignoram-se e ficam guardadas. */
export function temaComCoresDaConta(nome: NomeTema, coresApp: unknown): Tema {
  const base = TEMAS[nome];
  if (nome === "terracota") return temaComCores(base, "light", coresApp);
  if (nome === "terracota-escura") return temaComCores(base, "dark", coresApp);
  return base;
}

/** O tema de agora: o tema escolhido e, só nos dois Terracota, as cores da conta. Quem precisa de
 *  uma cor do tema chama isto; nada compara o tema com `claro` ou `escuro` (com cores da conta já
 *  não são o mesmo objeto): para saber o modo, `useModoTema`. */
export function useTema(): Tema {
  const nome = useNomeTema();
  const coresApp = useCfgStore((s) => s.cfg.coresApp);
  return useMemo(() => temaComCoresDaConta(nome, coresApp), [nome, coresApp]);
}
