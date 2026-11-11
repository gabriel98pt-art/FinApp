import { adaptadorMmkv, mmkvAuth, type ArmazemMmkv } from "./adaptadorMmkv";

function armazemEmMemoria(): ArmazemMmkv {
  const mapa = new Map<string, string>();
  return {
    set: (k, v) => void mapa.set(k, String(v)),
    getString: (k) => mapa.get(k),
    remove: (k) => mapa.delete(k),
  };
}

describe("adaptadorMmkv", () => {
  it("guarda, lê e remove valores", async () => {
    const a = adaptadorMmkv(armazemEmMemoria());
    await a.setItem("sessao", "abc");
    expect(await a.getItem("sessao")).toBe("abc");
    await a.removeItem("sessao");
    expect(await a.getItem("sessao")).toBeNull();
  });

  it("chave inexistente dá null (o que o Firebase espera)", async () => {
    expect(await adaptadorMmkv(armazemEmMemoria()).getItem("nada")).toBeNull();
  });

  it("funciona com o MMKV simulado do jest", async () => {
    const a = adaptadorMmkv(mmkvAuth);
    await a.setItem("k", "v");
    expect(await a.getItem("k")).toBe("v");
  });
});
