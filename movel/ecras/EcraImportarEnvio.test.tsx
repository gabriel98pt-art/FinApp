// O estado do envio da importação e o «Desfazer importação» no ecrã (P6d). A faixa de sucesso
// acompanha a caixa de saída enquanto está à vista: «à espera» (na fila), «chegou» (nas stores) ou
// «recusada» (na quarentena, e então NÃO é importada, o selo fica, não se limpa sozinha e não há
// Desfazer). O Desfazer só aparece com as condições da web, o envio à espera ou chegado e sem
// pagamentos de fatura. A lógica do desfazer está em `registo/desfazerImportacao.test.ts`; aqui
// prova-se o que o ecrã mostra e a ligação.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { aoMudarFila, lerFila, lerQuarentena } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_ESCRITA,
  cfgImportacao,
  contaDeImportacao,
} from "@partilhado/testes/casosImportacaoEscrita";
import { linhaPagamento } from "@partilhado/testes/casosImportacaoPagamentos";
import { desfazerImportacaoNativa } from "../registo/desfazerImportacao";
import { fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas } from "./folhaDeTeste";
import EcraImportar from "./EcraImportar";

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({ File: class {} }));
jest.mock("../pdf/useLeitorPdf", () => ({
  useLeitorPdf: () => ({ vista: null, ler: jest.fn(), cancelar: jest.fn() }),
}));
jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  ref: () => ({}),
  push: () => ({ key: "X" }),
}));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  lerFila: jest.fn(() => []),
  lerQuarentena: jest.fn(() => []),
  aoMudarFila: jest.fn(() => () => {}),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
// O desfazer em si prova-se em `registo/desfazerImportacao.test.ts`.
jest.mock("../registo/desfazerImportacao", () => ({
  ...jest.requireActual("../registo/desfazerImportacao"),
  desfazerImportacaoNativa: jest.fn(),
}));

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });
const botao = (nome: string | RegExp) => screen.getByRole("button", { name: nome });
const CASO = CASOS_ESCRITA[1];
const IDS = ["IDA", "IDB"];
const MSG_RECUSA = "O servidor recusou esta importação. Veja Mais, Definições, Caixa de saída.";
const MSG_FILA = "Guardado no telemóvel, segue quando houver rede.";
const pacoteNa = (patch: Record<string, unknown>) => [{ id: "e1", criadoEm: 1, patch }];
const PATCH = { "despesasCorrentes/IDA": {}, "receitas/IDB": {} };

