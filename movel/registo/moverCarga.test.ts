import { gravarMoverCarga } from "@partilhado/services/veiculoService";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { MSG_CARGA_JA_NAO_EXISTE, moverCargaParaDespesas } from "./moverCarga";

jest.mock("@partilhado/services/lancamentosService", () => ({
  novoIdDeLancamento: jest.fn(() => "NOVO"),
}));
jest.mock("@partilhado/services/veiculoService", () => ({
  gravarMoverCarga: jest.fn(async () => {}),
}));
jest.mock("@partilhado/services/gravarComLimite", () => ({
  gravarComLimite: jest.fn(
    async (_u: string, e: Promise<unknown>, ok: string, avisar: (m: string) => void) => {
      await e;
      avisar(ok);
    },
  ),
}));
jest.mock("@partilhado/services/firebase", () => ({ auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));

const CARGA = {
  id: "c1",
  data: "2026-07-02",
  kwh: 10,
  custo: 3000,
  local: "Continente",
  frota: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  useVeiculoStore.setState({
    dados: { cargas: [CARGA], despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
});

describe("moverCargaParaDespesas", () => {
  it("grava UM pacote na raiz com a despesa no id novo e a carga a null, e avisa", async () => {
    const avisos: string[] = [];
    const r = await moverCargaParaDespesas("A", "c1", "   ", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(gravarMoverCarga).toHaveBeenCalledTimes(1);
    expect(gravarMoverCarga).toHaveBeenCalledWith("A", {
      "despesasCorrentes/NOVO": {
        categoria: "Outros",
        data: "2026-07-02",
        descricao: "Continente",
        valor: 3000,
      },
      "veiculo/cargas/c1": null,
    });
    expect(avisos).toEqual(["Movida para despesas"]);
  });

  it("a carga lida é a de agora: apagada entretanto, não grava", async () => {
    useVeiculoStore.setState({
      dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    });
    expect(await moverCargaParaDespesas("A", "c1", "Outros")).toEqual({
      estado: "invalido",
      erro: MSG_CARGA_JA_NAO_EXISTE,
    });
    expect(gravarMoverCarga).not.toHaveBeenCalled();
  });

  it.each([{ carregado: false }, { erro: true }])(
    "veículo por carregar ou com erro (%o): recusa e não grava",
    async (estado) => {
      useVeiculoStore.setState(estado);
      expect(await moverCargaParaDespesas("A", "c1", "Outros")).toEqual({
        estado: "invalido",
        erro: "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
      });
      expect(gravarMoverCarga).not.toHaveBeenCalled();
    },
  );
});
