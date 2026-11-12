// Exportar a Caixa de saída (P9d): o texto que a pessoa partilha para alguém a ajudar a recuperar o
// que o servidor recusou ou o que a app não conseguiu ler. Função pura: recebe o que o outbox leu
// (`lerQuarentena` e `lerCopiasBrutas`, nada mais do armazém: a sessão do Firebase guarda tokens) e
// devolve o JSON legível. Sem uid e sem e-mail: a `chave` de cada cópia (leva o uid) troca-se pela
// `origem`, e por defesa qualquer ocorrência do uid ou do e-mail no texto final sai como `{uid}` e
// `{email}`. As datas vêm de fora (`agora`) para o resultado ser testável.
import type { EntradaOutbox } from "@partilhado/services/outbox";
import type { Currency } from "@partilhado/types";
import { descreverEntrada } from "./descreverEntrada";

/** Versão do formato do texto; sobe se um campo mudar de sentido. */
export const FORMATO_EXPORTACAO_CAIXA = 1;

interface Entrada {
  quarentena: readonly EntradaOutbox[];
  /** O que `lerCopiasBrutas` devolveu. Lê JSON do disco sem o validar, por isso entra como
   *  `unknown` e cada cópia é conferida aqui. */
  copias: readonly unknown[];
  uid: string;
  email: string | null;
  moeda: Currency;
  agora: number;
}

/** De que parte da caixa veio a cópia (as chaves são as de `outbox.ts`; a que não se reconhece é
 *  «outra», que é seguro). */
function origemDe(chave: unknown, uid: string): "fila" | "quarentena" | "outra" {
  if (chave === `finapp_outbox_${uid}`) return "fila";
  if (chave === `finapp_outbox_quarentena_${uid}`) return "quarentena";
  return "outra";
}

/** ISO, ou `null` se o número não for uma data (nunca lança). */
function iso(ms: unknown): string | null {
  if (typeof ms !== "number") return null;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function copiaExportavel(c: unknown, uid: string) {
  const o = typeof c === "object" && c !== null ? (c as Record<string, unknown>) : null;
  if (o && typeof o.bruto === "string") {
    return { origem: origemDe(o.chave, uid), guardadoEm: iso(o.guardadoEm), bruto: o.bruto };
  }
  // Uma cópia que nem tem a forma esperada não se perde: vai como texto, de origem «outra».
  return { origem: "outra" as const, guardadoEm: null, bruto: JSON.stringify(c) };
}

const escapar = (texto: string) => JSON.stringify(texto).slice(1, -1);

const literal = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `c` em letra minúscula ou maiúscula, se for uma letra simples. */
function qualquerCaixa(c: string): string {
  const [min, mai] = [c.toLowerCase(), c.toUpperCase()];
  return min !== mai && min.length === 1 && mai.length === 1 ? `[${min}${mai}]` : literal(c);
}

/** Expressão regular de um texto. Cada caractere pode vir de seguida ou como escape `\uXXXX`: o
 *  `bruto` de uma cópia é texto de JSON do armazém e, se alguém o escreveu com escapes, o texto
 *  final traz a barra dobrada (`\\u0061`). Com `insensivel` as letras valem nas duas caixas. */
function padrao(texto: string, insensivel: boolean): string {
  // Por unidades de 16 bits, como o JSON escreve os escapes (um par substituto são dois).
  return texto
    .split("")
    .map((c) => {
      const formas = insensivel ? new Set([c, c.toLowerCase(), c.toUpperCase()]) : new Set([c]);
      const escapes = [...formas]
        .filter((f) => f.length === 1)
        .map(
          (f) =>
            String.raw`\\\\u` +
            [...f.charCodeAt(0).toString(16).padStart(4, "0")].map(qualquerCaixa).join(""),
        );
      return `(?:${insensivel ? qualquerCaixa(c) : literal(c)}|${escapes.join("|")})`;
    })
    .join("");
}

export function montarExportacaoCaixa({
  quarentena,
  copias,
  uid,
  email,
  moeda,
  agora,
}: Entrada): string {
  const objeto = {
    app: "FinApp",
    formato: FORMATO_EXPORTACAO_CAIXA,
    exportadoEm: iso(agora),
    quarentena: quarentena.map((e) => {
      const { linhas, resto } = descreverEntrada(e, moeda);
      return {
        criadoEm: iso(e.criadoEm),
        descricao: resto > 0 ? [...linhas, `e mais ${resto}`] : linhas,
        patch: e.patch,
      };
    }),
    copiasBrutas: copias.map((c) => copiaExportavel(c, uid)),
  };
  const texto = JSON.stringify(objeto, null, 2);
  // Por defesa: o uid e o e-mail nunca saem, esteja onde estiver (um patch, o texto de uma cópia).
  // Procuram-se no texto já escrito, por isso com o escape do JSON; numa só passagem (o `{email}`
  // posto por uma troca não volta a ser mexido por outra) e o mais comprido primeiro. Vazio nunca
  // se procura. O e-mail não distingue maiúsculas (a sessão pode ter «Ana@...» e o texto «ana@...»);
  // o uid distingue. Os dois apanham-se também escritos com escapes `\uXXXX` (ver `padrao`).
  const alvos = [
    { texto: escapar(uid), marca: "{uid}", insensivel: false },
    { texto: email ? escapar(email) : "", marca: "{email}", insensivel: true },
  ]
    .filter((a) => a.texto !== "")
    .sort((a, b) => b.texto.length - a.texto.length);
  if (alvos.length === 0) return texto;
  const regex = new RegExp(alvos.map((a) => `(${padrao(a.texto, a.insensivel)})`).join("|"), "g");
  // Um grupo por alvo: o que encontrou diz qual foi.
  return texto.replace(
    regex,
    (achado, ...grupos: unknown[]) =>
      alvos.find((_, i) => grupos[i] !== undefined)?.marca ?? achado,
  );
}
