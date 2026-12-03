// Extratos OFX (e QFX) dos bancos, em SGML (v1, o mais comum no Brasil) e em XML (v2): do ficheiro
// às linhas do extrato que a importação já conhece (`LinhaExtrato`), para acabarem na mesma
// revisão e na mesma deteção de duplicados do CSV. Lógica pura, escrita à mão (sem dependências).
// Cada movimento é um `STMTTRN`, tanto no extrato de conta (`STMTRS`) como no do cartão
// (`CCSTMTRS`): a leitura não precisa de os distinguir.
//
// Convenções (o que o OFX manda): `TRNAMT` negativo é saída, positivo é entrada, com ponto
// decimal; `DTPOSTED` é `AAAAMMDD[HHMMSS[.XXX][fuso]]` e só se usa o dia do ficheiro, sem converter
// o fuso (senão uma meia-noite de Brasília saltava de dia). Quem manda no sinal é o `TRNAMT`: o
// `TRNTYPE` só dá a descrição quando faltam `NAME` e `MEMO`. Se um banco escrever compras com
// valor positivo, aparecem como entradas e a pessoa corrige na revisão.
import type { LinhaExtrato } from "@partilhado/types";
import { dataValida } from "@partilhado/utils/lancamentos/montarRegisto";
import { decodificarTexto } from "@partilhado/utils/importacao/ficheiroImportacao";

export const MSG_OFX_INVALIDO = "Este ficheiro não parece um extrato OFX válido.";
export const MSG_OFX_SEM_MOVIMENTOS =
  "O extrato OFX não tem nenhum movimento que a app consiga ler.";

export type LeituraOfx = { ok: true; linhas: LinhaExtrato[] } | { ok: false; erro: string };

/** Windows-1252 nos bytes 0x80 a 0x9F (o resto é igual ao Latin-1); 0 = byte sem carácter. */
const CP1252_ALTO = [
  0x20ac, 0, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152,
  0, 0x017d, 0, 0, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161,
  0x203a, 0x0153, 0, 0x017e, 0x0178,
];

function windows1252(bytes: Uint8Array): string {
  const partes: string[] = [];
  for (let i = 0; i < bytes.length; i += 4096) {
    const trecho = Array.from(bytes.subarray(i, i + 4096), (b) =>
      b >= 0x80 && b <= 0x9f ? CP1252_ALTO[b - 0x80] || 0xfffd : b,
    );
    partes.push(String.fromCharCode(...trecho));
  }
  return partes.join("");
}

/** Os bytes do OFX como texto. Os bancos brasileiros exportam muitas vezes em Windows-1252
 *  (`CHARSET:1252` no cabeçalho): lido como UTF-8 dava «Ã§» no lugar de «ç». Com BOM ou UTF-8
 *  válido, UTF-8; senão, Windows-1252 (o Latin-1 cabe lá dentro). */
export function decodificarOfx(bytes: Uint8Array): string {
  const utf8 = decodificarTexto(bytes);
  if (!utf8.includes("�")) return utf8;
  return windows1252(bytes);
}

const ENTIDADES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const semEntidades = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteira, nome: string) => {
    if (nome[0] === "#") {
      const n = nome[1].toLowerCase() === "x" ? parseInt(nome.slice(2), 16) : Number(nome.slice(1));
      return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : inteira;
    }
    return ENTIDADES[nome.toLowerCase()] ?? inteira;
  });

/** `-1234.56` ou `1.234,56` para cêntimos, só com inteiros (sem vírgula flutuante). `null` se não
 *  for um número com no máximo dois decimais com valor. O OFX manda ponto decimal; uma vírgula
 *  decimal (alguns bancos) também se aceita. Com ponto e vírgula, o último é o decimal. */
