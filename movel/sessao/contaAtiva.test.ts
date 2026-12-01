import { mmkvAuth } from "../armazenamento/adaptadorMmkv";
import { useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { flushPersistencia, storageDosEspelhos } from "../substitutos/persistenciaAdiada.native";
import { contaGuardada, esquecerConta, prepararConta } from "./contaAtiva";
import { limparEspelhos } from "./espelhos";

const receita = { id: "r1", descricao: "A", valor: 100, data: "2026-11-01", fonte: "X" };

describe("contaAtiva", () => {
  beforeEach(() => {
    limparEspelhos();
    storageDosEspelhos.removeItem("finapp-conta-uid");
  });

  it("a primeira conta limpa o que houver sem dono e fica marcada", () => {
    useReceitasStore.setState({ itens: [receita], carregado: true });
    expect(prepararConta("A")).toBe(true);
    expect(useReceitasStore.getState().itens).toEqual([]);
    expect(contaGuardada()).toBe("A");
  });

  it("a mesma conta mantém os espelhos (é o que permite abrir sem rede)", () => {
    prepararConta("A");
    useReceitasStore.setState({ itens: [receita], carregado: true });
    expect(prepararConta("A")).toBe(false);
    expect(useReceitasStore.getState().itens).toEqual([receita]);
  });

  it("outra conta apaga os espelhos da anterior antes de sincronizar", () => {
    prepararConta("A");
    useReceitasStore.setState({ itens: [receita], carregado: true });
    flushPersistencia();
    expect(prepararConta("B")).toBe(true);
    expect(useReceitasStore.getState()).toMatchObject({ itens: [], carregado: false });
    expect(storageDosEspelhos.getItem("finapp-receitas")).toBeNull();
    expect(contaGuardada()).toBe("B");
  });

  it("esquecer apaga também o rasto no disco mas mantém as preferências do aparelho", () => {
    storageDosEspelhos.setItem("finapp-tema", '{"state":{"theme":"light"},"version":0}');
    storageDosEspelhos.setItem("finapp-tema-cores", '{"state":{"tema":"noite-azul"},"version":0}');
    prepararConta("A");
    useReceitasStore.setState({ itens: [receita], carregado: true });
    flushPersistencia();
    mmkvAuth.set("firebase:authUser", "token");
    esquecerConta();
    expect(storageDosEspelhos.getItem("finapp-tema")).toContain("light");
    expect(storageDosEspelhos.getItem("finapp-tema-cores")).toContain("noite-azul");
    expect(contaGuardada()).toBeNull();
    expect(mmkvAuth.getString("firebase:authUser")).toBeUndefined();
  });

  it("esquecer apaga espelhos e a marca da conta", () => {
    prepararConta("A");
    useReceitasStore.setState({ itens: [receita], carregado: true });
    flushPersistencia();
    esquecerConta();
    flushPersistencia();
    expect(useReceitasStore.getState().itens).toEqual([]);
    expect(storageDosEspelhos.getItem("finapp-receitas")).toBeNull();
    expect(contaGuardada()).toBeNull();
  });
});
