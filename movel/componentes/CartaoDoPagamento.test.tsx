import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import {
  canonico,
  CASOS_PARCELAS_ESCRITA,
  cfgEscrita,
  despesasEscrita,
} from "@partilhado/testes/casosParcelasEscrita";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import CartaoDoPagamento, { MSG_PAGAMENTO_JA_NAO_EXISTE } from "./CartaoDoPagamento";
import { opcaoDeConta } from "../prova/opcaoDeConta";

// Só o ponto de escrita e o servidor são simulados: o serviço de lançamentos e o limite de espera
// correm a sério, para o pacote se poder comparar com o esperado à mão (e igual ao da web).
const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = {
  resposta: (): Promise<void> => Promise.resolve(),
  ligado: true as boolean | undefined,
};
jest.mock("@partilhado/services/outbox", () => ({
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  gravarPatch: jest.fn(),
  estaLigado: () => mockEscrita.ligado,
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
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("./BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; children: unknown }) =>
      props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.ligado = true;
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  useCfgStore.setState({ cfg: cfgEscrita, carregado: true });
  useDespesasStore.setState({ itens: despesasEscrita, carregado: true, erro: false });
});

async function montar(id: string) {
  const aoFechar = jest.fn();
  const ecra = await render(<CartaoDoPagamento aberta despesaId={id} aoFechar={aoFechar} />);
  return { aoFechar, ...ecra };
}
const escolher = async (nome: string) => {
  await fireEvent.press(screen.getByRole("button", { name: /^Cartão/ }));
  await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta(nome) }));
};
const guardar = () => fireEvent.press(screen.getByRole("button", { name: "Guardar" }));

describe("CartaoDoPagamento: os pacotes da web, à mão", () => {
  const casos = CASOS_PARCELAS_ESCRITA.filter((c) => c.operacao.tipo === "cartaoDoPagamento");
  it.each(casos.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const { aoFechar } = await montar(c.alvo);
    if (c.operacao.tipo !== "cartaoDoPagamento" || !("pacote" in c.esperado)) return;
    await escolher(c.operacao.cartao || "Sem cartão");
    await guardar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalled());
    expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
  });
});

describe("CartaoDoPagamento", () => {
  it("mostra o pagamento (descrição, nota e valor) e o cartão de agora", async () => {
    await montar("dL12");
    expect(screen.getByRole("header", { name: "Cartão deste pagamento" })).toBeTruthy();
    expect(screen.getByText(/Viagem · 1ª de 3 · .*300,01/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Cartão, Visa A/ })).toBeTruthy();
  });

  it("guardar sem mexer grava o lançamento tal e qual (nada se perde)", async () => {
    const { aoFechar } = await montar("dL12");
    await guardar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalled());
    const d = despesasEscrita.find((x) => x.id === "dL12")!;
    const { id, ...resto } = d;
    expect(mockPacotes).toEqual([{ [`despesasCorrentes/${id}`]: resto }]);
  });

  it("o aviso de sucesso diz que o cartão foi atualizado", async () => {
    const { aoFechar } = await montar("mB7");
    await escolher("Visa A");
    await guardar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalled());
    expect(mostrarToast).toHaveBeenCalledWith("Cartão atualizado");
  });

  it("se o lançamento desapareceu entretanto, diz-se e não se cria outro", async () => {
    const { aoFechar } = await montar("mB7");
    // Entre o toque e a leitura da conta, outro aparelho apagou o lançamento.
    const estado = useDespesasStore.getState();
    jest.spyOn(useDespesasStore, "getState").mockReturnValueOnce({ ...estado, itens: [] });
    await guardar();
    expect(await screen.findByText(MSG_PAGAMENTO_JA_NAO_EXISTE)).toBeTruthy();
    expect(mockPacotes).toEqual([]);
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("recusa do servidor: a folha fica aberta com a escolha e a frase", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" }));
    const { aoFechar } = await montar("mB7");
    await escolher("Visa A");
    await guardar();
    expect(await screen.findByText("Não foi possível guardar. Tente de novo.")).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Cartão, Visa A/ })).toBeTruthy();
  });

  it("sem rede: guardado no telemóvel, a folha fecha e o pacote fica na caixa", async () => {
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    const { aoFechar } = await montar("mB7");
    await escolher("Visa A");
    await guardar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalled(), { timeout: 4000 });
    expect(mostrarToast).toHaveBeenCalledWith(MSG_PENDENTE);
    expect(mockPacotes).toHaveLength(1);
  });

  it("um segundo toque em Guardar enquanto grava não cria outro pacote", async () => {
    mockEscrita.resposta = () => new Promise<void>(() => {});
    await montar("mB7");
    await escolher("Visa A");
    await guardar();
    await guardar();
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
  });

  it("sem sessão diz que a sessão terminou", async () => {
    await montar("mB7");
    await act(async () => useAuthStore.setState({ status: "deslogado", sessao: null }));
    await guardar();
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });
});
