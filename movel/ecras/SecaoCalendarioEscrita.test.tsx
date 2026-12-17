// A escrita do Calendário (Planear) na app nativa: o «+» regista um evento e tocar num evento do dia
// abre o menu com Apagar. Os pacotes são os que a web grava para os mesmos dados (`criarEvento` e
// `removerEvento` de `services/eventosService.ts`, a correr a sério), escritos À MÃO, em cêntimos;
// só o ponto de escrita é simulado. O `push` do Firebase dá ids que se contam desde 1 (`ID_1`...).
// «Hoje» é 15/07/2026 (a conta de exemplo: Dentista a 17/07 com € 60,00).
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas } from "./folhaDeTeste";
import { excluirEvento } from "../registo/acoesEvento";
import EcraPlaneamento from "./EcraPlaneamento";

const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = { contador: 0 };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {}),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return Promise.resolve();
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>) => {
    mockPacotes.push(patch);
    return Promise.resolve();
  }),
  estaLigado: () => true,
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "A" } },
}));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("firebase/database", () => ({
  onValue: jest.fn(),
  push: () => ({ key: `ID_${++mockEscrita.contador}` }),
  ref: () => ({}),
  update: jest.fn(),
}));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string]>(async () => true);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string) => mockConfirmar(mensagem),
}));
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/EcraSobreposto", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/PainelFlutuante", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.contador = 0;
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
  carregarContaExemplo();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));

async function abrirCalendario() {
  await render(<EcraPlaneamento />);
  await fireEvent.press(screen.getByRole("tab", { name: "Calendário" }));
}

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

describe("Calendário: registar um evento dá o pacote da web", () => {
  it("o «+» abre Novo evento e regista com o valor, em cêntimos, e a data de hoje", async () => {
    await abrirCalendario();
    await fireEvent.press(screen.getByRole("button", { name: "Registar evento" }));
    expect(screen.getByRole("header", { name: "Novo evento" })).toBeTruthy();
    await digitar("Quanto? (opcional)", "1500");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), " Inspeção ");
    await fireEvent.press(folha("Novo evento").getByRole("button", { name: "Registar evento" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(canonico(mockPacotes[0])).toBe(
      canonico({ "eventos/ID_1": { titulo: "Inspeção", data: "2026-07-15", valor: 1500 } }),
    );
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith("Evento registado");
  });

  it("sem valor grava o evento sem valor (nada de undefined)", async () => {
    await abrirCalendario();
    await fireEvent.press(screen.getByRole("button", { name: "Registar evento" }));
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Reunião");
    await fireEvent.press(folha("Novo evento").getByRole("button", { name: "Registar evento" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]).toEqual({ "eventos/ID_1": { titulo: "Reunião", data: "2026-07-15" } });
  });

  it("sem descrição diz a frase da web e não grava", async () => {
    await abrirCalendario();
    await fireEvent.press(screen.getByRole("button", { name: "Registar evento" }));
    await fireEvent.press(folha("Novo evento").getByRole("button", { name: "Registar evento" }));
    expect(await screen.findByText("Descrição obrigatória.")).toBeTruthy();
    expect(mockPacotes).toEqual([]);
  });
});

describe("Calendário: apagar um evento", () => {
  /** Toca no dia 17, depois no Dentista: a folha do dia sai e só então abre o menu. */
  async function menuDoDentista() {
    await abrirCalendario();
    await fireEvent.press(screen.getByLabelText(/^Dia 17/));
    await fireEvent.press(folha("17/07").getByRole("button", { name: "Dentista, € 60,00" }));
    expect(screen.queryByLabelText("Folha 17/07")).toBeNull();
    return folha("Dentista");
  }

  it("tocar no evento fecha o dia e abre o menu; Apagar pergunta e apaga", async () => {
    const menu = await menuDoDentista();
    await fireEvent.press(menu.getByRole("button", { name: "Apagar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockConfirmar).toHaveBeenCalledWith("Apagar Dentista?");
    expect(mockPacotes[0]).toEqual({ "eventos/e1": null });
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith("Evento apagado");
  });

  it("cancelar a pergunta não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    const menu = await menuDoDentista();
    await fireEvent.press(menu.getByRole("button", { name: "Apagar" }));
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockPacotes).toEqual([]);
  });

  it("um evento já apagado noutro aparelho diz-se, sem perguntar", async () => {
    useEventosStore.setState({ itens: [] });
    await excluirEvento("e1");
    expect(mostrarToast).toHaveBeenCalledWith("Este evento já não existe.");
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(mockPacotes).toEqual([]);
  });
});
