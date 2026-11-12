import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import { criarHtmlLeitorPdf, CSP_LEITOR } from "./htmlLeitorPdf";

describe("criarHtmlLeitorPdf", () => {
  const html = criarHtmlLeitorPdf({
    leitor: 'const a = "</script><b>";',
    trabalhador: "export const WorkerMessageHandler = 1;",
  });

  it("nunca fecha o <script> por causa do código embutido", () => {
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });

  it("embute o código como texto recuperável", () => {
    const m = /const LEITOR = (".*");\n/.exec(html);
    expect(m).not.toBeNull();
    expect(JSON.parse(m![1])).toBe('const a = "</script><b>";');
  });

  it("expõe o envio por pedaços e a leitura, e avisa quando está pronto", () => {
    expect(html).toContain("window.iniciarPdf");
    expect(html).toContain("window.pedacoPdf");
    expect(html).toContain("window.lerPdf");
    expect(html).toContain('tipo: "pronto"');
  });

  it("sem rede: a política de conteúdo é só scripts inline e de Blob", () => {
    expect(CSP_LEITOR).toBe("default-src 'none'; script-src 'unsafe-inline' blob:");
    expect(html).toContain(
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:">`,
    );
    // A política vem antes de qualquer script.
    expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<script>"));
  });

  it("lê como a web (sem fontes, sem eval) e limpa e destrói", () => {
    expect(html).toContain("disableFontFace: true");
    expect(html).toContain("isEvalSupported: false");
    expect(html).toContain("pagina.cleanup()");
    expect(html).toContain("await tarefa.destroy()");
  });

  it("recusa páginas a mais antes de ler qualquer uma, e pára nos itens a mais", () => {
    expect(html).toContain(`const MAX_PAGINAS = ${LIMITES_IMPORTACAO.paginasPdf};`);
    expect(html).toContain(`const MAX_ITENS = ${LIMITES_IMPORTACAO.itensPdf};`);
    const aposAbrir = html.indexOf("await tarefa.promise");
    const recusa = html.indexOf("pdf.numPages > MAX_PAGINAS");
    const primeiraPagina = html.indexOf("pdf.getPage(n)");
    expect(aposAbrir).toBeGreaterThan(0);
    expect(recusa).toBeGreaterThan(aposAbrir);
    expect(primeiraPagina).toBeGreaterThan(recusa);
    expect(html).toContain("total > MAX_ITENS");
  });

  it("avisa o progresso a cada página", () => {
    expect(html).toContain('enviar({ tipo: "progresso", id, pagina: n, total: pdf.numPages })');
  });

  it("nunca descodifica o ficheiro inteiro de uma vez", () => {
    expect(html).not.toContain("Uint8Array.from(atob");
    expect(html).toContain("new Uint8Array(bytes)");
  });
});
