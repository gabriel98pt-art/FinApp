// Modo demo: a escrita vai para um banco que nunca responde (porta morta no próprio aparelho, ver
// `sessao/modoDemo.ts`). `gravar` e `esperarResposta` não podem ficar à espera (a folha ficava a
// carregar sem fim e as travas presas): resolvem logo, avisam pelo caminho normal de sucesso
// (`avisar`, que fecha a folha) e nunca passam pelo envio a sério (`gravarComLimite`).
import { gravarComLimite } from "@partilhado/services/gravarComLimite";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { esperarResposta } from "./registarFaturas";
import { gravar, MSG_DEMO } from "./registarLancamento";

jest.mock("../sessao/modoDemo", () => ({ demoLigado: () => true }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: null } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/services/gravarComLimite", () => ({ gravarComLimite: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

describe("gravar no modo demo", () => {
  it("não espera pela escrita pendurada: avisa por avisar (fecha a folha) e nada sai", async () => {
    const escrita = jest.fn(() => new Promise<void>(() => {}));
    const avisar = jest.fn();
    await expect(gravar("demo", escrita, "Despesa registada", avisar, "Erro")).resolves.toEqual({
      estado: "pedido",
    });
    expect(escrita).toHaveBeenCalledTimes(1);
    expect(avisar).toHaveBeenCalledWith(MSG_DEMO);
    expect(avisar).toHaveBeenCalledTimes(1);
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(gravarComLimite).not.toHaveBeenCalled();
  });

  it("sem avisar, o aviso vai para o toast", async () => {
    await gravar("demo", () => new Promise<void>(() => {}), "Ok", undefined, "Erro");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_DEMO);
  });
});

describe("esperarResposta no modo demo", () => {
  it("não espera pelo servidor: dá logo «feito» e avisa (renomear, pagar fatura, contribuir)", async () => {
    const dizer = jest.fn();
    const r = await esperarResposta("demo", new Promise<void>(() => {}), "Erro", "Ok", dizer);
    expect(r).toEqual({ estado: "feito" });
    expect(dizer).toHaveBeenCalledWith(MSG_DEMO);
    expect(dizer).not.toHaveBeenCalledWith("Ok");
  });
});
