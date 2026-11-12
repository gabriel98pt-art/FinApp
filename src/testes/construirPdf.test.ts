// A prova com o pdf.js VERDADEIRO (em Node): o PDF que `construirPdf` faz a partir das páginas dos
// casos de paridade devolve, ao ser lido, as mesmas linhas escritas à mão. É o que a WebView da
// app nativa faz, sem o telemóvel. A fonte do teste de esforço (`fontes`) não se prova aqui (a
// licença não deixa pô-la no repositório): usa-se uma fonte falsa só para o PDF continuar legível.
import { describe, expect, test } from "vitest";
import { linhasDoPdf, type ItemTexto } from "../utils/importacao/extrairExtratoPdf";
import { CASOS_PDF } from "./casosPdf";
import { construirPdf } from "./construirPdf";

/** Um fluxo zlib válido só com blocos «armazenados» (sem comprimir de facto): chega para provar o
 *  filtro Flate sem módulos do Node. */
function zlibSemCompressao(dados: Uint8Array): Uint8Array {
  const blocos = Math.max(1, Math.ceil(dados.length / 65535));
  const saida = new Uint8Array(2 + dados.length + blocos * 5 + 4);
  saida.set([0x78, 0x01]);
  let pos = 2;
  for (let b = 0; b < blocos; b++) {
    const parte = dados.subarray(b * 65535, (b + 1) * 65535);
    saida.set(
      [
        b === blocos - 1 ? 1 : 0,
        parte.length & 255,
        parte.length >> 8,
        ~parte.length & 255,
        (~parte.length >> 8) & 255,
      ],
      pos,
    );
    saida.set(parte, pos + 5);
    pos += 5 + parte.length;
  }
  let a = 1;
  let b2 = 0;
  for (const byte of dados) {
    a = (a + byte) % 65521;
    b2 = (b2 + a) % 65521;
  }
  saida.set([b2 >> 8, b2 & 255, a >> 8, a & 255], pos);
  return saida;
}

/** Lê o PDF como a página da WebView (sem fontes, página limpa, documento destruído). */
async function lerComPdfjs(pdf: Uint8Array): Promise<ItemTexto[][]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const tarefa = pdfjs.getDocument({
    data: new Uint8Array(pdf),
    disableFontFace: true,
  });
  try {
    const doc = await tarefa.promise;
    const paginas: ItemTexto[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pagina = await doc.getPage(n);
      const leitor = pagina.streamTextContent().getReader();
      const itens: ItemTexto[] = [];
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        for (const i of value.items)
          if ("str" in i) itens.push({ str: i.str, transform: i.transform });
      }
      paginas.push(itens);
      pagina.cleanup();
    }
    return paginas;
  } finally {
    await tarefa.destroy();
  }
}

describe("construirPdf + pdf.js em Node", () => {
  for (const c of CASOS_PDF) {
    test(`${c.nome}: o PDF dá as linhas escritas à mão`, async () => {
      const bytes = construirPdf(c.paginas);
      expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
      expect(linhasDoPdf(await lerComPdfjs(bytes))).toEqual(c.esperado);
    });
  }

  test("cada item volta na mesma posição X e Y (o pdf.js pode partir um item nos espaços)", async () => {
    const lidas = (await lerComPdfjs(construirPdf(CASOS_PDF[0].paginas)))[0];
    for (const original of CASOS_PDF[0].paginas[0]) {
      const [x, y] = [original.transform[4], original.transform[5]];
      const naPosicao = lidas.filter(
        (i) => Math.abs(i.transform[4] - x) < 0.01 && Math.abs(i.transform[5] - y) < 0.01,
      );
      expect(naPosicao.length, original.str).toBeGreaterThan(0);
      expect(original.str.startsWith(naPosicao[0].str.trim()), original.str).toBe(true);
    }
  });

  test("várias páginas, e uma fonte embutida em cada uma (com filtro Flate) não estraga a leitura", async () => {
    const pagina = CASOS_PDF[4].paginas[0];
    const bytes = construirPdf([pagina, pagina, pagina], {
      fontes: [new Uint8Array(2000).fill(1)],
      comprimir: zlibSemCompressao,
    });
    const lidas = await lerComPdfjs(bytes);
    expect(lidas).toHaveLength(3);
    // O texto livre ignora linhas repetidas: as três páginas iguais dão as linhas uma só vez.
    expect(linhasDoPdf(lidas)).toEqual(CASOS_PDF[4].esperado);
  });
});
