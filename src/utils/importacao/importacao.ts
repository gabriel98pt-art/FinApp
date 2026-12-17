// Motor de importação de extrato bancário — classificação e deduplicação,
// portados do financas.html (linhas ~7794-7876 classificação, ~7961-8025
// dedup). Funções puras, sem dependência de Firebase/DOM.

import type {
  Abastecimento,
  Cents,
  Classificacao,
  Confianca,
  DecisaoLinha,
  DespesaFixa,
  ExistenteParaDedup,
  LinhaAnalisada,
  LinhaExtrato,
  Parcela,
  ResultadoDuplicata,
  StatusDuplicata,
  TipoClassificado,
} from "../../types";
import { diasEntre, mesDe } from "../lancamentos/calculos";
import { formatCents } from "../dinheiro/money";
import { valorDaParcela } from "../cartoes-e-parcelas/parcelas";
import type { ContextoFaturas } from "../../services/importacaoService";
import {
  reconhecerFixa,
  reconhecerPagamentoFatura,
  reconhecerParcelaDoMes,
} from "./reconhecimentoExtrato";

/** Normaliza uma descrição bancária pra comparação — remove IBANs, referências
 *  Multibanco, acentos, sufixos empresariais etc. Não altera texto exibido,
 *  só uso interno de comparação. Portado tal como está (_impNorm). */
