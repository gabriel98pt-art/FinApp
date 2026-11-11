import type { Cents } from "@partilhado/types";
import { aplicarTecla } from "@partilhado/utils/dinheiro/campoMoeda";
import { parseMoney } from "@partilhado/utils/dinheiro/money";

// O TextInput do RN não dá a tecla premida (o `onKeyPress` não é fiável no
// Android com teclado de software): dá o texto novo. Esta função recupera a
// intenção comparando o texto novo com o que o campo mostrava, para os campos
// de dígitos (dinheiro) manterem a regra do web: o dígito entra pela
// direita e empurra os outros. O cursor fica sempre no fim do campo.

export type Entrada =
  | { tipo: "tecla"; tecla: string } // um dígito ou "Backspace"
  | { tipo: "vazio" } // o texto todo foi apagado
  | { tipo: "colado"; texto: string }; // texto inserido de uma vez (colar)

const soDigitos = (t: string) => t.replace(/\D/g, "");

/** `null` = nada a fazer (o texto só mudou em separadores). */
export function interpretarEntrada(mostrado: string, texto: string): Entrada | null {
  if (texto === mostrado) return null;
  if (texto === "") return { tipo: "vazio" };
  const antes = soDigitos(mostrado);
  const depois = soDigitos(texto);
  if (depois === antes && texto.length < mostrado.length) return null;
  if (depois.length === antes.length + 1 && depois.startsWith(antes)) {
    return { tipo: "tecla", tecla: depois.slice(-1) };
  }
  if (texto.length < mostrado.length && depois === antes.slice(0, -1)) {
    return { tipo: "tecla", tecla: "Backspace" };
  }
  // Colar: o texto novo é o mostrado com o colado no fim (ou no princípio).
  if (texto.startsWith(mostrado)) return { tipo: "colado", texto: texto.slice(mostrado.length) };
  if (texto.endsWith(mostrado)) {
    return { tipo: "colado", texto: texto.slice(0, texto.length - mostrado.length) };
  }
  return { tipo: "colado", texto };
}

/** O valor em cêntimos depois de o campo de dinheiro receber `texto` (o que o `TextInput`
 *  entrega) quando mostrava `mostrado` e valia `valor`. `undefined` = nada a mudar;
 *  `null` = campo esvaziado. Cada dígito entra pela direita (a regra de `aplicarTecla`) e
 *  texto colado passa por `parseMoney`, sempre em valor absoluto. */
export function valorAposEntrada(
  valor: Cents | null,
  mostrado: string,
  texto: string,
): Cents | null | undefined {
  const e = interpretarEntrada(mostrado, texto);
  if (!e) return undefined;
  if (e.tipo === "vazio") return null;
  if (e.tipo === "tecla") return aplicarTecla(valor, e.tecla);
  const lido = parseMoney(e.texto);
  return lido === null ? undefined : Math.abs(lido);
}
