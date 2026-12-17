// Importar com PAGAMENTOS DE FATURA na NATIVA (P6d): o ecrã verdadeiro, do «Importar N» até à
// gravação. Os casos de `testes/casosImportacaoPagamentos.ts` (escritos à mão) correm aqui como a
// pessoa os faria; a escrita tem de ser UM `update` na raiz da conta, direto (nunca pela caixa de
// saída), com o pacote do caso byte a byte. A web chega ao mesmo estado final (ver
// `services/importacaoPagamentos.test.ts`). Mais: o que a folha de confirmação mostra, as recusas
// (sem rede, fila pendente, lista ou devido que mudaram), os 15 s sem resposta, a recusa do
// servidor, e reabrir um rascunho selado com pagamentos.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { registrarErro } from "@partilhado/services/erroService";
import { gravarPatch } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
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
  CASOS_PAGAMENTOS,
  MASTER,
  cfgPagamentos,
  contaDePagamentos,
  linhaPagamento,
  type CasoPagamentos,
} from "@partilhado/testes/casosImportacaoPagamentos";
import { MSG_FILA_PENDENTE } from "@partilhado/services/outbox";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { limiteDaResposta, LIMITE_RESPOSTA_MS } from "../registo/registarFaturas";
import { fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas } from "./folhaDeTeste";
import EcraImportar from "./EcraImportar";

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({ File: class {} }));
jest.mock("../pdf/useLeitorPdf", () => ({
  useLeitorPdf: () => ({ vista: null, ler: jest.fn(), cancelar: jest.fn() }),
}));

