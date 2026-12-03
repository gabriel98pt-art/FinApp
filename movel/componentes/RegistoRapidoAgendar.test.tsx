// Agendar a partir do registo rápido (F5): quando o interruptor aparece, o que grava e o que muda
// quando a folha abre um agendado do sino (Editar, Editar e confirmar).
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { VEICULO_VAZIO } from "@partilhado/constants/veiculoPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { caminhoNoCalendario, ID_FIXO } from "@partilhado/testes/casosRegisto";
import type { PedidoAgendada } from "../agendadas/pedidoAgendada";
import { pedirLicencaSePorDecidir } from "../agendadas/avisos";
import { terminarSaidasDeTeste } from "./terminarSaidasDeTeste";

jest.mock("react-native-screens", () => jest.requireActual("./mockScreensComControlo").criarMock());
import RegistoRapido, { type TipoFolha } from "./RegistoRapido";
import { useTemaEscolhidoStore } from "../temaEscolhido";

const mockGravado: Record<string, unknown> = {};
jest.mock("@partilhado/services/outbox", () => ({
  gravarValor: (_uid: string, caminho: string, valor: unknown) => {
    mockGravado[caminho] = valor;
    return Promise.resolve();
  },
  gravarPatch: (_uid: string, patch: Record<string, unknown>) => {
    Object.assign(mockGravado, patch);
    return Promise.resolve();
  },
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
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
}));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
// Os avisos do sistema não correm aqui: só se confirma que a licença é pedida depois de gravar.
jest.mock("../agendadas/avisos", () => ({
  prepararAvisos: jest.fn(async () => {}),
  pedirLicencaSePorDecidir: jest.fn(async () => {}),
  reconciliarAvisos: jest.fn(async () => {}),
}));

const INTERRUPTOR = { name: "Agendar e lembrar no dia" };

function fixarHoje() {
  jest.useFakeTimers({
    now: new Date(2026, 6, 15, 12, 0, 0),
    doNotFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "setImmediate",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "performance",
      "hrtime",
    ],
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockGravado)) delete mockGravado[k];
  useTemaEscolhidoStore.setState({ tema: "anel-claro" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, contasCartoes: [] } });
  useDespesasStore.setState({ itens: [], carregado: true });
  useReceitasStore.setState({ itens: [], carregado: true });
  useVeiculoStore.setState({ dados: VEICULO_VAZIO, carregado: true });
  fixarHoje();
});
afterEach(() => jest.useRealTimers());

async function montar(tipo: TipoFolha = "despesa", agendada?: PedidoAgendada) {
  const aoFechar = jest.fn();
  const ecra = await render(
    <RegistoRapido aberta tipo={tipo} agendada={agendada} aoFechar={aoFechar} />,
  );
  return { aoFechar, ...ecra };
}

