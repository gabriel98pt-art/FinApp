// Prova de paridade das CORES DO APLICATIVO (fase P9c): os 5 acentos (destaque, positivo, negativo,
// alerta, roxo), um conjunto por tema, em `cfg.coresApp`. Dois lados, ambos escritos À MÃO:
//
// ESCRITA: a pessoa escolhe uma cor (ou «Cor automática») e chega UM pacote ao ponto de escrita.
// Os mesmos casos correm em três sítios e têm de dar o MESMO pacote, byte a byte (`canonico`):
//  - na lógica e nos serviços (`services/coresApp.test.ts`: `definirCorApp` e `montarCorApp`);
//  - na web de verdade (`components/PainelCoresAppParidade.test.tsx`: o `PainelCoresApp`);
//  - na app nativa (`movel/ecras/EcraCoresApp.test.tsx`: a `FolhaCoresApp`).
// As cores vêm da grelha, escolhidas para passarem o contraste (4,5) contra os dois fundos de cartão
// do tema (no escuro `#2a201a` e `#332820`, no claro `#fffaf5` e `#f4eadf`); uma cor boa no escuro
// reprova no claro e vice-versa (por isso há um conjunto de cores para cada tema).
//
// LEITURA: o que a conta tem em `coresApp` (um valor da base de dados, não confiável) e o que a app
// passa a usar. Na nativa confere-se que `temaComCores` dá exatamente os seis campos esperados, e na
// web que o `<html>` fica com a MESMA cor (`--blu` e o par `--blu-rgb`): a web escreve o texto
// original e a nativa normaliza para `#rrggbb` minúsculo, mas a cor vista é a mesma. O
// `destaqueTexto` (`--blu-txt`) deriva do destaque: no escuro é igual a ele; no claro é cada canal
// × 0,65 arredondado, o `color-mix(in srgb, var(--blu) 65%, #000)` do CSS (os valores do claro estão
// conferidos contra o Chrome, ver `PENDENCIAS.md`; os empates `.5` arredondam para cima, como lá).

import type { TokenCorApp } from "../types";

// ---------------------------------------------------------------------------------------------
// Escrita
// ---------------------------------------------------------------------------------------------

export interface CasoEscritaCoresApp {
  nome: string;
  /** O `coresApp` que a conta já tem (opcional). */
  ajuste?: Record<string, Record<string, string>>;
  /** O tema que a pessoa está a editar (`dark` ou `light`) e o token, tal como o painel os pede. */
  modo: string;
  token: string;
  /** A cor escolhida; `null` é «Cor automática». */
  cor: string | null;
  esperado: { pacote: Record<string, unknown>; aviso: null; desfazer: true } | { recusado: string };
  /** Um valor que o painel nunca oferece: a web não o consegue pedir (confere-se só que nada se
   *  grava; a cor que reprova o contraste fica desligada); a nativa chama o registo com ele. */
  forcado?: true;
}

const INVALIDO = "Valor inválido.";

