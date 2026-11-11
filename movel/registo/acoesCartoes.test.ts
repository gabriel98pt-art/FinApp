import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { excluirTransferencia, moverCargaComPergunta } from "./acoesCartoes";
import { moverCargaParaDespesas } from "./moverCarga";
import { MSG_SEM_SESSAO } from "./registarLancamento";
import { apagarTransferencia } from "./registarTransferencias";

jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));
jest.mock("./registarTransferencias", () => ({ apagarTransferencia: jest.fn() }));
jest.mock("./moverCarga", () => ({ moverCargaParaDespesas: jest.fn() }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

const confirmar = confirmarAcao as jest.Mock;
const apagar = apagarTransferencia as jest.Mock;
const mover = moverCargaParaDespesas as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  confirmar.mockResolvedValue(true);
  apagar.mockResolvedValue({ estado: "pedido" });
  mover.mockResolvedValue({ estado: "pedido" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("excluirTransferencia", () => {
  it("pergunta e só depois apaga", async () => {
    await excluirTransferencia("t1");
    expect(confirmar).toHaveBeenCalledWith("Apagar esta transferência?");
    expect(apagar).toHaveBeenCalledWith("A", "t1");
  });

  it("cancelar não apaga", async () => {
    confirmar.mockResolvedValue(false);
    await excluirTransferencia("t1");
    expect(apagar).not.toHaveBeenCalled();
  });

  it("sem sessão diz-o e não apaga", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await excluirTransferencia("t1");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(apagar).not.toHaveBeenCalled();
  });

  it("diz porquê quando não se pode (já não existe, recusa) e quando ficou guardado", async () => {
    apagar.mockResolvedValue({ estado: "invalido", erro: "Esta transferência já não existe." });
    await excluirTransferencia("t1");
    expect(mostrarToast).toHaveBeenLastCalledWith("Esta transferência já não existe.");
    apagar.mockResolvedValue({ estado: "recusado", erro: "regra" });
    await excluirTransferencia("t1");
    expect(mostrarToast).toHaveBeenLastCalledWith("regra");
    apagar.mockResolvedValue({ estado: "guardado" });
    await excluirTransferencia("t1");
    expect(mostrarToast).toHaveBeenLastCalledWith(MSG_PENDENTE);
  });
});

describe("moverCargaComPergunta", () => {
  it("pergunta com o verbo «Mover», sem vermelho, e só depois move", async () => {
    await moverCargaComPergunta("Continente", "c1", "Alimentação");
    expect(confirmar).toHaveBeenCalledWith("Mover Continente para despesas comuns?", {
      verbo: "Mover",
      perigo: false,
    });
    expect(mover).toHaveBeenCalledWith("A", "c1", "Alimentação");
  });

  it("cancelar não move", async () => {
    confirmar.mockResolvedValue(false);
    await moverCargaComPergunta("Continente", "c1", "Outros");
    expect(mover).not.toHaveBeenCalled();
  });

  it("sem sessão diz-o e não move", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await moverCargaComPergunta("Continente", "c1", "Outros");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(mover).not.toHaveBeenCalled();
  });

  it("uma carga que já não existe diz-o", async () => {
    mover.mockResolvedValue({ estado: "invalido", erro: "Este carregamento já não existe." });
    await moverCargaComPergunta("Continente", "c1", "Outros");
    expect(mostrarToast).toHaveBeenCalledWith("Este carregamento já não existe.");
  });
});