export function normalizarDescricao(s: string): string {
  return (
    (s || "")
      .toLowerCase()
      .replace(/[àáâãä]/g, "a")
      .replace(/[èéêë]/g, "e")
      .replace(/[ìíîï]/g, "i")
      .replace(/[òóôõö]/g, "o")
      .replace(/[ùúûü]/g, "u")
      .replace(/ç/g, "c")
      .replace(/ñ/g, "n")
      // IBANs: PT50xxxx... ou outros países
      .replace(/\b[a-z]{2}\d{2}[\s-]?(?:[a-z0-9]{4}[\s-]?){3,7}[a-z0-9]{0,4}\b/gi, " ")
      // Referências Multibanco: entidade 12345 ref 123456789
      .replace(/\bentidade\s*\d+\s*(?:ref(?:er[eê]ncia)?\s*)?\d*/gi, " ")
      // Referências em 3 grupos de 3 dígitos
      .replace(/\b\d{3}[\s-]\d{3}[\s-]\d{3}\b/g, " ")
      // REF / NIF / IBAN / códigos bancários
      .replace(/\bref[:\s#.]*[a-z0-9]*/gi, " ")
      .replace(/\b(nif|nipc|iban|proc|doc\s*n[ro]?|nib|bic|swift)\s*[:\s#]?[a-z0-9]*/gi, " ")
      // IDs longos (>= 6 dígitos isolados)
      .replace(/\b\d{6,}\b/g, " ")
      // Tokens bancários de canal
      .replace(
        /\b(tpa|pos\b|atm\b|dd\b|mbway|mb\b|compra\s+no\s+pa[ií]s|pagamento\s+no\s+exterior)\b/gi,
        " ",
      )
      // Datas embutidas
      .replace(/\d{2}[/-]\d{2}(?:[/-]\d{2,4})?/g, " ")
      // Sufixos empresariais
      .replace(/\b(lda|unip|s\.?a\.?|s\.?l\.?|ltda|plc|ltd|inc|sgps)\b/g, " ")
      // Símbolos desnecessários
      .replace(/[*#@|<>()\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/** Similaridade Jaccard sobre palavras normalizadas (só palavras > 2 letras).
 *  Portado tal como está (_impSim). */
export function similaridadeDescricoes(a: string, b: string): number {
  const na = normalizarDescricao(a);
  const nb = normalizarDescricao(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const wa = na.split(" ");
  const wb = nb.split(" ");
  const setB = new Set(wb.filter((w) => w.length > 2));
  let hits = 0;
  for (const w of wa) if (w.length > 2 && setB.has(w)) hits++;
  const longA = wa.filter((w) => w.length > 2).length;
  const longB = setB.size;
  const uniao = longA + longB - hits;
  return uniao > 0 ? hits / uniao : 0;
}

/** Metade (ou mais) das palavras da descrição mais curta aparece na outra. Apanha a compra do
 *  Apple Pay («Continente») contra a linha do extrato («COMPRA 1234 CONTINENTE LISBOA»), onde o
 *  Jaccard dá pouco por causa das palavras a mais de cada lado. */
function cobreMetadeDaMaisCurta(a: string, b: string): boolean {
  const pa = new Set(
    normalizarDescricao(a)
      .split(" ")
      .filter((w) => w.length > 2),
  );
  const pb = new Set(
    normalizarDescricao(b)
      .split(" ")
      .filter((w) => w.length > 2),
  );
  const menor = Math.min(pa.size, pb.size);
  if (menor === 0) return false;
  let hits = 0;
  for (const w of pa) if (pb.has(w)) hits++;
  return hits >= 1 && hits / menor >= 0.5;
}

/** Regras de palavras-chave (_IMP_RULES), portadas tal como estão. Tipos
 *  'veh_cg'/'veh_lp' do app de origem (cargas elétricas / despesas do
 *  veículo) mapeiam pra despesa comum categoria 'Veículo' — o FinApp ainda
 *  não tem os domínios próprios de veículo (chegam num marco futuro). */
interface RegraImportacao {
  tipo: "receita" | "despesa" | "fatura" | "transferencia";
  categoria: string | null;
  palavras: string[];
}

export const REGRAS_IMPORTACAO: RegraImportacao[] = [
  {
    tipo: "receita",
    categoria: null,
    palavras: [
      "vencimento",
      "salário",
      "salario",
      "ordenado",
      "remuner",
      "subsidio",
      "sub. aliment",
      "abono",
      "transfer. recebida",
      "transf. recebida",
      "trf recebida",
      "pagamento recebido",
      "liquidação recebida",
      "transferencia - vencimento",
      "trf. p/o",
      "credito cashback",
    ],
  },
  {
    tipo: "despesa",
    categoria: "Veículo",
    palavras: [
      "mobi.e",
      "voltacharge",
      "carga elétrica",
      "carga electrica",
      "chargepoint",
      "ionity",
      "fastned",
      "power dot",
      "galp",
      "repsol",
      "bp ",
      "shell",
      "combustivel",
      "gasolineira",
      "posto de abast",
      "petrol",
    ],
  },
  {
    tipo: "despesa",
    categoria: "Telemóvel",
    palavras: ["nos ", "meo ", "vodafone", "nowo", "digi ", "altice", "dd meo"],
  },
  {
    tipo: "despesa",
    categoria: "Mercado",
    palavras: [
      "continente",
      "pingo doce",
      "lidl",
      "aldi",
      "mercadona",
      "intermarché",
      "intermarch",
      "minipreco",
      "jumbo",
      "el corte",
      "continente bom dia",
      "continente pay",
    ],
  },
  {
    tipo: "despesa",
    categoria: "Restaurante",
    palavras: [
      "restaurante",
      "snack",
      "cafe ",
      "cafetaria",
      "cafeteria",
      "padaria",
      "pastelaria",
      "tasca",
      "pizz",
      "burger",
      "mcdonalds",
      "kfc",
      "subway",
      "nandos",
      "kebab",
      "doner",
      "champions burger",
      "montaditos",
      "book.it",
    ],
  },
  {
    tipo: "despesa",
    categoria: "Saúde",
    palavras: [
      "farmácia",
      "farmacia",
      "hospital",
      "clinica",
      "clínica",
      "consulta",
      "médico",
      "medico",
      "dentista",
      "fisio",
      "laborat",
      "cuf diagnost",
      "pagserv",
    ],
  },
  {
    tipo: "despesa",
    categoria: "Lazer",
    palavras: [
      "cinema",
      "teatro",
      "spotify",
      "netflix",
      "disney",
      "apple music",
      "amazon prime",
      "hbo",
    ],
  },
  {
    tipo: "despesa",
    categoria: "Contas de Casa",
    palavras: [
      "edp ",
      "epal",
      "dgeg",
      "água",
      "aguas ",
      "eletricidade",
      "gás ",
      "gas ",
      "condomínio",
      "condominio",
    ],
  },
  { tipo: "despesa", categoria: "Aluguel", palavras: ["renda ", "arrendamento", "aluguer"] },
  { tipo: "despesa", categoria: "Portagens", palavras: ["viaverde", "via verde"] },
  {
    tipo: "despesa",
    categoria: "Seguro",
    palavras: [
      "seguro",
      "insurance",
      "allianz",
      "fidelidade",
      "zurich",
      "ageas",
      "tranquilidade",
      "dd ocidental",
      "dd cartrack",
      "medis",
    ],
  },
  { tipo: "despesa", categoria: "Prestação", palavras: ["pag.prestacao", "pag. prestacao"] },
  {
    tipo: "fatura",
    categoria: "Cartão de Crédito",
    palavras: [
      "pagamento cartão",
      "pag. cartão",
      "pagamento visa",
      "pagamento mastercard",
      "liquidação cartão",
      "pgto cart",
      "vis pagamento cartao credito",
    ],
  },
  {
    tipo: "transferencia",
    categoria: "Transferência",
    palavras: [
      "transferência",
      "transferencia",
      "trf para",
      "trf de",
      "mbway",
      "trf p/",
      "trf mb way p/",
      "wise",
      "wise.com",
      "transferwise",
    ],
  },
];

export interface ContextoClassificacao {
  parcelas: Parcela[];
  /** Categorias já configuradas na conta (fixas + correntes). */
  categoriasConfiguradas: string[];
  /** Despesas que o usuário já lançou — a memória de que categoria ele dá a
   *  cada sítio. Só os dois campos que interessam à comparação. */
  despesasHistorico: { descricao: string; categoria: string }[];
  /** O mesmo para as receitas, onde o papel da categoria é da fonte. */
  receitasHistorico: { descricao: string; fonte: string }[];
  /** Transferências entre contas próprias já confirmadas antes — a mesma
   *  ideia de `despesasHistorico`/`receitasHistorico`, mas pras duas contas
   *  de uma transferência em vez de uma categoria. Opcional só para não
   *  obrigar quem já monta este contexto (e não passa transferências) a
   *  mudar: sem ele, ninguém aprende, como sempre foi. */
  transferenciasHistorico?: { descricao?: string; de: string; para: string }[];
}

function escaparRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* Fronteira de palavra escrita à mão em vez de `\b`: o texto cru guarda
   acentos e, para o `\b` do JS, "á" não é letra — `\bágua` nunca bateria em
   "água" no início de uma descrição. O início consome o caractere anterior
   (só interessa o sim/não do teste, nunca a posição). */
const LETRA = "\\p{L}\\p{N}";
const INICIO = `(?:^|[^${LETRA}])`;
const FIM = `(?![${LETRA}])`;

const padroes = new Map<string, RegExp>();

/** Uma palavra-chave tem de bater em fronteira de palavra, não em qualquer
 *  pedaço de texto: era assim que "nos " (a operadora) se apanhava dentro de
 *  "diagnost" e mandava uma despesa de Saúde para Telemóvel. Mesma família do
 *  bug do "mbway" anotado abaixo — o espaço no fim de "nos " era para servir de
 *  fronteira, mas `normalizarDescricao` apara-o antes da comparação.
 *
 *  Duas convenções da lista de palavras a respeitar, daí o `fechaPalavra`:
 *  - espaço no fim = "aqui acaba a palavra" ("bp ", "gas ", "meo ", "nos ");
 *  - sem espaço = prefixo DE PROPÓSITO — "pizz" tem de continuar a pegar
 *    "pizzaria", "laborat" a pegar "laboratório", "cuf diagnost" a pegar
 *    "cuf diagnostico".
 *  A fronteira do início vale sempre; a do fim só quando a palavra a pedia. */
function bateComoPalavra(texto: string, alvo: string, fechaPalavra: boolean): boolean {
  if (!alvo) return false;
  const chave = `${fechaPalavra ? "1" : "0"}${alvo}`;
  let re = padroes.get(chave);
  if (!re) {
    re = new RegExp(`${INICIO}${escaparRegex(alvo)}${fechaPalavra ? FIM : ""}`, "u");
    padroes.set(chave, re);
  }
  return re.test(texto);
}

/** O sinal do valor contradiz o tipo? Só a receita entra dinheiro; despesa e
 *  fatura são sempre saída. Uma condição só para os três, em vez de uma lista
 *  de casos que já esqueceu dois: era a despesa a bater com valor positivo (o
 *  estorno do supermercado) que passava sem ninguém dar por ela.
 *
 *  `transferencia` fica de fora: aí o dinheiro pode ir nos dois sentidos, e
 *  entrar tem um significado próprio — ver `analisarLinha`. */
function sinalContradiz(tipo: TipoClassificado, isCredit: boolean): boolean {
  if (tipo === "transferencia") return false;
  return (tipo === "receita") !== isCredit;
}

/** Mesmo limiar do "nome parecido" das parcelas (passo 1) — o problema é o
 *  mesmo (duas descrições bancárias do mesmo sítio) e não havia razão para
 *  inventar outro número. */
const SIM_APRENDIDA = 0.65;

/** O que o usuário já fez com uma descrição parecida a esta.
 *
 *  Procura no histórico dele — despesas se a linha é saída, receitas se é
 *  entrada — a descrição mais parecida acima do limiar, e devolve a categoria
 *  (ou fonte) daquele lançamento. Fica com a de MAIOR semelhança: com "Uber
 *  Eats" repetido dezenas de vezes na mesma categoria, contar votos daria o
 *  mesmo resultado com mais código.
 *
 *  Os dois lados nunca se misturam: uma categoria de despesa não pode ir
 *  parar a uma receita só porque o texto se parecia. */
function categoriaAprendida(tx: LinhaExtrato, ctx: ContextoClassificacao): Classificacao | null {
  const ehReceita = tx.valor > 0;
  const candidatos = ehReceita
    ? ctx.receitasHistorico.map((r) => ({ descricao: r.descricao, categoria: r.fonte }))
    : ctx.despesasHistorico.map((d) => ({ descricao: d.descricao, categoria: d.categoria }));

  let melhor: { descricao: string; categoria: string } | null = null;
  let melhorSim = 0;
  for (const c of candidatos) {
    if (!c.descricao || !c.categoria) continue;
    const sim = similaridadeDescricoes(c.descricao, tx.descricao);
    if (sim >= SIM_APRENDIDA && sim > melhorSim) {
      melhorSim = sim;
      melhor = c;
    }
  }
  if (!melhor) return null;

  return {
    tipo: ehReceita ? "receita" : "despesa",
    categoria: melhor.categoria,
    incerto: false,
    // Foi o usuário que decidiu isto — não há palpite nenhum aqui.
    confianca: "high",
    motivo: `aprendido: ${melhor.descricao}`,
  };
}

/** O que o usuário já fez com uma transferência de descrição parecida — mesma
 *  ideia de `categoriaAprendida`, mas para transferências entre contas
 *  próprias em vez de despesa/receita.
 *
 *  Sem isto, "TRF. P/O <nome>" (como a maioria dos bancos rotula QUALQUER
 *  transferência recebida, mesmo entre contas do próprio usuário) caía
 *  sempre na regra genérica de receita, e uma transferência recorrente entre
 *  as mesmas duas contas exigia escolher "Transferência interna" e as duas
 *  contas de novo em TODO extrato novo — mesmo já tendo sido feito antes.
 *
 *  As duas pontas de uma transferência têm descrições diferentes por
 *  natureza (o lado que envia e o lado que recebe são frases distintas do
 *  banco), o que já protege sozinho contra aprender a direção errada: o saldo
 *  de "de"/"para" só se aplica de volta quando a NOVA linha tem uma descrição
 *  parecida com a QUE FOI GRAVADA, e as duas pontas nunca se parecem entre si
 *  o bastante pra passar do limiar. */
function transferenciaAprendida(
  tx: LinhaExtrato,
  ctx: ContextoClassificacao,
): Classificacao | null {
  let melhor: { descricao?: string; de: string; para: string } | null = null;
  let melhorSim = 0;
  for (const t of ctx.transferenciasHistorico ?? []) {
    if (!t.descricao) continue;
    const sim = similaridadeDescricoes(t.descricao, tx.descricao);
    if (sim >= SIM_APRENDIDA && sim > melhorSim) {
      melhorSim = sim;
      melhor = t;
    }
  }
  if (!melhor) return null;

  return {
    tipo: "transferencia",
    categoria: "Transferência",
    incerto: false,
    confianca: "high",
    motivo: `aprendido: ${melhor.descricao}`,
    contaOrigemSugerida: melhor.de,
    contaDestinoSugerida: melhor.para,
  };
}

/** Classificação em cascata (_impClassify): parcela → despesa fixa (não
 *  aplicável — sem domínio próprio ainda) → categoria configurada → palavras-
 *  chave → fallback. Para na primeira que bater. */
export function classificarLancamento(tx: LinhaExtrato, ctx: ContextoClassificacao): Classificacao {
  const origL = (tx.descricao || "").toLowerCase();
  const normL = normalizarDescricao(tx.descricao);
  const isCredit = tx.valor > 0;
  const abs = Math.abs(tx.valor);

  // 1. Parcelas: exige nome similar + valor (evita falsos positivos)
  for (const p of ctx.parcelas) {
    if (!p.descricao) continue;
    const sim = similaridadeDescricoes(p.descricao, tx.descricao);
    // Valor representativo da parcela — instalments são quase iguais por
    // construção (divisão exata em centavos, ver utils/parcelas.ts)
    const valorParcela = valorDaParcela(p, p.primeiroMes);
    const valOk = Math.abs(valorParcela - abs) < 2;
    if (sim >= 0.65 && valOk) {
      return {
        tipo: "despesa",
        categoria: p.categoria || "Parcelas",
        incerto: false,
        confianca: "high",
        motivo: `parcela: ${p.descricao}`,
      };
    }
    if (sim >= 0.5 && valOk) {
      return {
        tipo: "despesa",
        categoria: p.categoria || "Parcelas",
        incerto: true,
        confianca: "medium",
        motivo: `parcela (valor+nome parcial): ${p.descricao}`,
      };
    }
    if (sim >= 0.82) {
      return {
        tipo: "despesa",
        categoria: p.categoria || "Parcelas",
        incerto: true,
        confianca: "medium",
        motivo: `parcela (só nome): ${p.descricao}`,
      };
    }
  }

  // 1b. Parcela sem cartão pelo valor do MÊS da linha: no banco a linha vem como «PAG.PRESTACAO
  // N. …» e nunca se parece com o nome dado à parcela. Só sugere (medium, incerto).
  const daParcela = reconhecerParcelaDoMes(tx, ctx.parcelas);
  if (daParcela) {
    return {
      tipo: "despesa",
      categoria: daParcela.categoria || "Parcelas",
      incerto: true,
      confianca: "medium",
      motivo: `parcela (valor do mês): ${daParcela.descricao}`,
    };
  }

  // 2. Despesas fixas: não mudam a classificação; `analisarLinha` sugere-as à parte
  // (`sugestaoFixa`), porque marcar uma fixa como paga é decisão da pessoa.

  // 2.5. Transferência entre contas próprias já vista antes — ver
  // `transferenciaAprendida`. Vem ANTES da 2.6 (receita/despesa aprendida) de
  // propósito: antes deste sinal existir, "TRF. P/O <nome>" caía sempre na
  // regra genérica de receita, e quem confirmava a importação sem corrigir
  // deixava um rasto de receitas "Importado" no histórico — descrições que
  // são na verdade a mesma transferência recorrente. Com a ordem trocada,
  // esse rasto antigo poderia continuar a "ganhar" da conta certa pra sempre
  // (a receita mal classificada ensinando a próxima receita mal classificada).
  // A transferência entra primeiro porque é o sinal mais concreto dos dois:
  // aponta pra duas contas de verdade, não só pra uma categoria/fonte.
  const transferenciaConhecida = transferenciaAprendida(tx, ctx);
  if (transferenciaConhecida) return transferenciaConhecida;

  // 2.6. O que o próprio usuário já fez com uma descrição parecida.
  //
  // Vem antes das categorias configuradas e das regras genéricas porque é o
  // sinal mais forte que existe: não é uma palavra que calhou aparecer no
  // texto, é ele a ter classificado exatamente isto antes. "Uber Eats" não
  // bate em regra nenhuma, mas se já foi Restaurante das outras vezes, é
  // Restaurante desta.
  const aprendida = categoriaAprendida(tx, ctx);
  if (aprendida) return aprendida;

  // 3. Categorias já configuradas pelo usuário.
  // Sempre com fronteira dos dois lados: o nome de uma categoria escrita pelo
  // usuário ("Casa", "Metro") é para bater na palavra inteira. A convenção de
  // prefixo-sem-espaço é da lista de regras abaixo, não daqui — sem isso,
  // "Metro" apanharia "metropolitana" e "Casa" apanharia "casamento".
  for (const cat of ctx.categoriasConfiguradas) {
    const cn = normalizarDescricao(cat);
    if (bateComoPalavra(normL, cn, true) || bateComoPalavra(origL, cat.toLowerCase(), true)) {
      return {
        tipo: "despesa",
        categoria: cat,
        // Categoria de DESPESA a bater com dinheiro a entrar é contraditório —
        // o estorno do supermercado é isso mesmo. Sem esta marca a linha ia
        // direta a "auto-classificada" e passava como despesa sem ninguém
        // olhar para ela.
        incerto: sinalContradiz("despesa", isCredit),
        confianca: "high",
        motivo: `categoria: ${cat}`,
      };
    }
  }

  // 4. Regras de palavras-chave
  for (const regra of REGRAS_IMPORTACAO) {
    for (const kw of regra.palavras) {
      // BUG do app de referência a NÃO reproduzir: a palavra-chave 'mbway'
      // normaliza para string vazia (ela mesma é um dos tokens bancários que
      // normalizarDescricao remove de dentro de outras descrições) — e
      // texto.includes('') é sempre true em JS, então a regra bateria com
      // QUALQUER lançamento. Ignorar candidatos normalizados vazios; o
      // literal cru (origL.includes(kw)) abaixo já detecta "mbway" de verdade.
      const kwNormalizada = normalizarDescricao(kw);
      // O espaço no fim de "nos "/"bp " é a fronteira que a lista quis dizer, e
      // a normalização apara-o — daí guardar o sinal antes de comparar.
      const fechaPalavra = /\s$/.test(kw);
      if (
        bateComoPalavra(normL, kwNormalizada, fechaPalavra) ||
        bateComoPalavra(origL, kw.trimEnd(), fechaPalavra)
      ) {
        // Sinal inconsistente com o tipo: marcar como incerto.
        const incerto =
          sinalContradiz(regra.tipo, isCredit) || (regra.tipo === "transferencia" && isCredit);
        // A regra pode sugerir uma categoria (ex. "Veículo") que a conta não
        // tem configurada — cai explicitamente em "Outros" em vez de deixar
        // uma categoria inválida (o <select> na UI, sem essa opção, acaba
        // mostrando o primeiro item da lista por baixo do valor real).
        const categoria =
          regra.tipo === "despesa" &&
          regra.categoria !== null &&
          !ctx.categoriasConfiguradas.includes(regra.categoria)
            ? "Outros"
            : regra.categoria;
        return {
          tipo: regra.tipo,
          categoria,
          incerto,
          confianca: incerto ? "medium" : "high",
          motivo: `regra: "${kw}"`,
        };
      }
    }
  }

  // 5. Fallback — sem evidência suficiente
  return isCredit
    ? {
        tipo: "receita",
        categoria: null,
        incerto: true,
        confianca: "low",
        motivo: "sem correspondência",
      }
    : {
        tipo: "despesa",
        categoria: "Outros",
        incerto: true,
        confianca: "low",
        motivo: "sem correspondência",
      };
}

/** Score-based dedup (_impDupCheck): valor exato (tolerância 2 cêntimos) +
 *  mesmo sinal + janela de 14 dias (fora disso é recorrência legítima, não
 *  duplicata) + similaridade de descrição. */
export function verificarDuplicata(
  tx: LinhaExtrato,
  existentes: ExistenteParaDedup[],
  /** Comparar contra o sinal CONTRÁRIO em vez do mesmo. Serve um caso só: a
   *  linha é uma transferência entre contas do próprio usuário, e a outra
   *  ponta do mesmo dinheiro pode já estar lançada — como despesa se esta é
   *  receita, ou ao contrário. Ver `analisarLinha`. */
  sinalOposto = false,
): ResultadoDuplicata {
  const abs = Math.abs(tx.valor);
  const txIsCredit = tx.valor > 0;
  let melhor: ExistenteParaDedup | null = null;
  let melhorScore = 0;
  let melhorMotivos: string[] = [];

  for (const ex of existentes) {
    const exAbs = Math.abs(ex.valor);
    // valor* já em centavos inteiros — comparar direto (tolerância 2 cêntimos)
    if (Math.abs(exAbs - abs) >= 2) continue;
    const mesmoSinal = ex.valor > 0 === txIsCredit;
    if (mesmoSinal === sinalOposto) continue;

    // `diasEntre` compara ao meio-dia UTC, não meia-noite local — sem isso, um
    // par de datas que cruza a virada de horário de verão/inverno (dia de 23h
    // ou 25h) dava uma diferença fracionária (ex. 1,96 em vez de 2 dias), que
    // podia empurrar o par pra fora da janela de 14 dias ou pro balde de score
    // errado por um triz (mesmo bug já corrigido em Planejamento.tsx, aqui na
    // deduplicação da importação).
    const dd = Math.abs(diasEntre(ex.data, tx.data));
    if (dd > 14) continue;

    const motivos = [`Valor idêntico (${formatCents(abs)})`];
    let score = 20;

    if (dd === 0) {
      score += 35;
      motivos.push("Mesma data");
    } else if (dd <= 2) {
      score += 22;
      motivos.push(`Data muito próxima (${Math.round(dd)}d)`);
    } else if (dd <= 5) {
      score += 12;
      motivos.push(`Data próxima (${Math.round(dd)}d)`);
    } else {
      score += 4;
      motivos.push(`Dentro da janela de ${Math.round(dd)}d`);
    }

    const simJaccard = similaridadeDescricoes(tx.descricao, ex.descricao);
    // Piso de 0,25 («ligeiramente similar»): no mesmo dia e valor passa a duplicado, a 1–2 dias fica
    // «possível». Sem isto a compra do Apple Pay ficava sempre «possível», mesmo no mesmo dia.
    const sim =
      simJaccard < 0.25 && cobreMetadeDaMaisCurta(tx.descricao, ex.descricao) ? 0.25 : simJaccard;
    const pct = Math.round(sim * 100);
    if (sim >= 0.92) {
      score += 45;
      motivos.push(`Descrição quase idêntica (${pct}%)`);
    } else if (sim >= 0.85) {
      score += 40;
      motivos.push(`Descrição muito similar (${pct}%)`);
    } else if (sim >= 0.65) {
      score += 28;
      motivos.push(`Descrição similar (${pct}%)`);
    } else if (sim >= 0.45) {
      score += 15;
      motivos.push(`Descrição parcialmente similar (${pct}%)`);
    } else if (sim >= 0.25) {
      score += 6;
      motivos.push(`Descrição ligeiramente similar (${pct}%)`);
    } else if (dd === 0) {
      score = Math.min(score, 44);
      motivos.push("Descrição diferente — verificar conflito");
    }

    if (score > melhorScore) {
      melhorScore = score;
      melhor = ex;
      melhorMotivos = motivos;
    }
  }

  const nada: ResultadoDuplicata = {
    status: "new",
    confianca: null,
    correspondencia: null,
    score: 0,
    motivos: [],
  };
  if (!melhor || melhorScore < 24) return nada;

  let status: StatusDuplicata;
  let confianca: Confianca;
  if (melhorScore >= 95) {
    status = "exact_duplicate";
    confianca = "high";
  } else if (melhorScore >= 80) {
    status = "duplicate";
    confianca = "high";
  } else if (melhorScore >= 52) {
    status = "duplicate";
    confianca = "medium";
  } else if (melhorScore >= 32) {
    status = "possible";
    confianca = "low";
  } else {
    return nada;
  }

  return { status, confianca, correspondencia: melhor, score: melhorScore, motivos: melhorMotivos };
}

/* Palavras que dizem "isto foi um carregamento ELÉTRICO". Saem da regra de
   "Veículo" das REGRAS_IMPORTACAO, mas só a parte de eletricidade: galp,
   repsol, shell e companhia também são veículo e não são carga — pedir os kWh
   de um depósito de gasóleo era pior do que não sugerir nada. Sem os genéricos
   "carregamento"/"recarga": em português também são carregar saldo do telemóvel
   ou da conta, e apanhariam despesas que nada têm a ver com o carro.

   "powerdot" numa palavra só é o nome como aparece nos extratos reais; a lista
   das regras só tinha "power dot" com espaço. */
const PALAVRAS_CARGA = [
  "mobi.e",
  "mobie",
  "voltacharge",
  "carga elétrica",
  "carga electrica",
  "chargepoint",
  "ionity",
  "fastned",
  "power dot",
  "powerdot",
  "supercharger",
  "evio",
  "kwh",
];

/** Quanto de parecença chega para dar por reconhecido um local já cadastrado.
 *  Metade das palavras em comum: "IONITY GMBH" contra "Ionity A1" dá 0,5. */
const SIM_LOCAL_CARGA = 0.5;

export interface CargaReconhecida {
  /** A linha parece um carregamento elétrico. */
  ehCarga: boolean;
  /** Local já cadastrado que bate com a descrição — "" se nenhum bateu. */
  local: string;
}

/** Olha uma linha do extrato e diz se é candidata a recarga elétrica, e em que
 *  posto. Dois caminhos, do mais forte para o mais fraco:
 *
 *  1. bate com um local que o usuário já tem cadastrado (`cfg.locaisCarregamento`)
 *     — aí sabe-se também QUAL o posto;
 *  2. não bate com nenhum, mas o texto traz nome de rede de carregamento — dá
 *     para sugerir o destino, mas o local fica por escolher.
 *
 *  Só entradas negativas: uma carga é dinheiro a sair. */
export function reconhecerCarga(tx: LinhaExtrato, locais: string[]): CargaReconhecida {
  if (tx.valor >= 0) return { ehCarga: false, local: "" };

  const origL = (tx.descricao || "").toLowerCase();
  const normL = normalizarDescricao(tx.descricao);

  let melhorLocal = "";
  let melhorSim = 0;
  for (const local of locais) {
    const normLocal = normalizarDescricao(local);
    if (!normLocal) continue;
    // Peso das palavras em comum, e não "o nome do posto aparece na
    // descrição": um local de nome genérico como "Casa" está escrito dentro de
    // "CASA DAS RAÇÕES ANIMAIS", e isso não é carregamento nenhum. Assim,
    // quanto mais a descrição fala de outra coisa, menos ela vale.
    const sim = similaridadeDescricoes(normL, normLocal);
    if (sim >= SIM_LOCAL_CARGA && sim > melhorSim) {
      melhorSim = sim;
      melhorLocal = local;
    }
  }
  if (melhorLocal) return { ehCarga: true, local: melhorLocal };

  for (const kw of PALAVRAS_CARGA) {
    const fechaPalavra = /\s$/.test(kw);
    if (
      bateComoPalavra(normL, normalizarDescricao(kw), fechaPalavra) ||
      bateComoPalavra(origL, kw.trimEnd(), fechaPalavra)
    ) {
      return { ehCarga: true, local: "" };
    }
  }
  return { ehCarga: false, local: "" };
}

/** kWh prováveis desta recarga, a partir do que aquele posto costumava
 *  custar — devolve o texto do campo ("43,75"), ou "" quando não há por onde
 *  estimar.
 *
 *  O extrato traz o custo mas nunca a energia. O que o app sabe é o preço por
 *  kWh das cargas anteriores NAQUELE posto: com ele, custo ÷ preço dá os kWh
 *  sem ninguém escrever nada. Usa-se a carga mais recente do local, não uma
 *  média — o preço da eletricidade muda, e o valor de há um ano diria menos
 *  do que o do mês passado.
 *
 *  É um ponto de partida, não uma verdade: o campo continua editável. */
export function estimarKwh(custo: Cents, local: string, cargas: Abastecimento[]): string {
  const alvo = local.trim();
  if (!alvo) return "";
  let referencia: Abastecimento | null = null;
  for (const c of cargas) {
    if (c.local !== alvo || !c.precoKwh || c.precoKwh <= 0) continue;
    if (!referencia || c.data > referencia.data) referencia = c;
  }
  if (!referencia?.precoKwh) return "";
  const kwh = Math.round((custo / referencia.precoKwh) * 100) / 100;
  if (!Number.isFinite(kwh) || kwh <= 0) return "";
  return String(kwh).replace(".", ",");
}

export interface ContextoAnalise extends ContextoClassificacao {
  existentes: ExistenteParaDedup[];
  /** Postos de carregamento cadastrados, para reconhecer recargas. */
  locaisCarregamento: string[];
  /** Cargas já registadas — é delas que sai o preço por kWh de cada posto. */
  cargasHistorico: Abastecimento[];
  /** Para sugerir despesas fixas por pagar. Sem isto não se sugere nenhuma. */
  fixas?: DespesaFixa[];
  /** Cartões de crédito e o estado das faturas, para sugerir o cartão de um pagamento. */
  cartoesCredito?: string[];
  faturas?: ContextoFaturas;
}

/** Decisão final por linha (_impAnalyze): combina classificação + dedup. */
export function analisarLinha(tx: LinhaExtrato, id: number, ctx: ContextoAnalise): LinhaAnalisada {
  const classificacao = classificarLancamento(tx, ctx);
  const duplicata = verificarDuplicata(tx, ctx.existentes);

  let decisao: DecisaoLinha;
  if (duplicata.status === "exact_duplicate") decisao = "duplicata_provavel";
  else if (duplicata.status === "duplicate" && duplicata.confianca === "high")
    decisao = "duplicata_provavel";
  else if (duplicata.status !== "new") decisao = "revisao";
  else if (classificacao.confianca === "high" && !classificacao.incerto)
    decisao = "auto_classificada";
  else decisao = "nova";

  const acao: "import" | "skip" = duplicata.status === "new" ? "import" : "skip";

  // Recarga elétrica já vem sugerida como destino quando a linha tem cara
  // disso: falta sempre o kWh, que só o usuário sabe, e é a revisão que serve
  // para isso. Um toque no destino devolve a linha ao caminho normal.
  const carga = reconhecerCarga(tx, ctx.locaisCarregamento);

  // Bateu uma regra de transferência: dinheiro que muda de sítio entre contas
  // do próprio usuário, e não gasto nem ganho. Vale para os dois lados — o que
  // entra (a conta que recebe) e o que sai (a conta que manda). Antes só se
  // sugeria o lado de entrada, e as saídas iam parar a despesa comum, a inchar
  // o total de gastos com dinheiro que nunca saiu do bolso. Sugerido, não
  // imposto: um toque no destino devolve a linha ao caminho normal.
  const ehTransferencia = classificacao.tipo === "transferencia";

  // Pagamento da fatura do cartão: a regra de palavra-chave já o reconhece
  // ("PAGAMENTO CARTÃO DE CRÉDITO"), só faltava ter para onde o mandar. Como
  // despesa comum o dinheiro saía certo da conta, mas a aba Cartões nunca
  // ficava a saber que a fatura tinha sido paga.
  const ehPagamentoFatura = classificacao.tipo === "fatura";

  // Segunda passagem, só para transferências: o MESMO dinheiro pode já estar
  // no app pelo outro lado, lançado como despesa comum se esta linha é receita
  // (ou ao contrário) — por exemplo se foi registado antes de existir o
  // destino "transferência", ou pelo registo rápido. A comparação normal nunca
  // o encontra, porque só olha para existentes do mesmo sinal. Isto é aviso,
  // não veredito: nada fica bloqueado nem desmarcado por causa dele.
  const outraPonta = ehTransferencia
    ? (() => {
        const achado = verificarDuplicata(tx, ctx.existentes, true);
        return achado.status === "new" ? null : achado;
      })()
    : null;

  // Só sugestões (nunca marcam nem gravam): a fixa por pagar e o cartão do pagamento de fatura.
  const fixa =
    ctx.fixas && classificacao.tipo === "despesa" && !carga.ehCarga
      ? reconhecerFixa(tx, ctx.fixas, ctx.cartoesCredito ?? [])
      : null;
  const pagamento =
    ehPagamentoFatura && ctx.faturas && ctx.cartoesCredito
      ? reconhecerPagamentoFatura(tx, ctx.cartoesCredito, ctx.faturas)
      : null;

  return {
    id,
    data: tx.data,
    descricao: tx.descricao,
    valor: tx.valor,
    classificacao,
    duplicata,
    decisao,
    acao,
    // Categoria que a classificação não reconheceu começa VAZIA — a revisão
    // mostra "Sem categoria". O "Outros" que a classificação devolve no
    // fallback (ou quando a regra sugere uma categoria que a conta não tem, e
    // "Outros" também não está nas categorias dela) não é escolha nenhuma: a
    // revisão mostrava-o como se fosse. Ao gravar nada muda — o serviço grava
    // categoria vazia como "Outros", exatamente como antes.
    categoriaEscolhida:
      classificacao.motivo === "sem correspondência" ||
      (classificacao.tipo === "despesa" &&
        classificacao.categoria === "Outros" &&
        !ctx.categoriasConfiguradas.includes("Outros"))
        ? ""
        : (classificacao.categoria ?? ""),
    tipoEscolhido: classificacao.tipo === "receita" ? "receita" : "despesa",
    destino: carga.ehCarga
      ? "carga"
      : ehTransferencia
        ? "transferencia_cartao"
        : ehPagamentoFatura
          ? "pagamento_fatura"
          : "lancamento",
    contaEscolhida: "",
    notaEscolhida: "",
    localCarga: carga.local,
    kwhCarga: carga.ehCarga ? estimarKwh(Math.abs(tx.valor), carga.local, ctx.cargasHistorico) : "",
    // Só vêm preenchidas quando `transferenciaAprendida` reconheceu — as duas
    // contas de uma transferência já vista antes, sem o usuário escolher de
    // novo. Continuam editáveis: é sugestão, não imposição.
    contaOrigem: classificacao.contaOrigemSugerida ?? "",
    contaDestino: classificacao.contaDestinoSugerida ?? "",
    fatCartaoEscolhido: pagamento?.cartao ?? "",
    fatMesEscolhido: pagamento?.mes ?? mesDe(tx.data),
    outraPonta,
    ...(fixa ? { sugestaoFixa: fixa } : {}),
    ...(pagamento ? { sugestaoFatura: pagamento } : {}),
  };
}

/** Põe a mesma conta em todas as linhas, seja qual for o destino de cada uma.
 *  O extrato costuma ser todo da mesma conta, e escolhê-la linha a linha era o
 *  trabalho repetido da página de importação.
 *
 *  Cada destino guarda a conta no seu campo: o lançamento normal em
 *  `contaEscolhida`; o pagamento de fatura em `contaOrigem` (de onde saiu).
 *
 *  A transferência é a única com duas contas, e só se sabe QUAL desta linha é
 *  "esta conta" pelo sinal: numa saída (débito) é a origem; numa entrada
 *  (crédito), é o destino — a outra ponta é sempre a OUTRA conta, nunca esta.
 *  Só mexe no lado que é "esta conta"; o outro lado fica como estava —
 *  crucial quando `transferenciaAprendida` já resolveu as duas contas de uma
 *  transferência recorrente (utils/importacao.ts): sobrescrever aqui também
 *  apagava a contraparte certa e deixava as duas pontas na mesma conta.
 *
 *  Fica de fora a recarga, que hoje não grava conta nenhuma.
 *
 *  Sobrescreve o que já lá estava, como o "marcar tudo" faz com a ação, e mexe
 *  em todas as linhas e não só nas marcadas para importar — assim uma linha que
 *  volte a ser marcada depois já vem com a conta certa. */
export function aplicarContaATodas(linhas: LinhaAnalisada[], conta: string): LinhaAnalisada[] {
  return linhas.map((l) => {
    if (l.destino === "lancamento") return { ...l, contaEscolhida: conta };
    if (l.destino === "pagamento_fatura") return { ...l, contaOrigem: conta };
    if (l.destino === "transferencia_cartao") {
      return l.valor >= 0 ? { ...l, contaDestino: conta } : { ...l, contaOrigem: conta };
    }
    return l;
  });
}
