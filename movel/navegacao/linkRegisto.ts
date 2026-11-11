// O link profundo que abre o registo rápido: `<esquema>://registo/<tipo>?valor=12,50&descricao=Café`
// (esquema `finapp` em produção, `finapp-dev` na variante dev; ver `app.config.ts`). É a versão
// nativa do `?registro=despesa` da web (`useAbrirRegistroPorUrl`) e a base do Atalho do Toque Traseiro
// e da automação «Transação» da Wallet.
//
// Tudo o que vem de um URL é entrada não confiável (qualquer app ou página pode abrir o link), por
// isso a leitura é uma função PURA e estrita: o tipo tem de ser um dos quatro; o valor e o texto são
// opcionais e, se forem inválidos, esse campo é ignorado sem partir a abertura. O link só PRÉ-PREENCHE
// a folha: nunca grava nada e nunca escolhe categoria nem conta.
import type { TipoRegistro } from "@partilhado/stores/uiStore";
import type { Cents } from "@partilhado/types";
import { parseMoney } from "@partilhado/utils/dinheiro/money";

export const TIPOS_DO_LINK: readonly TipoRegistro[] = [
  "despesa",
  "receita",
  "carga",
  "despesaVeiculo",
];
/** Os dois tipos do veículo só abrem com o módulo Veículo ligado (quem abre a folha confere). */
export const TIPOS_DO_VEICULO: readonly TipoRegistro[] = ["carga", "despesaVeiculo"];

/** Teto do valor pré-preenchido: 1 000 000,00. É só um palpite que a pessoa confirma; acima disto é
 *  quase de certeza um engano ou lixo. */
export const TETO_VALOR_CENTIMOS = 100_000_000;
/** O mesmo limite do campo Descrição da folha. */
export const MAX_DESCRICAO = 120;
/** Um URL maior que isto abre a folha vazia: nenhum parâmetro é lido (não se corta a meio). */
const MAX_URL = 2048;
/** Mais pares de parâmetros que isto e nenhum campo é lido. */
const MAX_PARES = 20;
/** Um texto de 120 letras acentuadas codificadas ocupa até 720; acima de 1000 nem se descodifica. */
const MAX_VALOR_CRU = 1000;

export interface PedidoRegisto {
  tipo: TipoRegistro;
  /** Cêntimos inteiros, positivos. */
  valor?: Cents;
  /** Só nos tipos que têm descrição (o abastecimento não tem). */
  descricao?: string;
}

export type LeituraLink =
  | { ehRegisto: false }
  /** `pedido` é `null` quando o tipo é desconhecido: o link é nosso mas nada se abre. */
  | { ehRegisto: true; pedido: PedidoRegisto | null };

const FORMATO_VALOR = /^\d{1,7}(?:[.,]\d{1,2})?$/;

/** Valor decimal limpo, com ponto ou vírgula e no máximo 2 casas (`12`, `12,5`, `12.50`), sem símbolo,
 *  sem sinal e sem separador de milhar: «1.234» fica de fora de propósito (é milhar ou decimal?).
 *  Devolve cêntimos pelo leitor de dinheiro da app, ou `null` se não for aceite. */
export function lerValorDoLink(texto: string): Cents | null {
  const t = texto.trim();
  if (!FORMATO_VALOR.test(t)) return null;
  const centimos = parseMoney(t);
  return centimos !== null && centimos > 0 && centimos <= TETO_VALOR_CENTIMOS ? centimos : null;
}

/** Códigos de controlo e de formatação invisível (inclui os que trocam o sentido da escrita). */
function ehInvisivel(codigo: number): boolean {
  return (
    codigo < 0x20 ||
    (codigo >= 0x7f && codigo <= 0x9f) ||
    (codigo >= 0x200b && codigo <= 0x200f) ||
    (codigo >= 0x202a && codigo <= 0x202e) ||
    (codigo >= 0x2060 && codigo <= 0x206f) ||
    (codigo >= 0xfff9 && codigo <= 0xfffb) ||
    // Invisíveis que ficam fora dos intervalos acima: marca de letra árabe, hífen suave, junção de
    // grafemas e preenchimento hangul.
    codigo === 0x061c ||
    codigo === 0x00ad ||
    codigo === 0x034f ||
    codigo === 0x3164 ||
    // Os caracteres «tag» (U+E0000 a U+E007F) são pares de substitutos que começam em 0xDB40: nenhum
    // texto legítimo de uma descrição os usa, por isso recusa-se qualquer par que comece assim.
    codigo === 0xdb40
  );
}

