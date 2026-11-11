import { lerFicheiroEscolhido } from "./lerFicheiro";

const mockFicheiros = new Map<string, { bytes: Uint8Array; tamanho: number }>();
const mockEventos: string[] = [];
let mockFalhaAoApagar = false;
jest.mock("expo-file-system", () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get exists() {
      return mockFicheiros.has(this.uri);
    }
    get size() {
      mockEventos.push("tamanho");
      return mockFicheiros.get(this.uri)?.tamanho ?? 0;
    }
    open() {
      mockEventos.push("abrir");
      const f = mockFicheiros.get(this.uri);
      return {
        readBytesSync: (n: number) => f?.bytes.slice(0, n),
        close: () => mockEventos.push("fechar"),
      };
    }
    async bytes() {
      mockEventos.push("ler");
      return mockFicheiros.get(this.uri)?.bytes;
    }
    delete() {
      mockEventos.push("apagar");
      if (mockFalhaAoApagar) throw new Error("não apagou");
    }
  },
}));

const ascii = (s: string) => new TextEncoder().encode(s);
const poe = (nome: string, bytes: Uint8Array, tamanho = bytes.length) => {
  const uri = `file:///cache/${nome}`;
  mockFicheiros.set(uri, { bytes, tamanho });
  return { uri, name: nome, mimeType: "text/csv" };
};

beforeEach(() => {
  mockFicheiros.clear();
  mockEventos.length = 0;
  mockFalhaAoApagar = false;
});

describe("lerFicheiroEscolhido", () => {
  it("lê o texto (a BOM sai) e apaga a cópia no fim", async () => {
    const f = poe("a.csv", new Uint8Array([0xef, 0xbb, 0xbf, ...ascii("Data;Valor")]));
    expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "texto", texto: "Data;Valor" });
    expect(mockEventos).toEqual(["tamanho", "abrir", "fechar", "ler", "apagar"]);
  });

  it("vê o tamanho ANTES de ler e um ficheiro grande nunca é lido", async () => {
    const f = poe("grande.csv", ascii("Data;Valor"), 3 * 1024 * 1024);
    expect(await lerFicheiroEscolhido(f)).toEqual({
      tipo: "erro",
      erro: "O ficheiro é grande demais (máximo 2 MB).",
    });
    expect(mockEventos).not.toContain("ler");
    expect(mockEventos[0]).toBe("tamanho");
    expect(mockEventos.at(-1)).toBe("apagar");
  });

  it("um PDF reconhece-se pelos primeiros bytes e não se lê inteiro", async () => {
    const f = { ...poe("e.pdf", ascii("%PDF-1.7 resto")), mimeType: "application/pdf" };
    expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "pdf" });
    expect(mockEventos).not.toContain("ler");
  });

  it("um ficheiro vazio é texto vazio (a análise diz que não há linhas)", async () => {
    const f = poe("vazio.csv", new Uint8Array());
    expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "texto", texto: "" });
    expect(mockEventos).not.toContain("abrir");
  });

  it("um ficheiro que não existe lança, e apaga na mesma", async () => {
    await expect(
      lerFicheiroEscolhido({ uri: "file:///cache/nada.csv", name: "nada.csv" }),
    ).rejects.toThrow("não existe");
    expect(mockEventos).toEqual(["apagar"]);
  });

  it("se apagar a cópia falha, o resultado mantém-se e só há um aviso sem conteúdo", async () => {
    mockFalhaAoApagar = true;
    const aviso = jest.spyOn(console, "warn").mockImplementation(() => {});
    const f = poe("b.csv", ascii("Data;Valor"));
    expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "texto", texto: "Data;Valor" });
    expect(aviso).toHaveBeenCalledWith("Não foi possível apagar a cópia temporária do extrato.");
    aviso.mockRestore();
  });
});
