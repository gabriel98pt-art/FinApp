// As escolhas de Definições que a app nativa valida antes de gravar. P9a: moeda, início da semana e
// tipo de veículo (as listas são as de `pages/Definicoes.tsx`). P9b: a cor e o ícone do Veículo e
// do botão flutuante, as notificações do sino e o número em destaque. A web continua com as suas
// cópias e os seus seletores só oferecem estes valores, por isso aqui a recusa serve de guarda para
// um valor que não veio da lista (uma chamada direta, uma versão antiga da app).
import { KPIS_POR_PAGINA } from "../../constants/kpis";
import { TIPOS_VEICULO } from "../../constants/veiculoPadrao";
import type { Currency, Theme, TipoNotificacao, TipoVeiculo } from "../../types";
import { PALETA_CATEGORIA } from "../interface/coresCategoria";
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

/** As três «páginas» cuja cor veste o botão flutuante e o menu Novo lançamento (`FolhaCorBotao`). */
export const PAGINAS_COR_BOTAO = ["Despesa", "Receita", "Veículo"] as const;

/** `null` ou texto vazio apagam a escolha (volta à cor automática); senão tem de ser uma cor da
 *  grelha, escrita como lá. Devolve `null` para apagar. */
export function montarCorCategoria(cor: unknown): ResultadoDefinicao<string | null> {
  if (cor === null || cor === "") return { ok: true, valor: null };
  return typeof cor === "string" && CORES_GRELHA.includes(cor)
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
