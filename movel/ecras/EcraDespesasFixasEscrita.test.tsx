// A escrita da aba Fixas de Despesas na app nativa: tocar na linha abre o menu, e «Marcar como
// paga», «Desmarcar paga» e «Apagar» gravam o MESMO pacote que a web grava para os mesmos dados
// (`alternarPagoDespesaFixa` e `atualizarDespesaFixa` de `services/lancamentosService.ts`, a correr a
// sério). Cada pacote esperado está escrito À MÃO, em cêntimos, a partir do que a web faz; só o
// ponto de escrita é simulado. O `push` do Firebase dá ids que se contam desde 1 (`ID_1`...).
// «Hoje» é 15/07/2026 e o mês visível é julho (a conta de exemplo: Renda paga, Ginásio e Streaming
// por pagar).
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useDespesasFixasStore, useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { despesasExemplo, fixasExemplo } from "@partilhado/testes/contaExemplo";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import type { DespesaCorrente } from "@partilhado/types";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas } from "./folhaDeTeste";
import EcraDespesas from "./EcraDespesas";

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

// O espelho que a web gravou quando a Renda foi marcada paga em julho.
const espelhoRenda: DespesaCorrente = {
  id: "dcR",
  descricao: "Renda",
  valor: 60000,
  data: "2026-07-05",
  categoria: "Casa",
  origem: "fixa",
  fixaId: "f1",
  fixaMes: "2026-07",
};

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.contador = 0;
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
  carregarContaExemplo();
  useDespesasStore.setState({ itens: [...despesasExemplo, espelhoRenda] });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));

/** Toca na linha da fixa (abre o menu) e escolhe a ação; corre quando o menu acaba de sair. */
async function menuDaFixa(nome: string, acao: string) {
  await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
  await fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${nome}, `) }));
  await fireEvent.press(folha(nome).getByRole("button", { name: acao }));
}

describe("Despesas › Fixas: os pacotes são os da web, byte a byte", () => {
  it.each([
    [
      "marcar o Ginásio como paga: o espelho com a data de hoje e a marca, num só pacote",
      "Ginásio",
      "Marcar como paga",
      {
        "despesasCorrentes/ID_1": {
          descricao: "Ginásio",
          valor: 3500,
          data: "2026-07-15",
          categoria: "Saúde",
          origem: "fixa",
          fixaId: "f2",
          fixaMes: "2026-07",
        },
        "despesasFixas/f2/pagoPorMes/2026-07": true,
      },
      "Pago em julho 2026",
    ],
    [
      "marcar o Streaming (de cartão) como paga: o espelho leva o cartão",
      "Streaming",
      "Marcar como paga",
      {
        "despesasCorrentes/ID_1": {
          descricao: "Streaming",
          valor: 1200,
          data: "2026-07-15",
          categoria: "Lazer",
          contaCartao: "Visa",
          origem: "fixa",
          fixaId: "f3",
          fixaMes: "2026-07",
        },
        "despesasFixas/f3/pagoPorMes/2026-07": true,
      },
      "Pago em julho 2026",
    ],
    [
      "desmarcar a Renda: apaga a marca do mês e o espelho dela, num só pacote",
      "Renda",
      "Desmarcar paga",
      {
        "despesasFixas/f1/pagoPorMes/2026-07": null,
        "despesasCorrentes/dcR": null,
      },
      "Marcado como pendente",
    ],
    [
      "apagar a Renda: encerra-a em julho, a fixa inteira como a web (meses pagos ficam)",
      "Renda",
      "Apagar",
      {
        "despesasFixas/f1": {
          descricao: "Renda",
          valor: 60000,
          categoria: "Casa",
          diaVencimento: 5,
          pagoPorMes: { "2026-07": true, "2026-06": true, "2026-05": true },
          fim: "2026-07",
        },
      },
      "Despesa fixa encerrada: o histórico de meses pagos continua ali",
    ],
  ])("%s", async (_nome, fixa, acao, pacote, aviso) => {
    await menuDaFixa(fixa, acao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(canonico(mockPacotes[0])).toBe(canonico(pacote));
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith(aviso);
  });
});

describe("Despesas › Fixas: o menu da linha", () => {
  it("tocar na linha abre o menu com Marcar como paga e Apagar; Marcar grava", async () => {
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.queryByLabelText("Folha Ginásio")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: /^Ginásio, / }));
    const menu = folha("Ginásio");
    expect(menu.getByRole("button", { name: "Marcar como paga" })).toBeTruthy();
    expect(menu.getByRole("button", { name: "Apagar" })).toBeTruthy();
    expect(menu.queryByRole("button", { name: "Desmarcar paga" })).toBeNull();
    await fireEvent.press(menu.getByRole("button", { name: "Marcar como paga" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["despesasFixas/f2/pagoPorMes/2026-07"]).toBe(true);
    expect(screen.queryByLabelText("Folha Ginásio")).toBeNull();
  });

  it("numa fixa em débito direto o menu só tem Apagar (paga sozinha, como na web)", async () => {
    useDespesasFixasStore.setState({
      itens: [{ ...fixasExemplo[1]!, autoDebit: true }],
    });
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: /^Ginásio, / }));
    expect(folha("Ginásio").queryByRole("button", { name: "Marcar como paga" })).toBeNull();
    expect(folha("Ginásio").getByRole("button", { name: "Apagar" })).toBeTruthy();
  });

  it("apagar pergunta antes, e cancelar não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await menuDaFixa("Renda", "Apagar");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledWith("Apagar Renda?"));
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("com as despesas por sincronizar não se marca nada e diz porquê", async () => {
    useDespesasStore.setState({ erro: true });
    await menuDaFixa("Ginásio", "Marcar como paga");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
      ),
    );
    expect(mockPacotes).toEqual([]);
  });
});
