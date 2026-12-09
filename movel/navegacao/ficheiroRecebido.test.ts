import {
  VALIDADE_FICHEIRO_MS,
  lerFicheiroRecebido,
  useFicheiroRecebidoStore,
} from "./ficheiroRecebido";

const mockApagados: string[] = [];
jest.mock("expo-file-system", () => ({
  Paths: { document: { uri: "file:///var/app/Documents/" } },
  File: class {
    mockUri: string;
    constructor(u: string) {
      this.mockUri = u;
    }
    delete() {
      mockApagados.push(this.mockUri);
    }
  },
}));

const DOCS = "file:///var/app/Documents/";
const NA_INBOX = "file:///var/app/Documents/Inbox/carregamentos.json";

beforeEach(() => {
  mockApagados.length = 0;
  useFicheiroRecebidoStore.setState({ ficheiro: null, recebidoEm: 0 });
});

describe("lerFicheiroRecebido", () => {
  it("aceita uma cópia na Inbox da própria app", () => {
    expect(lerFicheiroRecebido(NA_INBOX, DOCS)).toEqual({
      uri: NA_INBOX,
      name: "carregamentos.json",
      pasta: "Documents/Inbox",
    });
    // A pasta por omissão é a de `Paths.document`.
    expect(lerFicheiroRecebido(NA_INBOX)).not.toBeNull();
  });

  it("nome com espaços codificados e /private à frente (aparelho)", () => {
    const url = "file:///private/var/app/Documents/Inbox/extrato%20de%20maio.csv";
    expect(lerFicheiroRecebido(url, DOCS)?.name).toBe("extrato de maio.csv");
    expect(lerFicheiroRecebido("file:///var/app/Documents/Inbox/a b.pdf", DOCS)?.name).toBe(
      "a b.pdf",
    );
  });

  it("aceita a cópia em tmp/<id>-Inbox da própria app, com e sem /private", () => {
    for (const url of [
      "file:///var/app/tmp/com.x.finapp-Inbox/account-statement_2026-01.csv",
      "file:///private/var/app/tmp/com.x.finapp-Inbox/account-statement_2026-01.csv",
    ]) {
      expect(lerFicheiroRecebido(url, DOCS)).toEqual({
        uri: url,
        name: "account-statement_2026-01.csv",
        pasta: "tmp/Inbox",
      });
    }
    // Também quando a pasta por omissão vem com /private.
    expect(
      lerFicheiroRecebido(
        "file:///var/app/tmp/a-Inbox/x.pdf",
        "file:///private/var/app/Documents/",
      ),
    ).not.toBeNull();
  });

  it("recusa tmp fora do contentor, sem -Inbox, .. e outras pastas da app", () => {
    for (const url of [
      "file:///var/outra/tmp/com.x.finapp-Inbox/a.csv",
      "file:///var/app/tmp/outra/a.csv",
      "file:///var/app/tmp/a.csv",
      "file:///var/app/tmp/-Inbox/a.csv",
      "file:///var/app/tmp/com.x.finapp-Inbox/",
      "file:///var/app/tmp/com.x.finapp-Inbox/../a.csv",
      "file:///var/app/tmp/com.x.finapp-Inbox/%2E%2E/a.csv",
      "file:///var/app/tmp/../Library/a-Inbox/a.csv",
      "file:///var/app/Library/Caches/a-Inbox/a.csv",
    ]) {
      expect(lerFicheiroRecebido(url, DOCS)).toBeNull();
    }
  });

  it("recusa outros esquemas, fora da Inbox, .. e vazio", () => {
    for (const url of [
      "",
      "https://x.pt/Documents/Inbox/a.json",
      "finapp://registo/despesa",
      "file:///var/app/Documents/a.json",
      "file:///var/app/Library/Inbox/a.json",
      "file:///var/outra/Documents/Inbox/a.json",
      "file:///var/app/Documents/Inbox/",
      "file:///var/app/Documents/Inbox/../segredo.json",
      "file:///var/app/Documents/Inbox/%2E%2E/segredo.json",
      "file:///var/app/Documents/Inbox/%E0%A4%A.json",
    ]) {
      expect(lerFicheiroRecebido(url, DOCS)).toBeNull();
    }
  });
});

describe("useFicheiroRecebidoStore", () => {
  const a = { uri: NA_INBOX, name: "carregamentos.json", pasta: "Documents/Inbox" as const };
  const b = {
    uri: `${DOCS}Inbox/extrato.csv`,
    name: "extrato.csv",
    pasta: "Documents/Inbox" as const,
  };
  const loja = () => useFicheiroRecebidoStore.getState();

  it("toma-se uma só vez", () => {
    loja().guardar(a, 1000);
    expect(loja().tomar(2000)).toEqual(a);
    expect(loja().tomar(2000)).toBeNull();
    expect(mockApagados).toEqual([]);
  });

  it("caduca aos 10 min e apaga a cópia", () => {
    loja().guardar(a, 0);
    expect(loja().tomar(VALIDADE_FICHEIRO_MS + 1)).toBeNull();
    expect(mockApagados).toEqual([a.uri]);
  });

  it("um ficheiro novo substitui e apaga o anterior", () => {
    loja().guardar(a, 0);
    loja().guardar(b, 0);
    expect(mockApagados).toEqual([a.uri]);
    expect(loja().tomar(0)).toEqual(b);
  });

  it("descartar apaga a cópia", () => {
    loja().guardar(a, 0);
    loja().descartar();
    expect(mockApagados).toEqual([a.uri]);
    expect(loja().tomar(0)).toBeNull();
  });
});
