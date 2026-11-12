import { describe, expect, test } from "vitest";
import { partirNegrito, textoSimples } from "./partirNegrito";

const n = (texto: string) => ({ texto, negrito: false });
const g = (texto: string) => ({ texto, negrito: true });

describe("partirNegrito", () => {
  test("texto sem etiquetas fica num só segmento; vazio não dá nenhum", () => {
    expect(partirNegrito("olá")).toEqual([n("olá")]);
    expect(partirNegrito("")).toEqual([]);
  });

  test("<b>…</b> dá negrito e o resto não", () => {
    expect(partirNegrito("a <b>b</b> c")).toEqual([n("a "), g("b"), n(" c")]);
    expect(partirNegrito("<b>só</b>")).toEqual([g("só")]);
    expect(partirNegrito("<b>um</b><b>dois</b>")).toEqual([g("umdois")]);
  });

  test("descodifica &lt; &gt; &quot; e, por último, &amp;", () => {
    expect(partirNegrito("&lt;img onerror=x&gt; &amp; &quot;")).toEqual([n('<img onerror=x> & "')]);
    // Descodificar o &amp; primeiro daria «<»; fica o texto «&lt;» que a pessoa escreveu.
    expect(partirNegrito("&amp;lt;")).toEqual([n("&lt;")]);
    expect(partirNegrito("&amp;amp;")).toEqual([n("&amp;")]);
    expect(partirNegrito("<b>R&amp;D</b>")).toEqual([g("R&D")]);
  });

  test("uma etiqueta escapada não abre negrito", () => {
    expect(partirNegrito("&lt;b&gt;x&lt;/b&gt;")).toEqual([n("<b>x</b>")]);
  });

  test("outras etiquetas e entidades desconhecidas ficam como texto", () => {
    expect(partirNegrito("a<i>b</i>c &foo; &#39; &nbsp;")).toEqual([
      n("a<i>b</i>c &foo; &#39; &nbsp;"),
    ]);
    // `<b class='y'>` não é `<b>`: fica literal; o `</b>` que vem a seguir é um fecho a mais.
    expect(partirNegrito("<B>x</B> <b class='y'>z</b>")).toEqual([n("<B>x</B> <b class='y'>z")]);
    expect(partirNegrito("<script>alert(1)</script>")).toEqual([n("<script>alert(1)</script>")]);
  });

  test("<b> sem fecho é negrito até ao fim", () => {
    expect(partirNegrito("a <b>b c")).toEqual([n("a "), g("b c")]);
  });

  test("<b> dentro de <b> achata-se; </b> a mais ignora-se", () => {
    expect(partirNegrito("<b>a<b>b</b>c</b>d")).toEqual([g("abc"), n("d")]);
    expect(partirNegrito("a</b>b")).toEqual([n("ab")]);
  });

  test("<b></b> vazio não deixa segmento", () => {
    expect(partirNegrito("a<b></b>b")).toEqual([n("ab")]);
  });

  test("textoSimples junta o texto sem negrito", () => {
    expect(textoSimples(partirNegrito("Gastou <b>€ 1,00</b> em <b>R&amp;D</b>."))).toBe(
      "Gastou € 1,00 em R&D.",
    );
  });
});
