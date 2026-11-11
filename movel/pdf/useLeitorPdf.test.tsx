import { act, render } from "@testing-library/react-native";
import { controle } from "./webviewFalso";
import { useLeitorPdf, type LeitorPdf } from "./useLeitorPdf";

jest.mock("react-native-webview", () => jest.requireActual("./webviewFalso"));
const mockCodigo = jest.fn();
jest.mock("./recursos", () => ({ carregarCodigoPdfjs: () => mockCodigo() }));

function Sonda({ aoMontar }: { aoMontar: (l: LeitorPdf) => void }) {
  const leitor = useLeitorPdf();
  aoMontar(leitor);
  return leitor.vista;
}

const enviar = (m: object) => act(() => controle.atual?.enviar(m));
const injetado = controle.injetado;

describe("useLeitorPdf", () => {
  beforeEach(() => {
    injetado.length = 0;
    mockCodigo.mockReset();
  });

  it("espera pelo 'pronto', pede a leitura e devolve as páginas", async () => {
    mockCodigo.mockResolvedValue({ leitor: "a", trabalhador: "b" });
    let leitor!: LeitorPdf;
    await render(<Sonda aoMontar={(l) => (leitor = l)} />);
    const resultado = leitor.ler("QUJD");
    expect(injetado).toHaveLength(0);
    await enviar({ tipo: "pronto" });
    await Promise.resolve();
    expect(injetado).toEqual(['window.lerPdf(1, "QUJD"); true;']);
    const paginas = [[{ str: "x", transform: [0, 0, 0, 0, 1, 2] }]];
    await enviar({ tipo: "itens", id: 1, paginas });
    await expect(resultado).resolves.toEqual(paginas);
  });

  it("recusa a leitura com o erro devolvido pela página", async () => {
    mockCodigo.mockResolvedValue({ leitor: "a", trabalhador: "b" });
    let leitor!: LeitorPdf;
    await render(<Sonda aoMontar={(l) => (leitor = l)} />);
    await enviar({ tipo: "pronto" });
    const resultado = leitor.ler("QUJD");
    await Promise.resolve();
    const recusada = expect(resultado).rejects.toThrow("InvalidPDFException");
    await enviar({ tipo: "erro", id: 1, mensagem: "InvalidPDFException" });
    await recusada;
  });

  it("expõe o erro quando o código do pdf.js não carrega", async () => {
    mockCodigo.mockRejectedValue(new Error("sem recurso"));
    let leitor!: LeitorPdf;
    await render(<Sonda aoMontar={(l) => (leitor = l)} />);
    await act(async () => {});
    expect(leitor.erro).toBe("sem recurso");
    await expect(leitor.ler("QUJD")).rejects.toThrow("sem recurso");
  });
});