async function escrever(rotulo: string, texto: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), texto);
}
async function digitar(digitos: string) {
  for (const d of digitos) {
    const campo = screen.getByLabelText("Quanto?");
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}
/** Escolhe 20/08/2026 (depois de «hoje», 15/07/2026). */
async function escolherDataFutura() {
  const { meses, rotuloDia } = caminhoNoCalendario("2026-08-20");
  await fireEvent.press(screen.getByText("Escolher data"));
  for (let i = 0; i < meses; i++) {
    await fireEvent.press(screen.getByRole("button", { name: "Próximo mês" }));
  }
  await fireEvent.press(screen.getByRole("button", { name: rotuloDia }));
}

describe("o interruptor «Agendar e lembrar no dia»", () => {
  it("com a data de hoje não aparece", async () => {
    await montar();
    expect(screen.queryByRole("switch", INTERRUPTOR)).toBeNull();
  });

  it("com a data depois de hoje aparece, desligado, e o botão continua «Registar»", async () => {
    await montar();
    await escolherDataFutura();
    const interruptor = screen.getByRole("switch", INTERRUPTOR);
    expect(interruptor.props.accessibilityState.checked).toBe(false);
    expect(screen.getByRole("button", { name: "Registar" })).toBeTruthy();
  });

  it("desligado, registar grava o lançamento de sempre (o comportamento de hoje não muda)", async () => {
    const { aoFechar } = await montar();
    await escrever("Descrição", "Renda");
    await digitar("85000");
    await escolherDataFutura();
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(Object.keys(mockGravado)).toEqual([`despesasCorrentes/${ID_FIXO}`]);
    expect(pedirLicencaSePorDecidir).not.toHaveBeenCalled();
  });

  it("ligado, o botão diz «Agendar», grava em agendadas e pede a licença depois", async () => {
    const { aoFechar } = await montar();
    await escrever("Descrição", "Renda");
    await digitar("85000");
    await escolherDataFutura();
    await fireEvent.press(screen.getByRole("switch", INTERRUPTOR));
    expect(screen.queryByRole("button", { name: "Registar" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Agendar" }));
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Agendado para 20/08");
    expect(Object.keys(mockGravado)).toEqual([`agendadas/${ID_FIXO}`]);
    expect(mockGravado[`agendadas/${ID_FIXO}`]).toMatchObject({
      tipo: "despesa",
      descricao: "Renda",
      valor: 85000,
      data: "2026-08-20",
      etiqueta: "Outros",
      conta: "",
    });
    await waitFor(() => expect(pedirLicencaSePorDecidir).toHaveBeenCalledTimes(1));
  });

  it("uma receita agenda-se do mesmo modo", async () => {
    await montar("receita");
    await escrever("Descrição", "Salário");
    await digitar("100000");
    await escolherDataFutura();
    await fireEvent.press(screen.getByRole("switch", INTERRUPTOR));
    await fireEvent.press(screen.getByRole("button", { name: "Agendar" }));
    await waitFor(() =>
      expect(mockGravado[`agendadas/${ID_FIXO}`]).toMatchObject({ tipo: "receita" }),
    );
  });

  it("parcelar e reembolso não se agendam: o interruptor some", async () => {
    await montar();
    await escolherDataFutura();
    expect(screen.getByRole("switch", INTERRUPTOR)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    expect(screen.queryByRole("switch", INTERRUPTOR)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    expect(screen.queryByRole("switch", INTERRUPTOR)).toBeNull();
  });

  it("o veículo não se agenda", async () => {
    await montar("despesaVeiculo");
    await escolherDataFutura();
    expect(screen.queryByRole("switch", INTERRUPTOR)).toBeNull();
  });

  it("uma edição não se agenda", async () => {
    useDespesasStore.setState({
      itens: [{ id: "d1", descricao: "Café", valor: 250, data: "2026-08-20", categoria: "Outros" }],
      carregado: true,
    });
    await render(<RegistoRapido aberta tipo="despesa" editandoId="d1" aoFechar={jest.fn()} />);
    expect(screen.queryByRole("switch", INTERRUPTOR)).toBeNull();
    expect(screen.getByRole("button", { name: "Guardar alterações" })).toBeTruthy();
  });
});

describe("a folha aberta com um agendado do sino", () => {
  const agendada = {
    id: "g1",
    tipo: "despesa" as const,
    descricao: "Renda",
    valor: 85000,
    data: "2026-07-14",
    etiqueta: "Casa",
    conta: "",
    criadoEm: 7,
  };

  it("Editar: abre preenchido, sem reembolso, parcelas nem interruptor; guarda por cima do mesmo id", async () => {
    const { aoFechar } = await montar("despesa", { agendada, modo: "editar" });
    expect(screen.getByText("Editar agendado")).toBeTruthy();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Renda");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("850,00");
    expect(screen.queryByRole("button", { name: "Parcelar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reembolso" })).toBeNull();
    expect(screen.queryByRole("switch", INTERRUPTOR)).toBeNull();
    // Nada mudado, nada a guardar.
    expect(screen.getByRole("button", { name: "Guardar alterações" })).toBeDisabled();
    await escrever("Descrição", "Renda de dezembro");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(Object.keys(mockGravado)).toEqual(["agendadas/g1"]);
    expect(mockGravado["agendadas/g1"]).toMatchObject({
      descricao: "Renda de dezembro",
      criadoEm: 7,
      data: "2026-07-14",
    });
  });

  it("Editar e confirmar: um só pacote, cria o lançamento e apaga o agendado", async () => {
    const { aoFechar } = await montar("despesa", {
      agendada,
      modo: "confirmar",
      aviso: "O cartão ou a conta deste agendado já não existe.",
    });
    expect(screen.getByText("Confirmar lançamento")).toBeTruthy();
    expect(screen.getByText("O cartão ou a conta deste agendado já não existe.")).toBeTruthy();
    await digitar("5");
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Despesa registada");
    expect(Object.keys(mockGravado).sort()).toEqual(
      ["agendadas/g1", `despesasCorrentes/${ID_FIXO}`].sort(),
    );
    expect(mockGravado["agendadas/g1"]).toBeNull();
    expect(mockGravado[`despesasCorrentes/${ID_FIXO}`]).toMatchObject({
      descricao: "Renda",
      valor: 850005,
    });
  });

  it("abrir de novo sem agendado recomeça um registo normal", async () => {
    const aoFechar = jest.fn();
    const { rerender } = await render(
      <RegistoRapido
        aberta
        tipo="despesa"
        agendada={{ agendada, modo: "editar" }}
        aoFechar={aoFechar}
      />,
    );
    await rerender(<RegistoRapido aberta={false} tipo="despesa" aoFechar={aoFechar} />);
    await act(async () => {});
    await terminarSaidasDeTeste();
    await rerender(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    expect(screen.getByText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("");
    expect(screen.getByRole("button", { name: "Parcelar" })).toBeTruthy();
  });
});
