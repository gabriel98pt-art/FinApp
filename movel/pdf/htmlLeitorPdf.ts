// Página da WebView escondida que lê PDFs com o mesmo pdf.js da web e devolve `ItemTexto[][]`
// (o que `linhasDoPdf` de `src/utils/importacao/extrairExtratoPdf.ts` espera).
//
// O código do pdf.js vai dentro da própria página (sem rede, sem ficheiros: um módulo importado
// de `file://` esbarra no CORS do WKWebView). Importa-se por URL de Blob. O worker corre na
// página (modo "worker falso": o módulo do worker regista `globalThis.pdfjsWorker`), por isso
// não há `new Worker`.
//
// Segurança: a página não tem rede (CSP `default-src 'none'`; só scripts inline e de Blob), e um
// PDF é entrada não confiável. O PDF chega por pedaços (`iniciarPdf`, `pedacoPdf`, `lerPdf`),
// cada um descodificado para um `Uint8Array` já reservado: nunca há uma cópia do ficheiro inteiro
// em texto dentro da página.
//
// A leitura repete o ciclo de `extrairExtratoPdf` (sem fontes, página limpa assim que lida,
// documento destruído no fim). Duplicada porque corre em JavaScript puro dentro da WebView: a
// ESCOLHA do banco é que está num só sítio (`linhasDoPdf`, do lado da app).
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";

/** Política de conteúdo da página: nada de rede, nem imagens, nem estilos, nem ligações. */
export const CSP_LEITOR =
  "default-src 'none'; script-src 'unsafe-inline' blob:; base-uri 'none'; form-action 'none'";

/** Texto que cabe dentro de um `<script>`: JSON, com `<` escapado para nunca fechar a tag. */
function paraScript(texto: string): string {
  return JSON.stringify(texto).replace(/</g, "\\u003c");
}

export function criarHtmlLeitorPdf(codigo: { leitor: string; trabalhador: string }): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP_LEITOR}"></head><body><script>
const LEITOR = ${paraScript(codigo.leitor)};
const TRABALHADOR = ${paraScript(codigo.trabalhador)};
const MAX_PAGINAS = ${LIMITES_IMPORTACAO.paginasPdf};
const MAX_ITENS = ${LIMITES_IMPORTACAO.itensPdf};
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

// O PDF chega aos pedaços e escreve-se num Uint8Array reservado de uma vez.
let recebido = null;
function falhar(id, codigo, e) {
  recebido = null;
  enviar({ tipo: "erro", id, codigo, mensagem: String(e) });
}
window.iniciarPdf = function (id, bytes) {
  try {
    recebido = { id, dados: new Uint8Array(bytes), pos: 0 };
  } catch (e) {
    falhar(id, "invalido", e);
  }
};
window.pedacoPdf = function (id, base64) {
  try {
    if (!recebido || recebido.id !== id) return;
    const texto = atob(base64);
    if (recebido.pos + texto.length > recebido.dados.length) throw new Error("pedaço a mais");
    for (let i = 0; i < texto.length; i++) recebido.dados[recebido.pos + i] = texto.charCodeAt(i);
    recebido.pos += texto.length;
  } catch (e) {
    falhar(id, "invalido", e);
  }
};
window.lerPdf = async function (id) {
  let tarefa;
  try {
    await preparado;
    if (!recebido || recebido.id !== id || recebido.pos !== recebido.dados.length) {
      throw new Error("PDF incompleto");
    }
    const dados = recebido.dados;
    recebido = null;
    tarefa = pdfjs.getDocument({ data: dados, disableFontFace: true, isEvalSupported: false, useWasm: false });
    const pdf = await tarefa.promise;
    // Páginas a mais: recusa antes de ler qualquer uma.
    if (pdf.numPages > MAX_PAGINAS) {
      enviar({ tipo: "erro", id, codigo: "paginas", mensagem: "paginas" });
      return;
    }
    const paginas = [];
    let total = 0;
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
        total += value.items.length;
        if (total > MAX_ITENS) {
          enviar({ tipo: "erro", id, codigo: "itens", mensagem: "itens" });
          return;
        }
      }
      paginas.push(itens);
      pagina.cleanup();
      enviar({ tipo: "progresso", id, pagina: n, total: pdf.numPages });
    }
    enviar({ tipo: "itens", id, paginas });
  } catch (e) {
    enviar({ tipo: "erro", id, codigo: "invalido", mensagem: String(e) });
  } finally {
    if (tarefa) await tarefa.destroy();
  }
};
</script></body></html>`;
}
