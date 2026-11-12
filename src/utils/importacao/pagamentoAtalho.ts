import type { Cents, ConfigConta, Currency, ExistenteParaDedup, Id, IsoDate } from "../../types";
import { nomeAtualDoMetodo } from "../cartoes-e-parcelas/instituicoes";
import { parseMoney } from "../dinheiro/money";
import { semIndefinidos } from "../dados/semIndefinidos";
import { dataValida, montarRegisto } from "../lancamentos/montarRegisto";
import { verificarDuplicata } from "./importacao";

// O registo de um pagamento do Apple Pay pelo Atalho (P12a). A intenção do Swift (P12b) só junta o
// pedido EM BRUTO (texto) a uma fila; a app lê-a aqui, valida-a, converte o valor e monta cada
// despesa com a mesma função do registo rápido. Sem rede nem efeitos: quem grava (P12b) manda cada
// `patch` pela caixa de saída, um `update` por despesa. Decisão do Gabriel (11/11/2026): a despesa é
// igual a qualquer outra (sem campo `origem`) e a categoria escolhe-a ele depois (cai em «Outros»).

/** Pacote de caminhos relativos a `users/{uid}/fin_v5` (o `Patch` de `services/outbox.ts`, sem
 *  importar um serviço para dentro de `utils/`). */
export type PatchAtalho = Record<string, unknown>;

export interface PagamentoAtalho {
  /** Cêntimos, inteiro e maior que zero. */
  valor: Cents;
  comerciante: string;
  /** O cartão como a intenção o escreveu (ainda por casar com os da conta). */
  cartao: string;
  /** O dia da compra, na hora local em que foi escrito. */
  data: IsoDate;
  /** `AAAA-MM-DDThh:mm`, a hora local escrita: é o «minuto» da chave de duplicado. */
  minuto: string;
}

export type ResultadoLeituraAtalho =
  { ok: true; pagamento: PagamentoAtalho } | { ok: false; motivo: string };

const MAX_VALOR_TEXTO = 40;
const MAX_COMERCIANTE = 120;
const MAX_CARTAO = 80;
/** 10 milhões de euros em cêntimos: acima disto o texto não é um pagamento. */
const MAX_CENTIMOS = 1_000_000_000;

const DATA_HORA =
  /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:[+-]\d{2}(?::?\d{2})?)?$/;

