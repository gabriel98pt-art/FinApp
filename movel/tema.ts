// Tokens de `src/styles/tokens.css` e `motion.css` em TS ("vidro + terracota").
// Manter os valores iguais aos do CSS. O fundo em mesh (gradientes radiais) fica
// para a P1: aqui só a cor-base `fundo`.

import { useColorScheme } from "react-native";
import { useThemeStore } from "@partilhado/stores/themeStore";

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
  /** `--tvde`: azul da aba TVDE. */
  tvde: string;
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
}

const sombra = (cor: string, y: number, blur: number, opacidade: number): Sombra => ({
  shadowColor: cor,
  shadowOffset: { width: 0, height: y },
  shadowOpacity: opacidade,
  shadowRadius: blur / 2,
  elevation: Math.round(blur / 5),
});

export const claro: Tema = {
  fundo: "#fbf3ea",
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
  tvde: "#3f5ef0",
  vidro: "rgba(255, 255, 255, 0.74)",
  vidroSolido: "#fffaf5",
  vidroContorno: "rgba(255, 255, 255, 0.75)",
  suaveVerde: "#ddf3ee",
  suaveVermelho: "#fbe3ea",
  suaveAmarelo: "#fbefd6",
  abaAtiva: "#ffffff",
  sobreAbaAtiva: "#1c1712",
  veu: "rgba(0, 0, 0, 0.45)",
  sombraCartao: sombra("#783c1e", 10, 30, 0.1),
  sombraDestaque: sombra("#b34314", 12, 30, 0.32),
};

export const escuro: Tema = {
  fundo: "#15100c",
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
  tvde: "#8fa2ff",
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
  sombraDestaque: sombra("#b34314", 12, 30, 0.32),
};

/** Escala tipográfica `--fs-*` (rem x 16, arredondado). */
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
  /** O valor que não é número no quadro de resumo (o nome de uma categoria): `clamp(26px, 8vw, 34px)`
   *  do CSS, aqui um tamanho só. */
  valorTexto: 30,
  /** O valor do destaque do TVDE: `2rem` do `.heroValor` do CSS (a web também o põe fora da escala). */
  heroTvde: 32,
} as const;

/** Espaçamentos que o CSS repete: margem lateral da página (16), espaço entre secções
 *  (16 no telemóvel), entre linhas de um bloco (8 e 12). */
export const espaco = {
  pequeno: 4,
  /** Entre o rótulo de um campo e o campo (os seletores e a descrição do registo). */
  rotulo: 6,
  medio: 8,
  bloco: 12,
  margem: 16,
  secao: 24,
  /** Margem lateral do cartão de vidro com linhas por dentro (as listas de Cartões). */
  lista: 14,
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
  /** Cabeçalho de um dia no extrato (só de leitura: o total do dia). */
  cabecalhoDia: 24,
  /** Caixa de texto para colar um extrato: mínima e máxima (depois rola). */
  areaTexto: 140,
  areaTextoMax: 260,
} as const;

/** Pesos de letra usados fora dos títulos (a web usa 600, 700 e 800). */
export const peso = {
  /** Texto de linha de lista (nome de um lançamento). */
  leve: "500",
  medio: "600",
  forte: "700",
  extra: "800",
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
} as const;

/** `motion.css`: mola crítica de resposta 0,35 s (rigidez (2π/0,35)², amortecimento
 *  2√rigidez), sem ressalto; `salto` (amortecimento menor) só para gestos com momentum. */
export const mola = {
  padrao: { stiffness: 322, damping: 35.9, mass: 1 },
  salto: { stiffness: 322, damping: 28.7, mass: 1 },
} as const;

/** A escolha manual (themeStore) manda; "system" segue o aparelho (claro por omissão). */
export function useTema(): Tema {
  const escolha = useThemeStore((s) => s.theme);
  const aparelho = useColorScheme();
  const escuroAtivo = escolha === "system" ? aparelho === "dark" : escolha === "dark";
  return escuroAtivo ? escuro : claro;
}
