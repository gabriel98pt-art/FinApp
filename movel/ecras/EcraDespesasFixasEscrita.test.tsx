// A escrita da aba Fixas de Despesas na app nativa: tocar na linha abre o menu, e «Marcar como
// paga» e «Desmarcar paga» gravam o MESMO pacote que a web grava para os mesmos dados
// (`alternarPagoDespesaFixa` de `services/lancamentosService.ts`, a correr a sério). Diferença de
// propósito: «Apagar» (encerrar) e «Editar» gravam SÓ os campos que mudam, cada um no seu caminho;
// a web reescreve a fixa inteira, e na nativa um pedido enviado tarde da caixa de saída apagava uma
// marca de paga posta noutro aparelho. Cada pacote esperado está escrito À MÃO, em cêntimos, a partir do que a web faz; só o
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
jest.mock("../componentes/EcraSobreposto", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/PainelFlutuante", () => ({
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

/** Toca na linha da fixa (abre direto «Editar despesa fixa») e escolhe a ação dentro do cartão. */
async function menuDaFixa(nome: string, acao: string) {
  await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
  await fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${nome}, `) }));
  if (acao === "Editar") return;
  const rotulo = acao === "Apagar" ? "Apagar despesa fixa" : acao;
  await fireEvent.press(folha("Editar despesa fixa").getByRole("button", { name: rotulo }));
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
      "apagar a Renda, paga neste mês: encerra-a em julho, só o fim (a web grava a fixa inteira)",
      "Renda",
      "Apagar",
      { "despesasFixas/f1/fim": "2026-07" },
      "Despesa fixa encerrada: conta até ao fim deste mês",
    ],
    [
      "apagar o Ginásio, nunca pago: apaga-o de verdade",
      "Ginásio",
      "Apagar",
      { "despesasFixas/f2": null },
      "Despesa fixa apagada",
    ],
  ])("%s", async (_nome, fixa, acao, pacote, aviso) => {
    await menuDaFixa(fixa, acao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(canonico(mockPacotes[0])).toBe(canonico(pacote));
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith(aviso);
  });
});

describe("Despesas › Fixas: toque direto no cartão de edição", () => {
  it("tocar na linha abre direto o cartão de edição com Marcar como paga e lixeira; Marcar grava", async () => {
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.queryByLabelText("Folha Editar despesa fixa")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: /^Ginásio, / }));
    const f = folha("Editar despesa fixa");
    expect(f.getByRole("button", { name: "Marcar como paga" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Apagar despesa fixa" })).toBeTruthy();
    expect(f.queryByRole("button", { name: "Desmarcar paga" })).toBeNull();
    await fireEvent.press(f.getByRole("button", { name: "Marcar como paga" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["despesasFixas/f2/pagoPorMes/2026-07"]).toBe(true);
    expect(screen.queryByLabelText("Folha Editar despesa fixa")).toBeNull();
  });

  it("numa fixa em débito direto o cartão só tem a lixeira de apagar (paga sozinha, como na web)", async () => {
    useDespesasFixasStore.setState({
      itens: [{ ...fixasExemplo[1]!, autoDebit: true }],
    });
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: /^Ginásio, / }));
    expect(
      folha("Editar despesa fixa").queryByRole("button", { name: "Marcar como paga" }),
    ).toBeNull();
    expect(
      folha("Editar despesa fixa").getByRole("button", { name: "Apagar despesa fixa" }),
    ).toBeTruthy();
  });

  it("apagar pergunta antes, com o que acontece, e cancelar não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await menuDaFixa("Renda", "Apagar");
    await waitFor(() =>
      expect(mockConfirmar).toHaveBeenCalledWith(
        "Apagar Renda?\nJá está paga este mês: conta até ao fim do mês. Os meses pagos ficam.",
      ),
    );
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("apagar uma fixa paga só em meses anteriores põe o fim no mês passado", async () => {
    useDespesasFixasStore.setState({
      itens: [{ ...fixasExemplo[1]!, pagoPorMes: { "2026-06": true } }],
    });
    await menuDaFixa("Ginásio", "Apagar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockConfirmar).toHaveBeenCalledWith(
      "Apagar Ginásio?\nDeixa de contar a partir deste mês. Os meses pagos ficam.",
    );
    expect(mockPacotes[0]).toEqual({ "despesasFixas/f2/fim": "2026-06" });
    expect(mostrarToast).toHaveBeenCalledWith(
      "Despesa fixa encerrada: deixa de contar a partir deste mês",
    );
  });

  it("apagar uma fixa em débito automático que começa este mês e ainda não pagou apaga-a de vez", async () => {
    // Dia 20, depois de hoje (15/07): ainda não pagou. O fim no mês passado ficava antes do início.
    useDespesasFixasStore.setState({
      itens: [{ ...fixasExemplo[1]!, autoDebit: true, inicio: "2026-07" }],
    });
    await menuDaFixa("Ginásio", "Apagar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockConfirmar).toHaveBeenCalledWith("Apagar Ginásio?");
    expect(mockPacotes[0]).toEqual({ "despesasFixas/f2": null });
    expect(mostrarToast).toHaveBeenCalledWith("Despesa fixa apagada");
  });

  // A falha do teste real: a fixa apagada continuava na lista deste mês.
  it.each([
    ["nunca paga, apagada", null],
    ["encerrada no mês passado", "2026-06"],
  ])("uma fixa %s sai da lista de julho", async (_nome, fim) => {
    useDespesasFixasStore.setState({
      itens: fim === null ? [] : [{ ...fixasExemplo[1]!, fim }],
    });
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.queryByRole("button", { name: /^Ginásio, / })).toBeNull();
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

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), "");
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

/** Abre um seletor da folha pelo rótulo e escolhe a opção. */
async function escolher(rotulo: string, opcao: string) {
  const escapado = rotulo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${escapado}, `) }));
  await fireEvent.press(folha(rotulo).getByRole("button", { name: opcao }));
}

