import { criarHtmlLeitorPdf } from "./htmlLeitorPdf";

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

  it("expõe lerPdf e avisa quando está pronto", () => {
    expect(html).toContain("window.lerPdf");
    expect(html).toContain('tipo: "pronto"');
  });
});
