import { atualizarConfig } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { desligarVeiculoNaContaNova } from "./contaNova";

jest.mock("@partilhado/services/cfgService", () => ({ atualizarConfig: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

describe("desligarVeiculoNaContaNova", () => {
  it("desliga o Veículo e marca a conta como nova no mesmo pedido", async () => {
    jest.mocked(atualizarConfig).mockResolvedValue();
    await desligarVeiculoNaContaNova("u1");
    expect(atualizarConfig).toHaveBeenCalledTimes(1);
    expect(atualizarConfig).toHaveBeenCalledWith("u1", {
      showVeiculo: false,
      cadastroConcluido: false,
    });
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("se falhar, avisa e regista, sem lançar (a conta já existe)", async () => {
    jest.mocked(atualizarConfig).mockRejectedValue(new Error("sem rede"));
    await expect(desligarVeiculoNaContaNova("u1")).resolves.toBeUndefined();
    expect(mostrarToast).toHaveBeenCalledWith(
      "A conta foi criada, mas não foi possível guardar as definições iniciais.",
    );
    expect(registrarErro).toHaveBeenCalledWith("u1", expect.objectContaining({ url: "login" }));
  });
});
