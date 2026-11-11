import { armazemOutbox, retomarAoAtivar } from "./armazemOutbox";

function mmkvFalso() {
  const mapa = new Map<string, string>();
  return {
    set: (k: string, v: string | number | boolean | ArrayBuffer) => void mapa.set(k, String(v)),
    getString: (k: string) => mapa.get(k),
    remove: (k: string) => mapa.delete(k),
  };
}

describe("armazemOutbox", () => {
  it("guarda, lê e remove; chave inexistente dá null", () => {
    const a = armazemOutbox(mmkvFalso());
    expect(a.getItem("x")).toBeNull();
    a.setItem("x", "1");
    expect(a.getItem("x")).toBe("1");
    a.removeItem("x");
    expect(a.getItem("x")).toBeNull();
  });

  it("escreve direto no MMKV, sem fila adiada", () => {
    const m = mmkvFalso();
    armazemOutbox(m).setItem("k", "v");
    expect(m.getString("k")).toBe("v");
  });
});

describe("retomarAoAtivar", () => {
  it("só reage a 'active' e desliga o ouvinte", () => {
    let f: (e: "active" | "background") => void = () => {};
    const remove = jest.fn();
    const cb = jest.fn();
    const desligar = retomarAoAtivar((_, g) => {
      f = g;
      return { remove };
    }, cb);
    f("background");
    expect(cb).not.toHaveBeenCalled();
    f("active");
    expect(cb).toHaveBeenCalledTimes(1);
    desligar();
    expect(remove).toHaveBeenCalled();
  });
});
