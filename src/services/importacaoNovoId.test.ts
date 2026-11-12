import { describe, expect, it, vi } from "vitest";

// O caminho que o `push` recebe diz de que domínio é o id; a chave é do SDK.
const caminhos: string[] = [];
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: (r: { caminho: string }) => {
    caminhos.push(r.caminho);
    return { key: `chave${caminhos.length}` };
  },
}));

import { novoIdDeImportacao } from "./importacaoService";

describe("novoIdDeImportacao", () => {
  it("pede o id no domínio certo da conta, sem rede", () => {
    expect(novoIdDeImportacao("u1", "receitas")).toBe("chave1");
    expect(novoIdDeImportacao("u1", "veiculo/cargas")).toBe("chave2");
    expect(caminhos).toEqual(["users/u1/fin_v5/receitas", "users/u1/fin_v5/veiculo/cargas"]);
  });
});