export function centimosDoOfx(texto: string): number | null {
  let s = texto.replace(/\s/g, "");
  const negativo = s.startsWith("-");
  if (negativo || s.startsWith("+")) s = s.slice(1);
  // Só estes quatro formatos; `1.2.3` e `1.234` (milhar ou decimal?) são ambíguos e recusam-se.
  if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(?:,\d{3})+\.\d+$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d+,\d+$/.test(s)) s = s.replace(",", ".");
  else if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
  const [inteira, decimais = ""] = s.split(".");
  // Casas a mais só se forem zeros (`12.5000`); `12.345` não é dinheiro.
  if (/[1-9]/.test(decimais.slice(2))) return null;
  const cents = Number(inteira) * 100 + Number(decimais.slice(0, 2).padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) return null;
  return negativo ? -cents : cents;
}

/** `DTPOSTED` para `AAAA-MM-DD` (só o dia escrito, o fuso ignora-se). */
function dataDoOfx(texto: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(texto.trim());
  if (!m) return null;
  const data = `${m[1]}-${m[2]}-${m[3]}`;
  return dataValida(data) ? data : null;
}

/** A descrição: `MEMO` costuma ser a completa e `NAME` a abreviada; junta-se se forem diferentes. */
function descricaoDoOfx(c: Record<string, string>): string {
  const nome = (c.NAME ?? "").trim();
  const memo = (c.MEMO ?? "").trim();
  const base =
    nome && memo && !memo.toLowerCase().includes(nome.toLowerCase())
      ? `${nome} - ${memo}`
      : memo || nome;
  return (base || c.TRNTYPE || "").replace(/\s+/g, " ").trim();
}

/** Lê o texto de um OFX. Nunca lança: um ficheiro estranho dá a frase do porquê. */
export function lerExtratoOfx(texto: string): LeituraOfx {
  const inicio = texto.search(/<OFX[\s>]/i);
  if (inicio < 0) return { ok: false, erro: MSG_OFX_INVALIDO };

  const linhas: LinhaExtrato[] = [];
  const vistos = new Set<string>();
  let atual: Record<string, string> | null = null;

  const fechar = () => {
    if (!atual) return;
    const campos = atual;
    atual = null;
    const data = dataDoOfx(campos.DTPOSTED ?? "");
    const valor = centimosDoOfx(campos.TRNAMT ?? "");
    if (!data || valor === null || valor === 0) return;
    // O mesmo FITID com a mesma data e o mesmo valor é o mesmo movimento repetido no ficheiro.
    // (Um banco que reuse o FITID para outro valor não perde nada.)
    if (campos.FITID) {
      const chave = `${campos.FITID}|${data}|${valor}`;
      if (vistos.has(chave)) return;
      vistos.add(chave);
    }
    linhas.push({ data, descricao: descricaoDoOfx(campos), valor });
  };

  // Cada etiqueta e o texto até à seguinte: serve ao SGML (folhas sem fecho) e ao XML.
  const etiquetas = /<(\/?)([A-Za-z][A-Za-z0-9_.]*)(?![A-Za-z0-9_.])[^<>]*>([^<]*)/g;
  const fechamLista = new Set(["BANKTRANLIST", "STMTRS", "CCSTMTRS", "STMTTRNRS", "CCSTMTTRNRS"]);
  for (const m of texto.slice(inicio).matchAll(etiquetas)) {
    const nome = m[2].toUpperCase();
    if (m[1]) {
      if (nome === "STMTTRN" || fechamLista.has(nome)) fechar();
    } else if (nome === "STMTTRN") {
      fechar();
      atual = {};
    } else if (atual) {
      const valor = semEntidades(m[3]).trim();
      // Só a primeira vez: `NAME` dentro de `PAYEE` ou de `CCACCTTO` não substitui o do movimento.
      if (valor && atual[nome] === undefined) atual[nome] = valor;
    }
  }
  fechar();

  return linhas.length > 0 ? { ok: true, linhas } : { ok: false, erro: MSG_OFX_SEM_MOVIMENTOS };
}
