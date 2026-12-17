import { ficheirosDaFila } from "./pastaAtalho";

jest.mock("expo-file-system", () => {
  class File {
    name: string;
    texto: string;
    constructor(nome: string, texto = "") {
      this.name = nome;
      this.texto = texto;
    }
    textSync() {
      return this.texto;
    }
    delete = jest.fn();
  }
  class Directory {
    static existe = true;
    static itens: unknown[] = [];
    get exists() {
      return Directory.existe;
    }
    list() {
      return Directory.itens;
    }
  }
  return { File, Directory, Paths: { document: {} } };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { File, Directory } = require("expo-file-system");

describe("ficheirosDaFila", () => {
  test("sem pasta não há ficheiros", () => {
    Directory.existe = false;
    expect(ficheirosDaFila()).toEqual([]);
  });

  test("lista só os .json, lê o texto e apaga", () => {
    Directory.existe = true;
    const a = new File("a.JSON", "{}");
    Directory.itens = [a, new File("b.txt"), new Directory()];
    const r = ficheirosDaFila();
    expect(r.map((f) => f.nome)).toEqual(["a.JSON"]);
    expect(r[0].ler()).toBe("{}");
    r[0].apagar();
    expect(a.delete).toHaveBeenCalled();
  });
});
