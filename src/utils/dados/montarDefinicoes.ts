// As escolhas de Definições que a app nativa valida antes de gravar. P9a: moeda, início da semana e
// tipo de veículo (as listas são as de `pages/Definicoes.tsx`). P9b: a cor e o ícone do Veículo e
// do botão flutuante, as notificações do sino e o número em destaque. A web continua com as suas
// cópias e os seus seletores só oferecem estes valores, por isso aqui a recusa serve de guarda para
// um valor que não veio da lista (uma chamada direta, uma versão antiga da app).
import { KPIS_POR_PAGINA } from "../../constants/kpis";
import { TIPOS_VEICULO } from "../../constants/veiculoPadrao";
import type { Currency, Theme, TipoNotificacao, TipoVeiculo, TokenCorApp } from "../../types";
import { razaoContraste } from "../interface/categoriaVisual";
import { PALETA_CATEGORIA, VERDE_RECEITA } from "../interface/coresCategoria";
import { TIPOS_NOTIFICACAO } from "./notificacoes";

export const MOEDAS: { valor: Currency; rotulo: string }[] = [
  { valor: "EUR", rotulo: "Euro (€)" },
  { valor: "BRL", rotulo: "Real (R$)" },
  { valor: "USD", rotulo: "Dólar ($)" },
  { valor: "GBP", rotulo: "Libra (£)" },
];

/** Nomes por extenso, na ordem de `Date#getDay()` (0 = domingo). */
export const DIAS_SEMANA_NOMES = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export const OPCOES_TEMA: { valor: Theme; rotulo: string }[] = [
  { valor: "system", rotulo: "Sistema" },
  { valor: "dark", rotulo: "Escuro" },
  { valor: "light", rotulo: "Claro" },
];

export const MSG_VALOR_INVALIDO = "Valor inválido.";

export type ResultadoDefinicao<T> = { ok: true; valor: T } | { ok: false; erro: string };

/** A moeda tem de ser uma das quatro da lista. */
export function montarMoeda(valor: unknown): ResultadoDefinicao<Currency> {
  const moeda = MOEDAS.find((m) => m.valor === valor);
  return moeda ? { ok: true, valor: moeda.valor } : { ok: false, erro: MSG_VALOR_INVALIDO };
}

/** O dia de início da semana: inteiro de 0 (domingo) a 6 (sábado), como número ou como texto
 *  («1»), que é o que o `Seletor` devolve. «01», « 1» ou «1.0» recusam-se. */
export function montarInicioSemana(valor: unknown): ResultadoDefinicao<number> {
  const dia = typeof valor === "string" && /^[0-6]$/.test(valor) ? Number(valor) : valor;
  return typeof dia === "number" && Number.isInteger(dia) && dia >= 0 && dia <= 6
    ? { ok: true, valor: dia }
    : { ok: false, erro: MSG_VALOR_INVALIDO };
}

/** O tipo de veículo tem de ser um dos três da lista. */
export function montarTipoVeiculo(valor: unknown): ResultadoDefinicao<TipoVeiculo> {
  const tipo = TIPOS_VEICULO.find((t) => t.valor === valor);
  return tipo ? { ok: true, valor: tipo.valor } : { ok: false, erro: MSG_VALOR_INVALIDO };
}

// ---------------------------------------------------------------------------------------------
// P9b: cor e ícone, notificações do sino e número em destaque
// ---------------------------------------------------------------------------------------------

/** A grelha de cores do seletor nativo: a paleta das categorias e os 6 neutros, escuro ao claro.
 *  É a `CORES_CATEGORIA` de `constants/aparenciaCategoria.ts`, que não se importa aqui porque o
 *  ficheiro importa o `lucide-react` (DOM); um teste confere que as duas listas são iguais. */
export const CORES_GRELHA: readonly string[] = [
  ...PALETA_CATEGORIA,
  "#0f172a",
  "#1e293b",
  "#334155",
  "#64748b",
  "#94a3b8",
  "#cbd5e1",
];

/** A grelha do seletor das FONTES DE RECEITA (P9e): a mesma, com o verde de Receita à frente. É a
 *  `CORES_FONTE_RECEITA` da web (mesmo motivo da cópia acima: o ficheiro importa o `lucide-react`);
 *  um teste confere que as duas listas são iguais. O verde continua fora de `CORES_GRELHA`. */
export const CORES_GRELHA_FONTE: readonly string[] = [VERDE_RECEITA, ...CORES_GRELHA];

/** As três «páginas» cuja cor veste o botão flutuante e o menu Novo lançamento (`FolhaCorBotao`). */
export const PAGINAS_COR_BOTAO = ["Despesa", "Receita", "Veículo"] as const;

/** `null` ou texto vazio apagam a escolha (volta à cor automática); senão tem de ser uma cor da
 *  grelha, escrita como lá (`grelha`: a das categorias, ou `CORES_GRELHA_FONTE` nas fontes de
 *  receita). Devolve `null` para apagar. */
export function montarCorCategoria(
  cor: unknown,
  grelha: readonly string[] = CORES_GRELHA,
): ResultadoDefinicao<string | null> {
  if (cor === null || cor === "") return { ok: true, valor: null };
  return typeof cor === "string" && grelha.includes(cor)
    ? { ok: true, valor: cor }
    : { ok: false, erro: MSG_VALOR_INVALIDO };
}

/** `null` ou texto vazio tiram o ícone; senão tem de ser um id da lista `ids`. A lista vem por
 *  parâmetro porque a da web (`ICONES_CATEGORIA`) importa o `lucide-react`. */
