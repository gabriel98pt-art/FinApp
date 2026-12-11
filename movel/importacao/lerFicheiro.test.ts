import { ErroLeituraFicheiro, lerFicheiroEscolhido, sanearRazao } from "./lerFicheiro";

const mockFicheiros = new Map<string, { bytes: Uint8Array; tamanho: number }>();
const mockEventos: string[] = [];
let mockFalhaAoApagar = false;
let mockFalhaBase64 = false;
jest.mock("expo-file-system", () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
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
    async base64() {
      mockEventos.push("base64");
      if (mockFalhaBase64) throw new Error("sem memória");
      const f = mockFicheiros.get(this.uri);
      if (!f) throw new Error("não existe");
      return Buffer.from(f.bytes).toString("base64");
    }
    async bytes() {
      mockEventos.push("ler");
      const f = mockFicheiros.get(this.uri);
      if (!f) throw new Error("não existe");
      return f.bytes;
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

// A segunda via (`fetch`): por omissão falha, como um ficheiro que não se abre de nenhuma maneira.
const mockFetch = jest.fn();
beforeEach(() => {
  mockFetch.mockReset().mockRejectedValue(new Error("Network request failed"));
  global.fetch = mockFetch;
  mockFicheiros.clear();
  mockEventos.length = 0;
  mockFalhaAoApagar = false;
  mockFalhaBase64 = false;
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

  it("um PDF reconhece-se pelos primeiros bytes e devolve-se em base64 (sem ler como texto)", async () => {
    const f = { ...poe("e.pdf", ascii("%PDF-1.7 resto")), mimeType: "application/pdf" };
    expect(await lerFicheiroEscolhido(f)).toEqual({
      tipo: "pdf",
      base64: Buffer.from("%PDF-1.7 resto").toString("base64"),
    });
    expect(mockEventos).toEqual(["tamanho", "abrir", "fechar", "base64", "apagar"]);
  });

  it("um PDF acima de 10 MB não se lê (o tamanho vê-se antes) e a cópia apaga-se", async () => {
    const f = {
      ...poe("g.pdf", ascii("%PDF-1.7"), 10 * 1024 * 1024 + 1),
      mimeType: "application/pdf",
    };
    expect(await lerFicheiroEscolhido(f)).toEqual({
      tipo: "erro",
      erro: "O PDF é grande demais (máximo 10 MB).",
    });
    expect(mockEventos).not.toContain("base64");
    expect(mockEventos.at(-1)).toBe("apagar");
  });

  it("se ler o PDF falha, lança e apaga a cópia na mesma", async () => {
    mockFalhaBase64 = true;
    const f = { ...poe("e.pdf", ascii("%PDF-1.7 resto")), mimeType: "application/pdf" };
    await expect(lerFicheiroEscolhido(f)).rejects.toThrow("sem memória");
    expect(mockEventos.at(-1)).toBe("apagar");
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
    expect(mockEventos.at(-1)).toBe("apagar");
  });

  it("se apagar a cópia falha, o resultado mantém-se e só há um aviso sem conteúdo", async () => {
    mockFalhaAoApagar = true;
    const aviso = jest.spyOn(console, "warn").mockImplementation(() => {});
    const f = poe("b.csv", ascii("Data;Valor"));
    expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "texto", texto: "Data;Valor" });
    expect(aviso).toHaveBeenCalledWith("Não foi possível apagar a cópia temporária do extrato.");
    aviso.mockRestore();
  });

  it("um .json (carregamentos da Meu TVDE) lê-se como texto à parte", async () => {
    const f = { ...poe("c.json", ascii('{"versao":1}')), mimeType: "application/json" };
    expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "json", texto: '{"versao":1}' });
    expect(mockEventos).toEqual(["tamanho", "ler", "apagar"]);
  });

  it("um .json acima do limite não se lê", async () => {
    const f = poe("c.json", ascii("{}"), 3 * 1024 * 1024);
    expect(await lerFicheiroEscolhido(f)).toEqual({
      tipo: "erro",
      erro: "O ficheiro é grande demais (máximo 2 MB).",
    });
    expect(mockEventos).not.toContain("ler");
    expect(mockEventos.at(-1)).toBe("apagar");
  });

  it("um OFX (pela extensão) lê-se em Windows-1252 e não passa pelo tipo CSV/TXT/PDF", async () => {
    // «ç» e «ã» em Windows-1252 (0xE7, 0xE3): como UTF-8 seriam byte inválido.
    const bytes = new Uint8Array([...ascii("<OFX><NAME>Presta"), 0xe7, 0xe3, ...ascii("o</OFX>")]);
    const f = { ...poe("extrato.ofx", bytes), mimeType: "application/octet-stream" };
    expect(await lerFicheiroEscolhido(f)).toEqual({
      tipo: "ofx",
      texto: "<OFX><NAME>Prestação</OFX>",
    });
    expect(mockEventos.at(-1)).toBe("apagar");
  });

  it("um OFX grande demais não se lê", async () => {
    const f = poe("grande.qfx", ascii("<OFX>"), 3 * 1024 * 1024);
    expect(await lerFicheiroEscolhido(f)).toEqual({
      tipo: "erro",
      erro: "O ficheiro é grande demais (máximo 2 MB).",
    });
    expect(mockEventos).not.toContain("ler");
  });

  describe("ficheiro de nome ou tipo desconhecidos (decide o conteúdo)", () => {
    const semTipo = (nome: string, bytes: Uint8Array) => ({
      ...poe(nome, bytes),
      mimeType: undefined,
    });
    const REVOLUT =
      "Type,Product,Started Date,Description,Amount\nCARD_PAYMENT,Current,2026-01-02,Café,-1.50\n";

    it("sem extensão e com texto CSV: lê como texto", async () => {
      expect(await lerFicheiroEscolhido(semTipo("account-statement", ascii(REVOLUT)))).toEqual({
        tipo: "texto",
        texto: REVOLUT,
      });
    });

    it("extensão estranha e mime desconhecido, com texto: lê como texto", async () => {
      const f = { ...poe("extrato.dat", ascii(REVOLUT)), mimeType: "application/octet-stream" };
      expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "texto", texto: REVOLUT });
    });

    it("texto com OFXHEADER ou <OFX> vai pelo caminho do OFX", async () => {
      const f = semTipo("extrato.dat", ascii("OFXHEADER:100\n<OFX><NAME>x</OFX>"));
      expect(await lerFicheiroEscolhido(f)).toEqual({
        tipo: "ofx",
        texto: "OFXHEADER:100\n<OFX><NAME>x</OFX>",
      });
    });

    it("um PDF sem extensão lê-se como PDF", async () => {
      const f = semTipo("account-statement", ascii("%PDF-1.7 resto"));
      expect(await lerFicheiroEscolhido(f)).toEqual({
        tipo: "pdf",
        base64: Buffer.from("%PDF-1.7 resto").toString("base64"),
      });
    });

    it("um zip (PK, como o .xlsx) diz que é uma folha de cálculo", async () => {
      const f = {
        ...poe("extrato.xlsx", new Uint8Array([0x50, 0x4b, 3, 4, 0, 0])),
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
      expect(await lerFicheiroEscolhido(f)).toEqual({
        tipo: "erro",
        erro: "Este ficheiro é uma folha de cálculo. Exporte o extrato em CSV ou PDF.",
      });
    });

    it("binário com NUL continua recusado", async () => {
      const f = semTipo("coisa.bin", new Uint8Array([0x41, 0, 0x42, 0x43]));
      expect(await lerFicheiroEscolhido(f)).toEqual({
        tipo: "erro",
        erro: "Escolha um ficheiro CSV, TXT, OFX ou PDF.",
      });
      expect(mockEventos).not.toContain("ler");
    });

    it("texto desconhecido acima de 2 MB não se lê", async () => {
      const f = semTipo("grande.dat", ascii(REVOLUT));
      mockFicheiros.set(f.uri, { bytes: ascii(REVOLUT), tamanho: 3 * 1024 * 1024 });
      expect(await lerFicheiroEscolhido(f)).toEqual({
        tipo: "erro",
        erro: "O ficheiro é grande demais (máximo 2 MB).",
      });
      expect(mockEventos).not.toContain("ler");
    });

    it("um .pdf que não é PDF mantém a frase do PDF", async () => {
      const f = { ...poe("a.pdf", ascii("texto qualquer")), mimeType: "application/pdf" };
      expect(await lerFicheiroEscolhido(f)).toEqual({
        tipo: "erro",
        erro: "Este ficheiro não é um PDF válido.",
      });
    });
  });

  describe("falha da via do File: etapa, razão saneada e segunda via", () => {
    it("sanearRazao só devolve frases conhecidas, nunca texto do sistema", () => {
      expect(
        sanearRazao(
          "The file “extrato Banco.csv” couldn’t be opened because there is no such file: file:///private/var/x/Inbox/a%20b.csv",
        ),
      ).toBe("ficheiro inexistente, não abriu");
      expect(sanearRazao("Você não tem permissão para ver 'Nubank junho.csv'")).toBe(
        "sem permissão",
      );
      expect(sanearRazao("falha estranha em extrato-banco.pdf")).toBe("outra");
    });

    it("a etapa e o tamanho vão no erro; a razão não traz nome nem caminho", async () => {
      mockFalhaBase64 = true;
      const pdf = { ...poe("e.pdf", ascii("%PDF-1.7 x")), mimeType: "application/pdf" };
      const erro = await lerFicheiroEscolhido(pdf).catch((e: unknown) => e);
      expect(erro).toBeInstanceOf(ErroLeituraFicheiro);
      expect(erro).toMatchObject({ etapa: "base64", tamanho: 10, razao: "sem memória" });
      expect((erro as ErroLeituraFicheiro).razaoAlternativa).toBe("pedido falhou");
    });

    it("se o File falha, lê pelo fetch (texto) e apaga a cópia", async () => {
      mockFetch.mockResolvedValue({ arrayBuffer: async () => ascii("Data;Valor").buffer });
      const f = { uri: "file:///Inbox/novo.csv", name: "novo.csv", mimeType: "text/csv" };
      expect(await lerFicheiroEscolhido(f)).toEqual({ tipo: "texto", texto: "Data;Valor" });
      expect(mockFetch).toHaveBeenCalledWith(f.uri);
      expect(mockEventos.at(-1)).toBe("apagar");
    });

    it("se o File falha num PDF, lê pelo fetch e devolve o base64", async () => {
      mockFalhaBase64 = true;
      const bytes = ascii("%PDF-1.7 resto");
      mockFetch.mockResolvedValue({ arrayBuffer: async () => bytes.buffer });
      const f = { ...poe("e.pdf", bytes), mimeType: "application/pdf" };
      expect(await lerFicheiroEscolhido(f)).toEqual({
        tipo: "pdf",
        base64: Buffer.from(bytes).toString("base64"),
      });
    });
  });
});
