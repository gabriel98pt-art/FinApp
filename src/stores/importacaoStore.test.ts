import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExistenteParaDedup, LinhaAnalisada } from "../types";

vi.mock("./persistenciaAdiada", () => ({ persistenciaAdiada: undefined }));

const { useImportacaoStore } = await import("./importacaoStore");

const linha = (id: number) => ({ id, descricao: `L${id}` }) as LinhaAnalisada;
const EX: ExistenteParaDedup = {
  id: "d1",
  data: "2026-07-01",
  valor: -100,
  descricao: "x",
  origem: "despesa",
};
const st = () => useImportacaoStore.getState();

beforeEach(() => st().resetar());

describe("rascunho selado (ids da confirmação, só na nativa)", () => {
  it("começa sem selo", () => {
    expect(st().idsDaConfirmacao).toBeNull();
    expect(st().apagarDaConfirmacao).toBeNull();
  });

  it("selar guarda os ids pela ordem e os existentes a apagar; tirar o selo limpa os dois", () => {
    st().setLinhas([linha(0)]);
    st().selarConfirmacao(["a", "b"], [EX]);
    expect(st().idsDaConfirmacao).toEqual(["a", "b"]);
    expect(st().apagarDaConfirmacao).toEqual([EX]);
    st().tirarSelo();
    expect(st().idsDaConfirmacao).toBeNull();
    expect(st().apagarDaConfirmacao).toBeNull();
    expect(st().linhas).toHaveLength(1);
  });

  it("editar linhas (uma função) não tira o selo; limpar ou analisar de novo, sim", () => {
    st().setLinhas([linha(0)]);
    st().selarConfirmacao(["a"], []);
    st().setLinhas((atual) => atual);
    expect(st().idsDaConfirmacao).toEqual(["a"]);
    st().setLinhas([linha(1)]);
    expect(st().idsDaConfirmacao).toBeNull();

    st().selarConfirmacao(["a"], []);
    st().setLinhas(null);
    expect(st().idsDaConfirmacao).toBeNull();
    expect(st().apagarDaConfirmacao).toBeNull();
  });

  it("resetar também tira o selo; marcar como importado não lhe toca", () => {
    st().selarConfirmacao(["a"], [EX]);
    st().marcarImportado(1, 3);
    expect(st().idsDaConfirmacao).toEqual(["a"]);
    st().resetar();
    expect(st().idsDaConfirmacao).toBeNull();
    expect(st().apagarDaConfirmacao).toBeNull();
  });
});