export function montarIcone(
  id: unknown,
  ids: readonly string[],
): ResultadoDefinicao<string | null> {
  if (id === null || id === "") return { ok: true, valor: null };
  return typeof id === "string" && ids.includes(id)
    ? { ok: true, valor: id }
    : { ok: false, erro: MSG_VALOR_INVALIDO };
}

/** Os tipos de notificação ligados, como o sino os lê: ausente (ou algo que não é uma lista) quer
 *  dizer os quatro, pela ordem de `TIPOS_NOTIFICACAO`; numa lista, só contam os tipos válidos. */
export function tiposAtivos(atuais: unknown): TipoNotificacao[] {
  if (!Array.isArray(atuais)) return [...TIPOS_NOTIFICACAO];
  return atuais.filter((t): t is TipoNotificacao => TIPOS_NOTIFICACAO.includes(t));
}

/** A lista completa depois de ligar ou desligar `tipo`, como a web a grava (`FolhaNotificacoes`):
 *  desligado sai, ligado entra no fim. Uma lista que veio estragada da base de dados perde antes
 *  os tipos inválidos. */
export function montarNotificacoesAtivas(
  atuais: unknown,
  tipo: unknown,
): ResultadoDefinicao<TipoNotificacao[]> {
  const t = TIPOS_NOTIFICACAO.find((x) => x === tipo);
  if (!t) return { ok: false, erro: MSG_VALOR_INVALIDO };
  const ativos = tiposAtivos(atuais);
  return { ok: true, valor: ativos.includes(t) ? ativos.filter((x) => x !== t) : [...ativos, t] };
}

/** O mapa `kpiDestaque` inteiro com a escolha de uma página (a web grava o mapa todo). A página
 *  tem de ser de `KPIS_POR_PAGINA` e a chave uma das dessa página. Entradas do mapa atual que não
 *  são texto largam-se. */
export function montarKpiDestaque(
  atual: unknown,
  pagina: unknown,
  chave: unknown,
): ResultadoDefinicao<Record<string, string>> {
  const pag = KPIS_POR_PAGINA.find((p) => p.id === pagina);
  if (!pag || typeof chave !== "string" || !pag.rotulos.includes(chave)) {
    return { ok: false, erro: MSG_VALOR_INVALIDO };
  }
  const mapa: Record<string, string> = {};
  if (typeof atual === "object" && atual !== null && !Array.isArray(atual)) {
    for (const [k, v] of Object.entries(atual)) if (typeof v === "string") mapa[k] = v;
  }
  mapa[pag.id] = chave;
  return { ok: true, valor: mapa };
}

// ---------------------------------------------------------------------------------------------
// P9c: cores do aplicativo (os 5 acentos, por tema)
// ---------------------------------------------------------------------------------------------

/** Os cinco tokens editáveis e o nome de cada um. Cópia dos de `hooks/useAplicarCoresPersonalizadas`
 *  (o hook traz o DOM, por isso não se importa); `montarDefinicoes.test.ts` lê o texto do hook e
 *  confere que são iguais. */
export const TOKENS_COR_APP: readonly TokenCorApp[] = ["blu", "grn", "red", "ylw", "pur"];
export const ROTULO_TOKEN: Record<TokenCorApp, string> = {
  blu: "Destaque",
  grn: "Positivo",
  red: "Negativo",
  ylw: "Alerta",
  pur: "Roxo",
};

/** Mínimo AA (WCAG) para texto normal: o do `SeletorCor` da web quando recebe `corDeFundo`. */
export const CONTRASTE_MINIMO_COR_APP = 4.5;

/** Uma cor do aplicativo: o tema tem de ser `dark` ou `light`, o token um dos 5 e a cor `null` (volta
 *  ao padrão) ou uma da grelha (a mesma das categorias, sem verde: pergunta 49) com contraste de pelo
 *  menos 4,5 contra TODOS os `fundos` do tema (os cartões `--s1` e `--s2`, onde a cor vira texto). */
export function montarCorApp(
  modo: unknown,
  token: unknown,
  cor: unknown,
  fundos: readonly string[],
): ResultadoDefinicao<string | null> {
  if (modo !== "dark" && modo !== "light") return { ok: false, erro: MSG_VALOR_INVALIDO };
  if (!TOKENS_COR_APP.some((t) => t === token)) return { ok: false, erro: MSG_VALOR_INVALIDO };
  const r = montarCorCategoria(cor);
  if (!r.ok || r.valor === null) return r;
  const reprova = fundos.some(
    (f) => razaoContraste(r.valor as string, f) < CONTRASTE_MINIMO_COR_APP,
  );
  return reprova ? { ok: false, erro: MSG_VALOR_INVALIDO } : r;
}

// ---------------------------------------------------------------------------------------------
// P9f
// ---------------------------------------------------------------------------------------------

export const MSG_DIA_FATURA = "Escolha um dia de 1 a 31.";

/** O dia de fecho ou de vencimento da fatura, escrito num campo: vazio apaga o dia (`null`), «1» a
 *  «31» vale, o resto recusa-se (0, 32, «abc», «1,5», «-3»). Diferença de propósito para a web
 *  (`definirDiaFatura`): lá tudo o que não é 1-31 apaga o dia em silêncio, e um «45» escrito sem
 *  querer tira o dia que lá estava. A web NÃO usa esta função. */
export function montarDiaFatura(texto: string): ResultadoDefinicao<number | null> {
  const limpo = texto.trim();
  if (limpo === "") return { ok: true, valor: null };
  const dia = /^\d{1,3}$/.test(limpo) ? Number(limpo) : NaN;
  return dia >= 1 && dia <= 31 ? { ok: true, valor: dia } : { ok: false, erro: MSG_DIA_FATURA };
}
