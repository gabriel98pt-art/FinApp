// Página da WebView escondida que lê PDFs com o mesmo pdf.js da web e devolve `ItemTexto[][]`
// (o que os leitores por banco de `src/utils/importacao/extrairExtratoPdf.ts` esperam).
//
// O código do pdf.js vai dentro da própria página (sem rede, sem ficheiros: um módulo importado
// de `file://` esbarra no CORS do WKWebView). Importa-se por URL de Blob. O worker corre na
// página (modo "worker falso": o módulo do worker regista `globalThis.pdfjsWorker`), por isso
// não há `new Worker`.
//
// A leitura da página repete a de `extrairExtratoPdf` (sem fontes, página limpa assim que lida,
// documento destruído no fim). Duplicada porque corre em JavaScript puro dentro da WebView;
// na P6 passa a haver um só sítio.

/** Texto que cabe dentro de um `<script>`: JSON, com `<` escapado para nunca fechar a tag. */
function paraScript(texto: string): string {
  return JSON.stringify(texto).replace(/</g, "\\u003c");
}

export function criarHtmlLeitorPdf(codigo: { leitor: string; trabalhador: string }): string {
  return `<!doctype html><html><head><meta charset="utf-8"></head><body><script>
const LEITOR = ${paraScript(codigo.leitor)};
const TRABALHADOR = ${paraScript(codigo.trabalhador)};
function enviar(mensagem) { window.ReactNativeWebView.postMessage(JSON.stringify(mensagem)); }
async function importar(codigo) {
  const url = URL.createObjectURL(new Blob([codigo], { type: "text/javascript" }));
  try { return await import(url); } finally { URL.revokeObjectURL(url); }
}
let pdfjs;
const preparado = (async () => {
  await importar(TRABALHADOR);
  pdfjs = await importar(LEITOR);
})();
preparado.then(
  () => enviar({ tipo: "pronto" }),
  (e) => enviar({ tipo: "erro", id: 0, mensagem: String(e) }),
);
window.lerPdf = async function (id, base64) {
  let tarefa;
  try {
    await preparado;
    const dados = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    tarefa = pdfjs.getDocument({ data: dados, disableFontFace: true });
    const pdf = await tarefa.promise;
    const paginas = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const pagina = await pdf.getPage(n);
      const leitor = pagina.streamTextContent().getReader();
      const itens = [];
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        for (const item of value.items) {
          if ("str" in item) itens.push({ str: item.str, transform: item.transform });
        }
      }
      paginas.push(itens);
      pagina.cleanup();
    }
    enviar({ tipo: "itens", id, paginas });
  } catch (e) {
    enviar({ tipo: "erro", id, mensagem: String(e) });
  } finally {
    if (tarefa) await tarefa.destroy();
  }
};
</script></body></html>`;
}