/** Uma importação já feita: selada, marcada e com o ponto de desfazer no topo da pilha. */
function importadaNaSessao(linhas = CASO.linhas) {
  const conta = contaDeImportacao();
  useCfgStore.setState({ cfg: cfgImportacao(), carregado: true, erro: false });
  useReceitasStore.setState(lista(conta.receitas));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista(conta.fixas));
  useTransferenciasStore.setState(lista(conta.transferencias));
  useParcelasStore.setState(lista([]));
  useVeiculoStore.setState({
    dados: { cargas: conta.cargas, despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
  useHistoricoStore.getState().iniciar("A");
  useHistoricoStore.getState().snapshot();
  useImportacaoStore.getState().resetar();
  useImportacaoStore.getState().setLinhas(linhas);
  useImportacaoStore
    .getState()
    .selarConfirmacao(IDS, [], ["despesasCorrentes/IDA", "receitas/IDB"]);
  useImportacaoStore.getState().marcarImportado(2, useHistoricoStore.getState().pilha.indice);
}
/** Os ids da importação já estão na conta (o servidor confirmou). */
const chegou = () =>
  useDespesasStore.setState(
    lista([
      ...useDespesasStore.getState().itens,
      { id: "IDA", descricao: "x", valor: 1, data: "2026-07-14", categoria: "Outros" },
    ]),
  );

beforeEach(() => {
  jest.clearAllMocks();
  (lerFila as jest.Mock).mockReturnValue([]);
  (lerQuarentena as jest.Mock).mockReturnValue([]);
  (aoMudarFila as jest.Mock).mockImplementation(() => () => {});
  (desfazerImportacaoNativa as jest.Mock).mockResolvedValue({ estado: "feito" });
  useHistoricoStore.getState().parar();
  esquecerFolhas();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("o estado do envio na faixa de sucesso", () => {
  it("à espera na fila: diz que segue quando houver rede e tem «Desfazer importação»", async () => {
    importadaNaSessao();
    (lerFila as jest.Mock).mockReturnValue(pacoteNa(PATCH));
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    expect(screen.getByText(MSG_FILA)).toBeTruthy();
    expect(botao("Desfazer importação")).toBeTruthy();
  });

  it("chegou: sem aviso de fila, com «Desfazer importação»", async () => {
    importadaNaSessao();
    chegou();
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    expect(screen.queryByText(MSG_FILA)).toBeNull();
    expect(botao("Desfazer importação")).toBeTruthy();
  });

  it("a faixa acompanha a caixa: a fila esvazia e o aviso sai (via `aoMudarFila`)", async () => {
    importadaNaSessao();
    chegou();
    (lerFila as jest.Mock).mockReturnValue(pacoteNa(PATCH));
    let avisar: () => void = () => {};
    (aoMudarFila as jest.Mock).mockImplementation((_uid: string, cb: () => void) => {
      avisar = cb;
      return () => {};
    });
    await render(<EcraImportar />);
    expect(await screen.findByText(MSG_FILA)).toBeTruthy();
    (lerFila as jest.Mock).mockReturnValue([]);
    await act(async () => avisar());
    await waitFor(() => expect(screen.queryByText(MSG_FILA)).toBeNull());
  });

  it("recusada DEPOIS de dito «importados»: deixa de estar importada, o selo fica e diz onde ver", async () => {
    importadaNaSessao();
    (lerFila as jest.Mock).mockReturnValue(pacoteNa(PATCH));
    let avisar: () => void = () => {};
    (aoMudarFila as jest.Mock).mockImplementation((_uid: string, cb: () => void) => {
      avisar = cb;
      return () => {};
    });
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    // O servidor recusa: o pacote sai da fila e vai para a quarentena.
    (lerFila as jest.Mock).mockReturnValue([]);
    (lerQuarentena as jest.Mock).mockReturnValue(pacoteNa(PATCH));
    await act(async () => avisar());
    expect(await screen.findByText(MSG_RECUSA)).toBeTruthy();
    expect(screen.queryByText("2 lançamentos importados")).toBeNull();
    expect(screen.queryByRole("button", { name: "Desfazer importação" })).toBeNull();
    await waitFor(() => expect(useImportacaoStore.getState().importadoEm).toBeNull());
    expect(useImportacaoStore.getState().idsDaConfirmacao).toEqual(IDS);
  });

  it("recusada não se limpa sozinha aos 2 minutos", async () => {
    importadaNaSessao();
    useImportacaoStore.setState({ importadoEm: Date.now() - 2 * 60 * 1000 - 1 });
    (lerQuarentena as jest.Mock).mockReturnValue(pacoteNa(PATCH));
    await render(<EcraImportar />);
    expect(await screen.findByText(MSG_RECUSA)).toBeTruthy();
    // Dá tempo à limpeza (que não pode acontecer).
    await new Promise((r) => setTimeout(r, 50));
    expect(useImportacaoStore.getState().linhas).not.toBeNull();
    expect(useImportacaoStore.getState().idsDaConfirmacao).toEqual(IDS);
  });

  it("à espera na fila não se limpa sozinha aos 2 minutos (e limpa quando chega)", async () => {
    importadaNaSessao();
    useImportacaoStore.setState({ importadoEm: Date.now() - 2 * 60 * 1000 - 1 });
    (lerFila as jest.Mock).mockReturnValue(pacoteNa(PATCH));
    await render(<EcraImportar />);
    expect(await screen.findByText(MSG_FILA)).toBeTruthy();
    await new Promise((r) => setTimeout(r, 50));
    expect(useImportacaoStore.getState().linhas).not.toBeNull();
    expect(useImportacaoStore.getState().importadoEm).not.toBeNull();
    // Chegou ao servidor: já passou o tempo, limpa logo.
    (lerFila as jest.Mock).mockReturnValue([]);
    await act(async () => chegou());
    await waitFor(() => expect(useImportacaoStore.getState().linhas).toBeNull());
  });
});

describe("a limpeza automática", () => {
  it("com o envio na fila e o prazo já passado, o temporizador nem chega a armar-se", async () => {
    importadaNaSessao();
    useImportacaoStore.setState({ importadoEm: Date.now() - 2 * 60 * 1000 - 1 });
    (lerFila as jest.Mock).mockReturnValue(pacoteNa(PATCH));
    const original = globalThis.setTimeout;
    const esperas: unknown[] = [];
    globalThis.setTimeout = ((fn: () => void, ms?: number, ...resto: unknown[]) => {
      esperas.push(ms);
      return original(fn, ms, ...resto);
    }) as typeof setTimeout;
    try {
      await render(<EcraImportar />);
    } finally {
      globalThis.setTimeout = original;
    }
    // Prazo passado = espera de 0 ms: seria a janela da corrida entre o temporizador e a leitura.
    expect(esperas.filter((ms) => ms === 0)).toHaveLength(0);
  });
});

describe("«Desfazer importação»", () => {
  it("toca: desfaz um passo pelo `useHistorico` e as linhas voltam a ser editáveis", async () => {
    importadaNaSessao();
    chegou();
    (desfazerImportacaoNativa as jest.Mock).mockImplementation(async () => {
      useImportacaoStore.getState().desfeita();
      return { estado: "feito" };
    });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Desfazer importação"));
    await waitFor(() => expect(desfazerImportacaoNativa).toHaveBeenCalledTimes(1));
    const [uid, passo, comPagamentos] = (desfazerImportacaoNativa as jest.Mock).mock.calls[0];
    expect([uid, typeof passo, comPagamentos]).toEqual(["A", "function", false]);
    // Voltou à revisão: a caixa de marcar existe outra vez (as linhas já não estão seladas).
    expect(await screen.findAllByRole("checkbox")).not.toHaveLength(0);
    expect(screen.queryByText("2 lançamentos importados")).toBeNull();
    expect(useImportacaoStore.getState().idsDaConfirmacao).toBeNull();
  });

  it("recusado (a conta mudou): a faixa fica como estava", async () => {
    importadaNaSessao();
    chegou();
    (desfazerImportacaoNativa as jest.Mock).mockResolvedValue({
      estado: "recusado",
      erro: "A conta mudou depois da importação. Desfaça à mão.",
    });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Desfazer importação"));
    await waitFor(() => expect(desfazerImportacaoNativa).toHaveBeenCalled());
    expect(screen.getByText("2 lançamentos importados")).toBeTruthy();
    expect(useImportacaoStore.getState().idsDaConfirmacao).toEqual(IDS);
  });

  it("não aparece se depois da importação houve outra ação (a importação já não é o último passo)", async () => {
    importadaNaSessao();
    chegou();
    useHistoricoStore.getState().snapshot();
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Desfazer importação" })).toBeNull();
  });

  it("não aparece depois de fechar a app (a pilha é da sessão)", async () => {
    importadaNaSessao();
    chegou();
    useHistoricoStore.getState().iniciar("A"); // pilha vazia, como numa sessão nova
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Desfazer importação" })).toBeNull();
  });

  it("com pagamentos de fatura não há botão: diz onde desfazer", async () => {
    importadaNaSessao([{ ...CASO.linhas[0] }, linhaPagamento(7, 100)]);
    chegou();
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Desfazer importação" })).toBeNull();
    expect(
      screen.getByText(
        "Esta importação tem pagamentos de fatura: para desfazer, apague-os em Cartões.",
      ),
    ).toBeTruthy();
  });

  it("é um botão secundário (o único primário do ecrã de revisão não está aqui) e a faixa limpa-se sozinha", async () => {
    importadaNaSessao();
    chegou();
    await render(<EcraImportar />);
    expect(screen.getByText("Esta lista limpa sozinha em alguns minutos, ou")).toBeTruthy();
    expect(botao("limpa agora")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Importar \d+$/ })).toBeNull();
  });
});