// ---- O banco e a caixa de saída são simulados: o que interessa é o que chega a `update` ----
const mockEnvio = {
  /** O que o servidor responde ao `update`. */
  resposta: (): Promise<void> => Promise.resolve(),
  /** O que o `exigirRede` responde. */
  rede: (): Promise<void> => Promise.resolve(),
  contador: 0,
  pacotes: [] as Record<string, unknown>[],
};
jest.mock("firebase/database", () => ({
  ref: () => ({}),
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que são pedidos.
  push: () => ({ key: `ID_${++mockEnvio.contador}` }),
  update: jest.fn((_r: unknown, pacote: Record<string, unknown>) => {
    mockEnvio.pacotes.push(pacote);
    return mockEnvio.resposta();
  }),
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  exigirRede: jest.fn(() => mockEnvio.rede()),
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

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });
const botao = (nome: string | RegExp) => screen.getByRole("button", { name: nome });
const MSG_SEM_RESPOSTA =
  "Sem resposta do servidor. Confira em Cartões antes de importar outra vez.";

/** A conta de pagamentos nas stores e o rascunho com as linhas do caso. */
function prepararConta(c: Pick<CasoPagamentos, "linhas">, conta = contaDePagamentos()) {
  useCfgStore.setState({
    cfg: { ...cfgPagamentos(), faturasPagas: conta.faturasPagas as never },
    carregado: true,
    erro: false,
  });
  useReceitasStore.setState(lista(conta.receitas));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista(conta.fixas));
  useTransferenciasStore.setState(lista(conta.transferencias));
  useParcelasStore.setState(lista(conta.parcelas ?? []));
  useVeiculoStore.setState({
    dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
  useImportacaoStore.getState().resetar();
  useImportacaoStore.getState().setLinhas(c.linhas);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEnvio.contador = 0;
  mockEnvio.pacotes = [];
  mockEnvio.resposta = () => Promise.resolve();
  mockEnvio.rede = () => Promise.resolve();
  limiteDaResposta.ms = LIMITE_RESPOSTA_MS;
  esquecerFolhas();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});
afterEach(() => {
  limiteDaResposta.ms = LIMITE_RESPOSTA_MS;
});

/** Do «Importar N» à folha de confirmação (sem duplicatas). */
async function abrirConfirmacao(total: number) {
  await fireEvent.press(botao(`Importar ${total}`));
  return screen.findByLabelText("Folha Rever antes de importar");
}

describe("EcraImportar (nativa): os pagamentos de fatura gravam o pacote do caso numa só escrita direta", () => {
  for (const c of CASOS_PAGAMENTOS) {
    it(c.nome, async () => {
      prepararConta(c);
      await render(<EcraImportar />);
      const folha = await abrirConfirmacao(c.total);
      await fireEvent.press(within(folha).getByRole("button", { name: `Importar ${c.total}` }));
      await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
      // UM `update`, com o pacote byte a byte; nunca pela caixa de saída.
      expect(mockEnvio.pacotes).toHaveLength(1);
      expect(JSON.stringify(mockEnvio.pacotes[0])).toBe(JSON.stringify(c.pacote));
      expect(gravarPatch).not.toHaveBeenCalled();
      expect(useImportacaoStore.getState().totalImportado).toBe(c.total);
      expect(
        await screen.findByText(
          c.total === 1 ? "1 lançamento importado" : `${c.total} lançamentos importados`,
        ),
      ).toBeTruthy();
      // Com pagamentos não há «Desfazer importação»: diz-se onde se desfaz.
      expect(screen.queryByRole("button", { name: "Desfazer importação" })).toBeNull();
      expect(
        screen.getByText(
          "Esta importação tem pagamentos de fatura: para desfazer, apague-os em Cartões.",
        ),
      ).toBeTruthy();
    });
  }
});

describe("EcraImportar (nativa): a folha de confirmação mostra cada pagamento", () => {
  it("cartão, mês, valor e o que fica por pagar, encadeado quando a fatura é a mesma", async () => {
    const c = CASOS_PAGAMENTOS.find((x) => x.nome === "dois parciais da mesma fatura")!;
    prepararConta(c);
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(2);
    expect(within(folha).getByText("Pagamentos de fatura")).toBeTruthy();
    // Visa A agosto, devido 400,00: depois de 100,00 faltam 300,00; depois de mais 50,00, 250,00.
    expect(
      within(folha).getByLabelText(/^Visa A, agosto 2026: .*100,00.*Fica por pagar .*300,00/),
    ).toBeTruthy();
    expect(
      within(folha).getByLabelText(/^Visa A, agosto 2026: .*50,00.*Fica por pagar .*250,00/),
    ).toBeTruthy();
  });

  it("um pagamento que quita diz que a fatura fica paga", async () => {
    const c = CASOS_PAGAMENTOS.find((x) => x.nome === "dois cartões")!;
    prepararConta(c);
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(2);
    expect(within(folha).getAllByLabelText(/Fica paga$/)).toHaveLength(2);
    expect(within(folha).getByLabelText(new RegExp(`^${MASTER}, agosto 2026`))).toBeTruthy();
  });

  it("sem pagamentos a folha não tem a secção dos pagamentos", async () => {
    prepararConta({
      linhas: [{ ...linhaPagamento(0, 100), destino: "lancamento", contaEscolhida: "Conta D" }],
    });
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(1);
    expect(within(folha).queryByText(/Pagamentos? de fatura/)).toBeNull();
  });
});

describe("EcraImportar (nativa): o que se recusa antes de gravar", () => {
  const c = CASOS_PAGAMENTOS[0];

  async function tentar() {
    prepararConta(c);
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(c.total);
    await fireEvent.press(within(folha).getByRole("button", { name: `Importar ${c.total}` }));
    return folha;
  }

  /** Nada gravado, nada selado, nenhum id pedido, nada marcado. */
  function nadaAconteceu() {
    expect(mockEnvio.pacotes).toEqual([]);
    expect(useImportacaoStore.getState().idsDaConfirmacao).toBeNull();
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    expect(mockEnvio.contador).toBe(0);
  }

  it("sem rede: a frase tal e qual, sem selo e sem pedir ids", async () => {
    mockEnvio.rede = () => Promise.reject(new Error(MSG_SEM_REDE));
    const folha = await tentar();
    expect(await within(folha).findByText(MSG_SEM_REDE)).toBeTruthy();
    nadaAconteceu();
  });

  it("com envios por enviar: a frase da fila pendente, tal e qual", async () => {
    mockEnvio.rede = () => Promise.reject(new Error(MSG_FILA_PENDENTE));
    const folha = await tentar();
    expect(await within(folha).findByText(MSG_FILA_PENDENTE)).toBeTruthy();
    nadaAconteceu();
  });

  it("a lista de pagamentos mudou depois de a folha abrir: «A fatura mudou entretanto»", async () => {
    prepararConta(c);
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(c.total);
    // Outro aparelho pagou 10,00 desta fatura entretanto.
    useCfgStore.setState({
      cfg: {
        ...useCfgStore.getState().cfg,
        faturasPagas: {
          "Visa A": {
            "2026-08": {
              pagamentos: [{ id: "x", data: "2026-08-01", valor: 1000, de: "Conta D" }],
            },
          },
        } as never,
      },
    });
    await fireEvent.press(within(folha).getByRole("button", { name: `Importar ${c.total}` }));
    expect(
      await within(folha).findByText("A fatura mudou entretanto. Veja os valores e tente de novo."),
    ).toBeTruthy();
    nadaAconteceu();
  });

  it("o valor devido mudou depois de a folha abrir: o mesmo aviso", async () => {
    prepararConta(c);
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(c.total);
    // Chegou uma compra nova no Visa A no ciclo de julho.
    useDespesasStore.setState(
      lista([
        ...useDespesasStore.getState().itens,
        {
          id: "novo",
          descricao: "Compra nova",
          valor: 5000,
          data: "2026-07-20",
          categoria: "Compras",
          contaCartao: "Visa A",
        },
      ]),
    );
    await fireEvent.press(within(folha).getByRole("button", { name: `Importar ${c.total}` }));
    expect(
      await within(folha).findByText("A fatura mudou entretanto. Veja os valores e tente de novo."),
    ).toBeTruthy();
    nadaAconteceu();
  });

  it("um domínio da conta sem sincronizar: recusa", async () => {
    prepararConta(c);
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(c.total);
    useParcelasStore.setState({ erro: true });
    await fireEvent.press(within(folha).getByRole("button", { name: `Importar ${c.total}` }));
    expect(
      await within(folha).findByText(
        "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
      ),
    ).toBeTruthy();
    nadaAconteceu();
  });

  it("as faturas por sincronizar nem deixam abrir a folha", async () => {
    prepararConta(c);
    useParcelasStore.setState({ carregado: false });
    await render(<EcraImportar />);
    await fireEvent.press(botao(`Importar ${c.total}`));
    expect(screen.queryByLabelText("Folha Rever antes de importar")).toBeNull();
  });
});

describe("EcraImportar (nativa): a resposta do servidor", () => {
  const c = CASOS_PAGAMENTOS[0];

  async function confirmar() {
    prepararConta(c);
    await render(<EcraImportar />);
    const folha = await abrirConfirmacao(c.total);
    await fireEvent.press(within(folha).getByRole("button", { name: `Importar ${c.total}` }));
    return folha;
  }

  it("o servidor recusa: nada entrou, o selo sai, não fica importado e regista-se", async () => {
    mockEnvio.resposta = () =>
      Promise.reject(Object.assign(new Error("PERMISSION_DENIED"), { code: "permission_denied" }));
    const folha = await confirmar();
    expect(await within(folha).findByText(/Não foi possível/)).toBeTruthy();
    await waitFor(() => expect(useImportacaoStore.getState().idsDaConfirmacao).toBeNull());
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    expect(registrarErro).toHaveBeenCalledTimes(1);
    // Pode repetir: as linhas continuam editáveis (sem selo).
    expect(screen.queryByText(/Esta importação já foi pedida/)).toBeNull();
  });

  it("sem resposta em 15 s: a frase, o botão preso até acabar; aceite tarde fica importado", async () => {
    limiteDaResposta.ms = 30;
    let aceitar: () => void = () => {};
    mockEnvio.resposta = () => new Promise<void>((r) => (aceitar = r));
    const folha = await confirmar();
    expect(await within(folha).findByText(MSG_SEM_RESPOSTA)).toBeTruthy();
    // O botão fica desligado enquanto a escrita não terminar, e o rascunho continua selado.
    expect(
      within(folha).getByRole("button", { name: "Aguarde…" }).props.accessibilityState.disabled,
    ).toBe(true);
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    expect(useImportacaoStore.getState().idsDaConfirmacao).not.toBeNull();
    // A resposta chega tarde, aceite: fica importado.
    aceitar();
    await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
    expect(await screen.findByText("1 lançamento importado")).toBeTruthy();
    expect(mockEnvio.pacotes).toHaveLength(1);
  });

  it("sem resposta e depois recusada: nada entrou, o selo sai e o botão volta", async () => {
    limiteDaResposta.ms = 30;
    let recusar: () => void = () => {};
    mockEnvio.resposta = () =>
      new Promise<void>((_ok, nao) => (recusar = () => nao(new Error("UNAVAILABLE"))));
    const folha = await confirmar();
    expect(await within(folha).findByText(MSG_SEM_RESPOSTA)).toBeTruthy();
    recusar();
    await waitFor(() => expect(useImportacaoStore.getState().idsDaConfirmacao).toBeNull());
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    expect(await within(folha).findByRole("button", { name: `Importar ${c.total}` })).toBeTruthy();
  });
});

describe("EcraImportar (nativa): reabrir um rascunho selado com pagamentos", () => {
  const c = CASOS_PAGAMENTOS[0];

  it("os ids já estão nas stores: passa a importado, sem reenviar", async () => {
    prepararConta(c);
    useImportacaoStore.getState().selarConfirmacao(["ID_1", "ID_2"], [], []);
    // O lançamento do pagamento já chegou à conta.
    useDespesasStore.setState(
      lista([
        ...useDespesasStore.getState().itens,
        {
          id: "ID_1",
          descricao: "Cartão de Crédito Visa A",
          valor: 15000,
          data: "2026-08-02",
          categoria: "Cartão de Crédito",
          origem: "fat",
        },
      ]),
    );
    await render(<EcraImportar />);
    expect(await screen.findByText("1 lançamento importado")).toBeTruthy();
    expect(mockEnvio.pacotes).toEqual([]);
    expect(
      screen.getByText(
        "Esta importação tem pagamentos de fatura: para desfazer, apague-os em Cartões.",
      ),
    ).toBeTruthy();
  });

  it("os ids NÃO estão nas stores: não sabemos se chegou, não se reenvia e o botão fica desligado", async () => {
    prepararConta(c);
    useImportacaoStore.getState().selarConfirmacao(["ID_1", "ID_2"], [], []);
    await render(<EcraImportar />);
    expect(
      await screen.findByText(
        "Não sabemos se esta importação chegou. Confira em Cartões; se não estiver lá, limpe e importe de novo.",
      ),
    ).toBeTruthy();
    expect(botao("Importar 1").props.accessibilityState.disabled).toBe(true);
    expect(mockEnvio.pacotes).toEqual([]);
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    // Limpar continua possível.
    expect(botao("Limpar")).toBeTruthy();
  });
});