/** Texto curto para um campo: espaços e mudanças de linha contam como um espaço só, aparado; fica de
 *  fora o que for vazio, maior que o campo ou tiver controlo invisível. Não se tira HTML: o texto só
 *  vai para um campo de texto e para a conta como texto, nunca é interpretado. */
export function lerTextoDoLink(texto: string): string | null {
  const t = texto.replace(/\s+/g, " ").trim();
  if (t === "" || t.length > MAX_DESCRICAO) return null;
  for (let i = 0; i < t.length; i++) {
    if (ehInvisivel(t.charCodeAt(i))) return null;
  }
  return t;
}

function decodificar(cru: string): string | null {
  if (cru.length > MAX_VALOR_CRU) return null;
  try {
    return decodeURIComponent(cru.replace(/\+/g, " "));
  } catch {
    // Sequência % mal formada: o parâmetro conta como ilegível, não como erro.
    return null;
  }
}

/** Os parâmetros do URL por nome. Um nome repetido guarda todas as vezes que aparece, para quem lê
 *  poder recusar o ambíguo; um valor ilegível guarda `null`. */
function lerParametros(consulta: string): Map<string, (string | null)[]> {
  const mapa = new Map<string, (string | null)[]>();
  const pares = consulta.split("&").filter((par) => par !== "");
  // Demasiados parâmetros é lixo (ou um ataque): não se lê NENHUM, em vez de olhar só para os
  // primeiros (um valor «válido» no meio do lixo não conta).
  if (pares.length > MAX_PARES) return mapa;
  for (const par of pares) {
    const i = par.indexOf("=");
    const nome = decodificar(i === -1 ? par : par.slice(0, i));
    if (nome === null) continue;
    const valor = i === -1 ? "" : decodificar(par.slice(i + 1));
    mapa.set(nome, [...(mapa.get(nome) ?? []), valor]);
  }
  return mapa;
}

/** O valor de um parâmetro que aparece UMA só vez; repetido ou ilegível dá `null`. */
function unico(mapa: Map<string, (string | null)[]>, nome: string): string | null {
  const valores = mapa.get(nome);
  return valores?.length === 1 ? valores[0] : null;
}

/** Lê um URL recebido pela app. `ehRegisto: false` = não é um link do registo (deixa-se ao router). */
export function lerLinkRegisto(url: string): LeituraLink {
  const m = /^[a-z][a-z0-9+.-]*:\/*([^#]*)/i.exec(url);
  if (!m) return { ehRegisto: false };
  const i = m[1].indexOf("?");
  const caminho = i === -1 ? m[1] : m[1].slice(0, i);
  const consulta = i === -1 ? "" : m[1].slice(i + 1);
  const segmentos = caminho.split("/").filter((s) => s !== "");
  // Em `finapp://registo/despesa` o «registo» é o endereço e o tipo é o caminho.
  if (segmentos[0]?.toLowerCase() !== "registo") return { ehRegisto: false };

  const tipo = TIPOS_DO_LINK.find((t) => t === segmentos[1]);
  if (segmentos.length !== 2 || tipo === undefined) return { ehRegisto: true, pedido: null };
  if (url.length > MAX_URL) return { ehRegisto: true, pedido: { tipo } };

  const parametros = lerParametros(consulta);
  const textoValor = unico(parametros, "valor");
  const valor = textoValor === null ? null : lerValorDoLink(textoValor);
  const textoDescricao = unico(parametros, "descricao");
  const textoComerciante = unico(parametros, "comerciante");
  // `descricao` manda; `comerciante` (o nome que a Wallet dá) é o alternativo.
  const descricao =
    (textoDescricao === null ? null : lerTextoDoLink(textoDescricao)) ??
    (textoComerciante === null ? null : lerTextoDoLink(textoComerciante));
  return {
    ehRegisto: true,
    pedido: {
      tipo,
      ...(valor !== null ? { valor } : {}),
      ...(descricao !== null && tipo !== "carga" ? { descricao } : {}),
    },
  };
}