/** Minúsculas, sem acentos e com os espaços arrumados: para comparar nomes, nunca para mostrar. */
function normalizarTexto(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Texto de uma fila que não é de confiança: sem caracteres de controlo e com os espaços arrumados.
 *  Filtro por código (C0 e C1) em vez de `\p{Cc}`/regex: as classes Unicode do Hermes não têm prova
 *  no jest (V8) e `no-control-regex` não deixa pôr os controlos numa classe. */
function limparTexto(s: string): string {
  return Array.from(s, (c) => {
    const n = c.charCodeAt(0);
    return n <= 0x1f || (n >= 0x7f && n <= 0x9f) ? " " : c;
  })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function campoTexto(bruto: Record<string, unknown>, nome: string, max: number): string | null {
  const v = bruto[nome];
  if (typeof v !== "string") return null;
  const t = limparTexto(v);
  return t !== "" && t.length <= max ? t : null;
}

/** A moeda que o texto do valor diz ter (símbolo ou código), ou `null` se não diz nenhuma. */
function moedaDoTexto(s: string): Currency | null {
  if (/R\$|\bBRL\b/i.test(s)) return "BRL";
  if (/€|\bEUR\b/i.test(s)) return "EUR";
  if (/\$|\bUSD\b/i.test(s)) return "USD";
  if (/£|\bGBP\b/i.test(s)) return "GBP";
  return null;
}

/** Valida um pedido da fila (fronteira de confiança: nada do que vem de fora é assumido) e converte
 *  o valor com o leitor de dinheiro da app (`parseMoney`: «12,50 €», «€12.50», «1 234,56»). Zero,
 *  negativo, ilegível ou noutra moeda que a da conta não passam (com `moeda`). A data tem de trazer
 *  a hora local (`AAAA-MM-DDThh:mm`, com ou sem desvio): sem hora não se distingue duas compras
 *  iguais no mesmo dia, e a hora em UTC (`Z`) pode cair no dia errado. */
export function lerPagamentoAtalho(bruto: unknown, moeda?: Currency): ResultadoLeituraAtalho {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) {
    return { ok: false, motivo: "Pedido ilegível." };
  }
  const b = bruto as Record<string, unknown>;
  const valorTexto = typeof b.valor === "string" ? b.valor.trim() : "";
  if (valorTexto === "" || valorTexto.length > MAX_VALOR_TEXTO) {
    return { ok: false, motivo: "Valor em falta ou ilegível." };
  }
  const dita = moedaDoTexto(valorTexto);
  if (moeda && dita && dita !== moeda) {
    return { ok: false, motivo: `O valor vem em ${dita}, e a conta é em ${moeda}.` };
  }
  const valor = parseMoney(valorTexto.replace(/\b(EUR|USD|GBP|BRL)\b/gi, ""));
  if (valor === null) return { ok: false, motivo: "Valor em falta ou ilegível." };
  if (valor <= 0) return { ok: false, motivo: "O valor tem de ser maior que zero." };
  if (valor > MAX_CENTIMOS) return { ok: false, motivo: "Valor demasiado grande." };

  const comerciante = campoTexto(b, "comerciante", MAX_COMERCIANTE);
  if (comerciante === null)
    return { ok: false, motivo: "Comerciante em falta ou demasiado longo." };
  const cartao = campoTexto(b, "cartao", MAX_CARTAO);
  if (cartao === null) return { ok: false, motivo: "Cartão em falta ou demasiado longo." };

  const dh = typeof b.data === "string" ? DATA_HORA.exec(b.data.trim()) : null;
  if (!dh || !dataValida(dh[1]) || Number(dh[2]) > 23 || Number(dh[3]) > 59) {
    return { ok: false, motivo: "Data e hora em falta ou ilegíveis (use a hora local)." };
  }
  return {
    ok: true,
    pagamento: {
      valor,
      comerciante,
      cartao,
      data: dh[1],
      minuto: `${dh[1]}T${dh[2]}:${dh[3]}`,
    },
  };
}

/** A mesma compra repetida: cartão + cêntimos + comerciante normalizado + minuto. */
export function chaveDuplicadoAtalho(p: PagamentoAtalho): string {
  return [normalizarTexto(p.cartao), p.valor, normalizarTexto(p.comerciante), p.minuto].join("|");
}

/** O id da despesa nasce da chave (e não ao acaso): gravar duas vezes o mesmo pedido, por exemplo
 *  porque a app fechou depois de gravar e antes de limpar a fila, escreve no MESMO caminho e nunca
 *  duplica. Hash cyrb53 (53 bits), só letras e números, válido como chave do RTDB. */
export function idDoPagamentoAtalho(chave: string): Id {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < chave.length; i++) {
    const c = chave.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export interface ContextoAtalho {
  cfg: ConfigConta;
  /** O que a conta já tem (`construirExistentes` do serviço de importação), para a camada 2. */
  existentes: ExistenteParaDedup[];
}

export interface RegistoAtalho {
  /** A posição do pedido na fila lida. */
  indice: number;
  chave: string;
  id: Id;
  patch: PatchAtalho;
}

export interface ARever {
  indice: number;
  motivo: string;
  /** O pedido em poucas palavras, para a pessoa o reconhecer (cada campo cortado). */
  resumo: string;
}

export interface IgnoradoAtalho {
  indice: number;
  motivo: string;
}

export interface ResultadoDrenagem {
  registos: RegistoAtalho[];
  aRever: ARever[];
  ignorados: IgnoradoAtalho[];
}

function resumoDoBruto(bruto: unknown): string {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return "Pedido ilegível";
  const b = bruto as Record<string, unknown>;
  const partes = ["valor", "comerciante", "cartao", "data"]
    .map((k) => (typeof b[k] === "string" ? limparTexto(b[k]).slice(0, 40) : ""))
    .filter((t) => t !== "");
  return partes.length > 0 ? partes.join(" · ") : "Pedido vazio";
}

/** O cartão ou a conta da FinApp que o pedido nomeia (pelo nome que a pessoa vê ou pelo id, sem
 *  maiúsculas nem acentos). Mais de um com o mesmo nome também não serve. */
function cartaoDoPedido(cfg: ConfigConta, nome: string): Id | "ambiguo" | null {
  const alvo = normalizarTexto(nome);
  const achados = cfg.contasCartoes.filter(
    (id) => normalizarTexto(id) === alvo || normalizarTexto(nomeAtualDoMetodo(cfg, id)) === alvo,
  );
  return achados.length === 1 ? achados[0] : achados.length > 1 ? "ambiguo" : null;
}

/** Esvazia a fila: para cada pedido, ou uma despesa pronta a gravar, ou «a rever», ou ignorado.
 *  Três camadas contra duplicados: (1) a mesma chave (e por isso o mesmo id) ignora-se, também
 *  dentro da própria fila; (2) `verificarDuplicata` contra o que a conta já tem e contra o que esta
 *  fila acabou de registar: um provável repetido vai para «a rever», nunca se perde em silêncio (duas
 *  compras iguais no mesmo dia são possíveis); (3) a importação do extrato marca a linha, depois.
 *  O que não se entende vai para «a rever». Quem chama só tira da fila do aparelho o que já entrou
 *  na caixa de saída (cada `indice` aparece numa só lista). */
export function drenarFilaAtalho(itens: unknown[], contexto: ContextoAtalho): ResultadoDrenagem {
  const { cfg } = contexto;
  const resultado: ResultadoDrenagem = { registos: [], aRever: [], ignorados: [] };
  const existentes = [...contexto.existentes];
  const ids = new Set(existentes.map((e) => e.id));

  itens.forEach((bruto, indice) => {
    const aRever = (motivo: string) =>
      resultado.aRever.push({ indice, motivo, resumo: resumoDoBruto(bruto) });
    const leitura = lerPagamentoAtalho(bruto, cfg.currency);
    if (!leitura.ok) return aRever(leitura.motivo);
    const p = leitura.pagamento;

    const cartao = cartaoDoPedido(cfg, p.cartao);
    if (cartao === null) return aRever("Cartão desconhecido: não é nenhum da conta.");
    if (cartao === "ambiguo") return aRever("Há mais de um cartão com este nome.");

    const chave = chaveDuplicadoAtalho(p);
    const id = idDoPagamentoAtalho(chave);
    if (ids.has(id)) {
      resultado.ignorados.push({ indice, motivo: "Já registado." });
      return;
    }

    const r = montarRegisto({
      tipo: "despesa",
      descricao: p.comerciante,
      valor: p.valor,
      data: p.data,
      etiqueta: "",
      conta: cartao,
      opcoes: cfg.categoriasDespesa,
      contasCartoes: cfg.contasCartoes,
    });
    if (!r.ok || r.tipo !== "despesa") return aRever(r.ok ? "Pedido inválido." : r.erro);

    const duplicata = verificarDuplicata(
      { data: p.data, descricao: p.comerciante, valor: -p.valor },
      existentes,
    );
    if (duplicata.status === "exact_duplicate" || duplicata.status === "duplicate") {
      return aRever("Parece repetido: já há um pagamento igual por perto.");
    }

    resultado.registos.push({
      indice,
      chave,
      id,
      patch: { [`despesasCorrentes/${id}`]: semIndefinidos(r.dados) },
    });
    ids.add(id);
    existentes.push({
      id,
      data: p.data,
      valor: -p.valor,
      descricao: `${r.dados.descricao} ${r.dados.categoria}`,
      origem: "despesa",
    });
  });
  return resultado;
}
