import { criarStorageAdiado, type ArmazemSincrono } from "./storageAdiado";

function armazem() {
  const mapa = new Map<string, string>();
  const escritas: string[] = [];
  const a: ArmazemSincrono = {
    set: (k, v) => {
      escritas.push(k);
      mapa.set(k, v);
    },
    getString: (k) => mapa.get(k),
    remove: (k) => mapa.delete(k),
  };
  return { a, mapa, escritas };
}

describe("criarStorageAdiado", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("lê já o que ainda está na fila", () => {
    const { a, mapa } = armazem();
    const { storage } = criarStorageAdiado(a);
    storage.setItem("x", "1");
    expect(storage.getItem("x")).toBe("1");
    expect(mapa.has("x")).toBe(false);
  });

  it("junta várias mudanças numa só escrita por chave", () => {
    const { a, escritas } = armazem();
    const { storage } = criarStorageAdiado(a);
    storage.setItem("x", "1");
    storage.setItem("x", "2");
    jest.runAllTimers();
    expect(escritas).toEqual(["x"]);
    expect(storage.getItem("x")).toBe("2");
  });

  it("flush aplica a fila de imediato e cancela o agendamento", () => {
    const { a, mapa, escritas } = armazem();
    const { storage, flush } = criarStorageAdiado(a);
    storage.setItem("x", "1");
    flush();
    expect(mapa.get("x")).toBe("1");
    jest.runAllTimers();
    expect(escritas).toEqual(["x"]);
  });

  it("removeItem apaga da fila e do armazém", () => {
    const { a, mapa } = armazem();
    mapa.set("x", "velho");
    const { storage } = criarStorageAdiado(a);
    storage.setItem("x", "novo");
    storage.removeItem("x");
    jest.runAllTimers();
    expect(storage.getItem("x")).toBeNull();
  });
});
