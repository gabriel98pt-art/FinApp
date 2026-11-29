// Tokens de `src/styles/tokens.css` e `motion.css` em TS ("vidro + terracota").
// Manter os valores iguais aos do CSS. O fundo em mesh é desenhado por `FundoMesh`, a partir de
// `fundoMesh` (as manchas de `--fundo-mesh`).

import { useEffect, useMemo } from "react";
import { Appearance, useColorScheme } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
import type { TokenCorApp } from "@partilhado/types";
import { TOKENS_COR_APP } from "@partilhado/utils/dados/montarDefinicoes";
import { hexParaRgb, razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { demoLigado } from "./sessao/modoDemo";

/** Sombra no formato do RN (o `blur` do CSS passa a raio = blur / 2; sem spread). */
export interface Sombra {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
}

export interface Tema {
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

export const claro: Tema = {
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
  botao: "#1c1712",
  sobreBotao: "#ffffff",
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
  // Pílula ativa escura no claro (como Mês/Semana): branca sobre o vidro claro quase não se via (1,04:1).
  abaAtiva: "#1c1712",
  sobreAbaAtiva: "#ffffff",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#783c1e", 10, 30, 0.1),
  sombraDestaque: sombra("#b34314", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(60, 40, 20, 0.1), 0 6px 24px rgba(120, 60, 30, 0.18)",
  vidroBrilho: "rgba(255, 255, 255, 0.9)",
};

export const escuro: Tema = {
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
  botao: "#f6eee7",
  sobreBotao: "#1a120d",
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
  abaAtiva: "#f6eee7",
  sobreAbaAtiva: "#1a120d",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#000000", 10, 30, 0.28),
  sombraDestaque: sombra("#b34314", 12, 30, opacidadeSombraCor),
  sombraBarra: "0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)",
  vidroBrilho: "rgba(255, 235, 215, 0.14)",
};

/** Escala própria da nativa, à medida do iPhone (V11): texto corrente `titulo` 17, secundário `corpo` 14,
 *  terciário `rotulo` 13. `micro` fica em 11: é o nome da barra de abas e o número dos selos e anéis de tamanho fixo. */
export const letra = {
  micro: 11,
  rotulo: 13,
  corpo: 14,
  titulo: 17,
  cabecalho: 19,
  destaque: 22,
  /** Largetitle (34, negrito) do título de página e 2,5rem do número de `CampoValorDestaque`:
   *  os dois tamanhos que o CSS usa fora da escala de 6. */
  pagina: 34,
  numero: 40,
  /** O valor que não é número no quadro de resumo (o nome de uma categoria): `clamp(26px, 8vw, 34px)`
   *  do CSS, aqui um tamanho só. */
  valorTexto: 30,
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

/** Entrelinha do texto corrido: 1,5 vezes o corpo de 14 (as respostas do Copiloto, que quebram em
 *  várias linhas e levam negrito no meio). */
export const entrelinha = { corpo: 21 } as const;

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
    const rgb = hexParaRgb(destaque) as [number, number, number];
    // `* 65 / 100` e não `* 0.65`: a conta inteira não tem ruído de vírgula flutuante.
    tema.destaqueTexto =
      modo === "dark" ? destaque : `#${rgb.map((c) => hex2(Math.round((c * 65) / 100))).join("")}`;
    // V6 (só na nativa): o cartão de destaque acompanha o acento; sem escolha fica o terracota.
    tema.degrade = degradeDoAcento(destaque);
    tema.sombraDestaque = sombra(tema.degrade[1], 12, 30, opacidadeSombraCor);
  }
  return tema;
}

/** Que tema está em uso: a escolha manual (themeStore) manda; "system" segue o aparelho (claro por
 *  omissão). Para quem precisa de saber o modo (o desfoque, o painel das cores). No modo demo segue
 *  sempre o aparelho: a escolha guardada no telemóvel não pode fixar as capturas num só tema. */
export function useModoTema(): "dark" | "light" {
  const guardada = useThemeStore((s) => s.theme);
  const escolha = demoLigado() ? "system" : guardada;
  const aparelho = useColorScheme();
  const escuroAtivo = escolha === "system" ? aparelho === "dark" : escolha === "dark";
  return escuroAtivo ? "dark" : "light";
}

/** Os elementos do sistema (alertas de confirmação, menus, seletores) seguem o tema escolhido na
 *  app e não só o do aparelho. Forma comum do RN: no iOS muda o estilo das janelas, no Android o
 *  modo noturno da app. "system" (e o modo demo) devolve a decisão ao aparelho. Chamar uma vez, na raiz. */
export function useTemaNoSistema(): void {
  const guardada = useThemeStore((s) => s.theme);
  const escolha = demoLigado() ? "system" : guardada;
  useEffect(() => {
    Appearance.setColorScheme(escolha === "system" ? "unspecified" : escolha);
  }, [escolha]);
}

/** Estilo da barra de estado para o modo EFETIVO da app (não o do sistema): fundo escuro, texto claro. */
export const estiloBarraDeEstado = (modo: "dark" | "light"): "light" | "dark" =>
  modo === "dark" ? "light" : "dark";

/** O tema base do modo, SEM as cores da conta (os fundos, onde se mede o contraste de uma cor). */
export const temaBase = (modo: "dark" | "light"): Tema => (modo === "dark" ? escuro : claro);

/** O tema de agora: o modo e as cores da conta (`cfg.coresApp`). Quem precisa de uma cor do tema
 *  chama isto; nada compara o tema com `claro` ou `escuro` (com cores da conta já não são o mesmo
 *  objeto): para saber o modo, `useModoTema`. */
export function useTema(): Tema {
  const modo = useModoTema();
  const coresApp = useCfgStore((s) => s.cfg.coresApp);
  return useMemo(() => temaComCores(temaBase(modo), modo, coresApp), [modo, coresApp]);
}