const CONTA = "Conta/cartão (opcional; se for crédito, entra na fatura)";

describe("Despesas › Fixas: criar e editar dão o registo da web", () => {
  it("o «+» do cabeçalho cria a fixa com todos os campos da web", async () => {
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa fixa" }));
    expect(screen.getByRole("header", { name: "Nova despesa fixa" })).toBeTruthy();
    await digitar("Quanto por mês?", "4590");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), " Internet ");
    await fireEvent.changeText(screen.getByLabelText("Dia do vencimento"), "8");
    await escolher(CONTA, "Visa · crédito");
    await escolher("Início (opcional)", "agosto 2026");
    await fireEvent.press(screen.getByRole("switch", { name: "Débito direto" }));
    await fireEvent.press(folha("Nova despesa fixa").getByRole("button", { name: "Criar fixa" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    // A categoria é a primeira da conta (a folha já abre com ela, como a web).
    expect(canonico(mockPacotes[0])).toBe(
      canonico({
        "despesasFixas/ID_1": {
          descricao: "Internet",
          valor: 4590,
          categoria: "Alimentação",
          contaCartao: "Visa",
          diaVencimento: 8,
          inicio: "2026-08",
          autoDebit: true,
          pagoPorMes: {},
        },
      }),
    );
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith("Despesa fixa criada");
  });

  it("sem valor a folha diz a frase da web e não grava", async () => {
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa fixa" }));
    await fireEvent.press(folha("Nova despesa fixa").getByRole("button", { name: "Criar fixa" }));
    expect(await screen.findByText("Valor inválido.")).toBeTruthy();
    expect(mockPacotes).toEqual([]);
  });

  it("ao criar, o Início já vem no mês de hoje e grava-se", async () => {
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa fixa" }));
    expect(screen.getByRole("button", { name: /^Início \(opcional\), julho 2026/ })).toBeTruthy();
    await digitar("Quanto por mês?", "1000");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Água");
    await fireEvent.press(folha("Nova despesa fixa").getByRole("button", { name: "Criar fixa" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["despesasFixas/ID_1"]).toMatchObject({ inicio: "2026-07" });
  });

  it("ao editar uma fixa sem Início, o Início continua vazio", async () => {
    await menuDaFixa("Renda", "Editar");
    expect(screen.getByRole("button", { name: /^Início \(opcional\), Sem início/ })).toBeTruthy();
  });

  it("Editar abre com os valores e grava só o que mudou (a web grava a fixa inteira)", async () => {
    await menuDaFixa("Renda", "Editar");
    expect(screen.getByRole("header", { name: "Editar despesa fixa" })).toBeTruthy();
    expect(screen.getByLabelText("Quanto por mês?").props.value).toBe("600,00");
    expect(screen.getByLabelText("Descrição").props.value).toBe("Renda");
    expect(screen.getByLabelText("Dia do vencimento").props.value).toBe("5");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Renda casa");
    await escolher(CONTA, "Conta");
    await fireEvent.press(
      folha("Editar despesa fixa").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(canonico(mockPacotes[0])).toBe(
      canonico({
        "despesasFixas/f1/descricao": "Renda casa",
        "despesasFixas/f1/contaCartao": "Conta",
      }),
    );
    expect(mostrarToast).toHaveBeenCalledWith("Despesa fixa atualizada");
  });

  it("«Apagar despesa fixa» fecha a folha e só depois pergunta e encerra", async () => {
    await menuDaFixa("Ginásio", "Editar");
    await fireEvent.press(
      folha("Editar despesa fixa").getByRole("button", { name: "Apagar despesa fixa" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockConfirmar).toHaveBeenCalledWith("Apagar Ginásio?");
    expect(screen.queryByLabelText("Folha Editar despesa fixa")).toBeNull();
    expect(mockPacotes[0]).toEqual({ "despesasFixas/f2": null });
  });
});