export const CASOS_ESCRITA_CORES_APP: CasoEscritaCoresApp[] = [
  // Escuro: cada token, com uma cor que passa o contraste contra os dois fundos.
  {
    nome: "Escuro, Destaque: laranja",
    modo: "dark",
    token: "blu",
    cor: "#f97316",
    esperado: { pacote: { "cfg/coresApp/dark/blu": "#f97316" }, aviso: null, desfazer: true },
  },
  {
    nome: "Escuro, Positivo: verde-azulado",
    modo: "dark",
    token: "grn",
    cor: "#14b8a6",
    esperado: { pacote: { "cfg/coresApp/dark/grn": "#14b8a6" }, aviso: null, desfazer: true },
  },
  {
    nome: "Escuro, Negativo: vermelho claro",
    modo: "dark",
    token: "red",
    cor: "#f87171",
    esperado: { pacote: { "cfg/coresApp/dark/red": "#f87171" }, aviso: null, desfazer: true },
  },
  {
    nome: "Escuro, Alerta: amarelo vivo",
    modo: "dark",
    token: "ylw",
    cor: "#facc15",
    esperado: { pacote: { "cfg/coresApp/dark/ylw": "#facc15" }, aviso: null, desfazer: true },
  },
  {
    nome: "Escuro, Roxo: cinzento-azulado claro",
    modo: "dark",
    token: "pur",
    cor: "#94a3b8",
    esperado: { pacote: { "cfg/coresApp/dark/pur": "#94a3b8" }, aviso: null, desfazer: true },
  },
  // Claro: cada token, com uma cor escura.
  {
    nome: "Claro, Destaque: marrom café",
    modo: "light",
    token: "blu",
    cor: "#92400e",
    esperado: { pacote: { "cfg/coresApp/light/blu": "#92400e" }, aviso: null, desfazer: true },
  },
  {
    nome: "Claro, Positivo: verde-azulado escuro",
    modo: "light",
    token: "grn",
    cor: "#0f766e",
    esperado: { pacote: { "cfg/coresApp/light/grn": "#0f766e" }, aviso: null, desfazer: true },
  },
  {
    nome: "Claro, Negativo: vinho",
    modo: "light",
    token: "red",
    cor: "#9f1239",
    esperado: { pacote: { "cfg/coresApp/light/red": "#9f1239" }, aviso: null, desfazer: true },
  },
  {
    nome: "Claro, Alerta: ardósia",
    modo: "light",
    token: "ylw",
    cor: "#334155",
    esperado: { pacote: { "cfg/coresApp/light/ylw": "#334155" }, aviso: null, desfazer: true },
  },
  {
    nome: "Claro, Roxo: quase-preto azulado",
    modo: "light",
    token: "pur",
    cor: "#0f172a",
    esperado: { pacote: { "cfg/coresApp/light/pur": "#0f172a" }, aviso: null, desfazer: true },
  },
  // Trocar, repetir e voltar ao padrão.
  {
    nome: "Trocar a cor do Destaque no escuro por outra",
    ajuste: { dark: { blu: "#f97316" } },
    modo: "dark",
    token: "blu",
    cor: "#eab308",
    esperado: { pacote: { "cfg/coresApp/dark/blu": "#eab308" }, aviso: null, desfazer: true },
  },
  {
    // Escolher a que já está grava o mesmo valor absoluto (idempotente; a web faz o mesmo).
    nome: "Escolher a cor que já está",
    ajuste: { dark: { blu: "#f97316" } },
    modo: "dark",
    token: "blu",
    cor: "#f97316",
    esperado: { pacote: { "cfg/coresApp/dark/blu": "#f97316" }, aviso: null, desfazer: true },
  },
  {
    // Só o seu valor: as outras cores e o outro tema não vão no pacote.
    nome: "Escolher no escuro não mexe no claro nem nos outros tokens",
    ajuste: { dark: { grn: "#14b8a6" }, light: { blu: "#92400e" } },
    modo: "dark",
    token: "red",
    cor: "#f87171",
    esperado: { pacote: { "cfg/coresApp/dark/red": "#f87171" }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor automática no escuro volta ao padrão (apaga só esse valor)",
    ajuste: { dark: { blu: "#f97316", grn: "#14b8a6" } },
    modo: "dark",
    token: "blu",
    cor: null,
    esperado: { pacote: { "cfg/coresApp/dark/blu": null }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor automática no claro volta ao padrão",
    ajuste: { light: { grn: "#0f766e" } },
    modo: "light",
    token: "grn",
    cor: null,
    esperado: { pacote: { "cfg/coresApp/light/grn": null }, aviso: null, desfazer: true },
  },
  // Recusas: o painel nunca as oferece.
  {
    nome: "Token que não é dos 5 (tvde) recusa-se",
    modo: "dark",
    token: "tvde",
    cor: "#f97316",
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    nome: "Tema que não é dark nem light (sepia) recusa-se",
    // Uma cor que passa o contraste no claro, para só o tema a poder recusar (a nativa trata o tema
    // estranho como claro antes de validar).
    modo: "sepia",
    token: "blu",
    cor: "#92400e",
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    // #ef4444 dá 3,81 contra o fundo do cartão no escuro: o painel desliga-a.
    nome: "Escuro: uma cor da grelha que reprova o contraste recusa-se",
    modo: "dark",
    token: "red",
    cor: "#ef4444",
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    // #f97316 dá 2,36 contra o fundo do cartão no claro.
    nome: "Claro: uma cor da grelha que reprova o contraste recusa-se",
    modo: "light",
    token: "blu",
    cor: "#f97316",
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    // O branco passa o contraste no escuro, mas não é da grelha.
    nome: "Uma cor fora da grelha recusa-se",
    modo: "dark",
    token: "blu",
    cor: "#ffffff",
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    // A grelha não tem verde (pergunta 49).
    nome: "O verde das receitas não é da grelha e recusa-se",
    modo: "dark",
    token: "grn",
    cor: "#22c55e",
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    nome: "Uma cor da grelha escrita em maiúsculas recusa-se",
    modo: "dark",
    token: "blu",
    cor: "#F97316",
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
];

// ---------------------------------------------------------------------------------------------
// Leitura
// ---------------------------------------------------------------------------------------------

/** Os seis campos do tema que as cores do aplicativo mexem, com os nomes da nativa. */
export interface AcentosEsperados {
  destaque: string;
  destaqueTexto: string;
  verde: string;
  vermelho: string;
  amarelo: string;
  roxo: string;
}

/** Os valores de omissão de `tokens.css`, escritos à mão (um teste confere-os com o tema nativo). */
export const PADRAO_ESCURO: AcentosEsperados = {
  destaque: "#f0844f",
  destaqueTexto: "#f0844f",
  verde: "#3ccbb5",
  vermelho: "#fd7b97",
  amarelo: "#f2c14e",
  roxo: "#b08dfc",
};
export const PADRAO_CLARO: AcentosEsperados = {
  destaque: "#e8703a",
  destaqueTexto: "#974926",
  verde: "#096b5e",
  vermelho: "#b11f4b",
  amarelo: "#7f520f",
  roxo: "#6d42c4",
};

export interface CasoLeituraCoresApp {
  nome: string;
  modo: "dark" | "light";
  /** O `cfg.coresApp` bruto, como pode vir da base de dados (`unknown`). */
  bruto: unknown;
  /** O tema esperado, campo a campo. */
  esperado: AcentosEsperados;
  /** Que tokens ficam personalizados (a web escreve só esses no `<html>`; os outros voltam ao
   *  padrão). A cor deles é a de `esperado`. */
  personalizados: TokenCorApp[];
  /** O tema esperado é o `base` (o mesmo objeto): nenhuma cor valeu. */
  mesmoBase?: true;
  /** A web REBENTA com este valor (`hexParaRgb` chama `.trim()` num valor que não é texto, em
   *  `useAplicarCoresPersonalizadas`); a nativa mostra o padrão. A web não se mexe nesta fase
   *  (`PENDENCIAS.md`): o teste da web confere o erro, e quem a corrigir tira a marca. */
  naWebRebenta?: true;
}

export const CASOS_LEITURA_CORES_APP: CasoLeituraCoresApp[] = [
  {
    nome: "Sem nada: o padrão",
    modo: "dark",
    bruto: undefined,
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "Escuro: terracota personalizada (o destaque de texto é igual ao destaque)",
    modo: "dark",
    bruto: { dark: { blu: "#f97316" } },
    esperado: { ...PADRAO_ESCURO, destaque: "#f97316", destaqueTexto: "#f97316" },
    personalizados: ["blu"],
  },
  {
    nome: "Claro: destaque personalizado, o destaque de texto é 65 % dele sobre preto",
    modo: "light",
    bruto: { light: { blu: "#92400e" } },
    // 146, 64, 14 × 0,65 = 94,9; 41,6; 9,1 → 95, 42, 9.
    esperado: { ...PADRAO_CLARO, destaque: "#92400e", destaqueTexto: "#5f2a09" },
    personalizados: ["blu"],
  },
  {
    nome: "Claro: o destaque igual ao padrão dá o destaque de texto do padrão",
    modo: "light",
    bruto: { light: { blu: "#e8703a" } },
    esperado: { ...PADRAO_CLARO },
    personalizados: ["blu"],
  },
  {
    nome: "Maiúsculas passam a minúsculas",
    modo: "dark",
    bruto: { dark: { grn: "#14B8A6" } },
    esperado: { ...PADRAO_ESCURO, verde: "#14b8a6" },
    personalizados: ["grn"],
  },
  {
    // Três algarismos: a web escreve «#ABC»; a nativa normaliza. É a mesma cor (170, 187, 204).
    nome: "«#ABC» passa a «#aabbcc»",
    modo: "dark",
    bruto: { dark: { red: "#ABC" } },
    esperado: { ...PADRAO_ESCURO, vermelho: "#aabbcc" },
    personalizados: ["red"],
  },
  {
    // 170 × 0,65 = 110,5 (empate): arredonda para cima (111), como o Chrome. 187 × 0,65 = 121,55 → 122;
    // 204 × 0,65 = 132,6 → 133.
    nome: "Claro: «#ABC» com um canal em empate no destaque de texto",
    modo: "light",
    bruto: { light: { blu: "#ABC" } },
    esperado: { ...PADRAO_CLARO, destaque: "#aabbcc", destaqueTexto: "#6f7a85" },
    personalizados: ["blu"],
  },
  {
    nome: "As cinco cores de uma vez, no escuro",
    modo: "dark",
    bruto: {
      dark: { blu: "#f97316", grn: "#14b8a6", red: "#f87171", ylw: "#facc15", pur: "#94a3b8" },
    },
    esperado: {
      destaque: "#f97316",
      destaqueTexto: "#f97316",
      verde: "#14b8a6",
      vermelho: "#f87171",
      amarelo: "#facc15",
      roxo: "#94a3b8",
    },
    personalizados: ["blu", "grn", "red", "ylw", "pur"],
  },
  {
    nome: "As cinco cores de uma vez, no claro",
    modo: "light",
    bruto: {
      light: { blu: "#92400e", grn: "#0f766e", red: "#9f1239", ylw: "#334155", pur: "#0f172a" },
    },
    esperado: {
      destaque: "#92400e",
      destaqueTexto: "#5f2a09",
      verde: "#0f766e",
      vermelho: "#9f1239",
      amarelo: "#334155",
      roxo: "#0f172a",
    },
    personalizados: ["blu", "grn", "red", "ylw", "pur"],
  },
  {
    nome: "Uma cor boa e outra inválida: só vale a boa",
    modo: "dark",
    bruto: { dark: { grn: "#14b8a6", red: "vermelho" } },
    esperado: { ...PADRAO_ESCURO, verde: "#14b8a6" },
    personalizados: ["grn"],
  },
  {
    nome: "O modo manda: as cores do claro não valem no escuro",
    modo: "dark",
    bruto: { light: { blu: "#92400e" } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "O modo manda: as cores do escuro não valem no claro",
    modo: "light",
    bruto: { dark: { blu: "#f97316" } },
    esperado: PADRAO_CLARO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "Um token que não é dos 5 (tvde) não conta",
    modo: "dark",
    bruto: { dark: { tvde: "#ffffff" } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  // Valores corrompidos na base de dados: a app mostra o padrão e não rebenta.
  {
    nome: "«#12» (curto de mais) não vale",
    modo: "dark",
    bruto: { dark: { blu: "#12" } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "«#GGGGGG» não vale",
    modo: "dark",
    bruto: { dark: { blu: "#GGGGGG" } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "Um nome de cor («vermelho») não vale",
    modo: "dark",
    bruto: { dark: { red: "vermelho" } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "Um número não vale",
    modo: "dark",
    bruto: { dark: { blu: 255 } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
    naWebRebenta: true,
  },
  {
    nome: "Uma lista no lugar da cor não vale",
    modo: "dark",
    bruto: { dark: { blu: ["#f97316"] } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
    naWebRebenta: true,
  },
  {
    nome: "null no lugar da cor não vale",
    modo: "dark",
    bruto: { dark: { blu: null } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "Um objeto no lugar da cor não vale",
    modo: "dark",
    bruto: { dark: { blu: { cor: "#f97316" } } },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
    naWebRebenta: true,
  },
  {
    nome: "O conjunto de um tema que é uma lista não vale",
    modo: "dark",
    bruto: { dark: ["#f97316"] },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "O conjunto de um tema que é texto não vale",
    modo: "dark",
    bruto: { dark: "#f97316" },
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "As cores que não são um objeto (texto) não valem",
    modo: "dark",
    bruto: "#f97316",
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "As cores que são uma lista não valem",
    modo: "dark",
    bruto: [{ blu: "#f97316" }],
    esperado: PADRAO_ESCURO,
    personalizados: [],
    mesmoBase: true,
  },
  {
    nome: "As cores a null não valem",
    modo: "light",
    bruto: null,
    esperado: PADRAO_CLARO,
    personalizados: [],
    mesmoBase: true,
  },
];
