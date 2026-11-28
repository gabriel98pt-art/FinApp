// Modo demo: a escrita vai para um banco que nunca responde. `gravar` não pode ficar à espera
// (a folha ficava a carregar sem fim): resolve logo, avisa que nada foi gravado e não lança.
import { mostrarToast } from "@partilhado/stores/toastStore";
import { gravar, MSG_DEMO } from "./registarLancamento";

jest.mock("../sessao/modoDemo", () => ({ demoLigado: () => true }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: null } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));

describe("gravar no modo demo", () => {
  it("não espera pela escrita pendurada: fecha logo e avisa que nada foi gravado", async () => {
    const escrita = jest.fn(() => new Promise<void>(() => {}));
    const avisar = jest.fn();
    await expect(gravar("demo", escrita, "Despesa registada", avisar, "Erro")).resolves.toEqual({
      estado: "pedido",
    });
    expect(escrita).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_DEMO);
    expect(avisar).not.toHaveBeenCalled();
  });
});
