import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCartoesVistaStore } from "@partilhado/stores/cartoesVistaStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_FATURAS,
  contaDoCaso,
  type AjusteDeConta,
  type CasoFatura,
} from "@partilhado/testes/casosFaturas";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import * as fatura from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { pagamentosDaFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { fixarRelogio } from "./dadosDeTeste";
import { LIMITE_RESPOSTA_MS, limiteDaResposta } from "../registo/registarFaturas";
import EcraCartoes from "./EcraCartoes";

// Só o ponto de escrita e o servidor são simulados: os serviços de faturas e de configuração, o
// limite de espera e a lógica pura partilhada correm a sério, para o pacote final se poder
// comparar com o da web. Pagar, apagar e reabrir chegam por `update` (escrita direta, nunca pela
// caixa); o valor manual e o saldo por `gravarValor`.
const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = {
  /** O que o servidor responde a uma escrita direta (`update`). */
  resposta: (): Promise<void> => Promise.resolve(),
  /** O que o `exigirRede` responde. */
  rede: (): Promise<void> => Promise.resolve(),
  chamadasRede: 0,
  ligado: true as boolean | undefined,
  contador: 0,
};
const mockCaixa = { gravarValor: jest.fn(), gravarPatch: jest.fn() };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(() => {
    mockEscrita.chamadasRede += 1;
    return mockEscrita.rede();
  }),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockCaixa.gravarValor(caminho, valor);
    mockPacotes.push({ [caminho]: valor });
    return Promise.resolve();
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>) => {
    mockCaixa.gravarPatch(patch);
    mockPacotes.push(patch);
    return Promise.resolve();
  }),
  estaLigado: () => mockEscrita.ligado,
}));
// A caixa de saída está ligada (como na nativa): sem isto o limite de espera nem corria.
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
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que o serviço os pede.
  push: () => ({ key: `ID_${++mockEscrita.contador}` }),
  ref: () => ({}),
  update: jest.fn((_r: unknown, patch: Record<string, unknown>) => {
    mockPacotes.push(patch);
    return mockEscrita.resposta();
  }),
}));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
const mockRegistarErro = jest.fn(async () => {});
jest.mock("@partilhado/services/erroService", () => ({
  registrarErro: (...a: unknown[]) => mockRegistarErro(...(a as [])),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo: boolean }) =>
    mockConfirmar(mensagem, acao),
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta e guarda-se o aviso de
// «já saiu» (as ações correm só depois dele) e o tamanho.
const fechadas: Record<string, (() => void) | undefined> = {};
const tamanhos: Record<string, string | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text, Pressable } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      tamanho?: string;
      children: unknown;
      aoFicarFechada?: () => void;
      aoVoltar?: () => void;
      rotuloVoltar?: string;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      tamanhos[props.titulo] = props.tamanho;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.aoVoltar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.rotuloVoltar}
              onPress={props.aoVoltar}
            />
          ) : null}
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

/** Os caminhos de tudo o que é `undefined` dentro de um valor (objetos e listas, em profundidade). */
function chavesIndefinidas(valor: unknown, caminho = "$"): string[] {
  if (valor === undefined) return [caminho];
  if (valor === null || typeof valor !== "object") return [];
  return Object.entries(valor).flatMap(([k, v]) => chavesIndefinidas(v, `${caminho}.${k}`));
}

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });
const MSG_SEM_SINCRONIZAR = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";
const MSG_FATURA_MUDOU = "A fatura mudou entretanto. Veja os valores e tente de novo.";
const MSG_SEM_RESPOSTA = "Sem resposta do servidor. Confira a fatura antes de pagar outra vez.";

function carregar(c: Pick<CasoFatura, "mes" | "ajuste">, mais?: AjusteDeConta) {
  const a = c.ajuste ?? {};
  const m = mais ?? {};
  const conta = contaDoCaso({
    faturasPagas: [...(a.faturasPagas ?? []), ...(m.faturasPagas ?? [])],
    parcelas: [...(a.parcelas ?? []), ...(m.parcelas ?? [])],
    marcas: [...(a.marcas ?? []), ...(m.marcas ?? [])],
    despesas: [...(a.despesas ?? []), ...(m.despesas ?? [])],
  });
  useCfgStore.setState({ cfg: conta.cfg, carregado: true, erro: false });
  useReceitasStore.setState(lista(conta.receitas));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista(conta.despesasFixas));
  useParcelasStore.setState(lista(conta.parcelas));
  useTransferenciasStore.setState(lista(conta.transferencias));
  useVeiculoStore.setState({ dados: conta.veiculo, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes: c.mes });
  useCartoesVistaStore.setState({ contasEscondidas: false });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.rede = () => Promise.resolve();
  mockEscrita.chamadasRede = 0;
  mockEscrita.ligado = true;
  mockEscrita.contador = 0;
  mockConfirmar.mockImplementation(async () => true);
});

const nomeDe = (c: Pick<CasoFatura, "conta" | "ajuste">) =>
  nomeAtualDoMetodo(contaDoCaso(c.ajuste).cfg, c.conta);

async function abrirConta(c: CasoFatura) {
  carregar(c);
  await render(<EcraCartoes />);
  await fireEvent.press(screen.getByLabelText(new RegExp(`^${nomeDe(c)}, `)));
}

/** A folha da conta sai e só então a ação corre (abrir a folha seguinte, ou o alerta). */
async function sairDaConta(c: Pick<CasoFatura, "conta" | "ajuste">) {
  await act(async () => fechadas[nomeDe(c)]?.());
}

/** Toca num botão da folha da conta que abre um formulário: ele aparece na mesma folha, sem a fechar. */
async function abrirPasso(nome: string | RegExp) {
  await fireEvent.press(screen.getByRole("button", { name: nome }));
}

/** Toca num botão da folha da conta que abre um alerta e espera que a folha saia. */
async function tocar(c: Pick<CasoFatura, "conta" | "ajuste">, nome: string | RegExp) {
  await fireEvent.press(screen.getByRole("button", { name: nome }));
  await sairDaConta(c);
}

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), "");
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

async function escolher(gatilho: RegExp, opcao: string) {
  await fireEvent.press(screen.getByRole("button", { name: gatilho }));
  await fireEvent.press(screen.getByRole("button", { name: opcao }));
}

const tituloPagar = (c: CasoFatura) => `Pagar fatura · ${nomeDe(c)} · ${rotuloMes(c.mes)}`;

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoFatura) {
  await abrirConta(c);
  const op = c.operacao;
  switch (op.tipo) {
    case "pagar": {
      await abrirPasso("Pagar");
      expect(screen.getByRole("header", { name: tituloPagar(c) })).toBeTruthy();
      if (op.digitos !== undefined) await digitar("Valor (€), pode ser parcial", op.digitos);
      if (op.data === "ontem") await fireEvent.press(screen.getByRole("button", { name: "Ontem" }));
      if (op.de !== undefined)
        await escolher(/^Sai de/, nomeAtualDoMetodo(contaDoCaso().cfg, op.de));
      if (c.entretanto) carregar(c, c.entretanto);
      await fireEvent.press(screen.getByRole("button", { name: "Registar pagamento" }));
      return;
    }
    case "apagarPagamento": {
      const ids = pagamentosDaFatura(
        contaDoCaso(c.ajuste).cfg.faturasPagas?.[c.conta]?.[c.mes],
      ).map((p) => p.id);
      const botoes = screen.getAllByLabelText("Apagar pagamento");
      await fireEvent.press(botoes[ids.indexOf(op.id)]);
      await sairDaConta(c);
      return;
    }
    case "reabrir":
      await tocar(c, "Reabrir");
      return;
    case "valorManual":
      await abrirPasso("Ajustar valor");
      expect(
        screen.getByRole("header", { name: `Fatura · ${nomeDe(c)} · ${rotuloMes(c.mes)}` }),
      ).toBeTruthy();
      await digitar("Valor manual", op.digitos);
      await fireEvent.press(screen.getByRole("button", { name: "Guardar" }));
      return;
    case "saldo":
      await abrirPasso("Ajustar saldo");
      expect(screen.getByRole("header", { name: `Saldo · ${nomeDe(c)}` })).toBeTruthy();
      await digitar("Saldo que a conta tem hoje (€)", op.digitos);
      await fireEvent.press(screen.getByRole("button", { name: "Guardar" }));
      return;
  }
}

describe("EcraCartoes: a escrita das faturas dá os pacotes da web, byte a byte, em cada caso", () => {
  it.each(CASOS_FATURAS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      const frase = c.esperado.recusado;
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(frase));
      // Nada se grava: nem pelo servidor, nem pela caixa, nem fica ponto de desfazer.
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // O `canonico` descarta `undefined`: aqui prova-se que o pacote enviado ao servidor não o tem
    // (o Firebase recusaria o pacote inteiro).
    expect(chavesIndefinidas(mockPacotes)).toEqual([]);
    // UM ponto de desfazer por operação.
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
  });
});

const caso = (nome: string) => CASOS_FATURAS.find((c) => c.nome.startsWith(nome))!;

describe("apagar a conta ou o cartão pela folha da conta", () => {
  /** Como `abrirConta`, com a conta já migrada (só então se acha o método a apagar). */
  async function abrirContaMigrada(c: CasoFatura) {
    carregar(c);
    const { cfg } = useCfgStore.getState();
    useCfgStore.setState({
      cfg: {
        ...cfg,
        instituicoes: cfg.contasCartoes.map((id) => ({
          id,
          nome: id,
          metodos: [{ id, tipo: cfg.tipoCartao[id] === "credit" ? "credito" : "debito" }],
        })),
      },
    });
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${nomeDe(c)}, `)));
  }

  it.each([
    ["cartão de crédito", "pagar o total, com uma parcela", "Apagar cartão"],
    ["conta", "saldo: ajustar para 5000,00", "Apagar conta"],
  ])(
    "%s: o mesmo Apagar das Definições, depois de a folha sair",
    async (_tipo, nomeCaso, botao) => {
      const c = caso(nomeCaso);
      await abrirContaMigrada(c);
      await fireEvent.press(screen.getByRole("button", { name: botao }));
      // Só pergunta quando a folha da conta acabou de sair.
      expect(mockConfirmar).not.toHaveBeenCalled();
      await sairDaConta(c);
      await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
      expect(mockConfirmar.mock.calls[0][0]).toContain(`Apagar ${nomeDe(c)}?`);
      expect(mockConfirmar.mock.calls[0][0]).toContain("Os lançamentos que já a usam não mudam.");
      // Sem segundo argumento: o `confirmarAcao` usa «Apagar» a vermelho.
      expect(mockConfirmar.mock.calls[0][1]).toBeUndefined();
      await waitFor(() => expect(mockPacotes).toHaveLength(1));
      expect(chavesIndefinidas(mockPacotes)).toEqual([]);
    },
  );

  it("cancelar a pergunta não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    const c = caso("pagar o total, com uma parcela");
    await abrirContaMigrada(c);
    await fireEvent.press(screen.getByRole("button", { name: "Apagar cartão" }));
    await sairDaConta(c);
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockPacotes).toEqual([]);
  });
});

describe("pagar, apagar e reabrir: só com rede, uma escrita direta, nunca pela caixa", () => {
  it.each([
    ["pagar o total", "pagar o total, com uma parcela"],
    ["remover um pagamento", "remover um de três pagamentos"],
    ["reabrir", "reabrir uma fatura com um pagamento"],
  ])("%s não passa pela caixa de saída", async (_o, nome) => {
    await fazer(caso(nome));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockCaixa.gravarPatch).not.toHaveBeenCalled();
    expect(mockCaixa.gravarValor).not.toHaveBeenCalled();
    // A rede foi pedida (pelo ecrã e pelo serviço) antes de escrever.
    expect(mockEscrita.chamadasRede).toBeGreaterThanOrEqual(1);
  });

  it("o valor manual e o saldo vão pela caixa (gravarValor) e não pedem rede", async () => {
    await fazer(caso("valor manual: definir"));
    await waitFor(() => expect(mockCaixa.gravarValor).toHaveBeenCalledTimes(1));
    expect(mockEscrita.chamadasRede).toBe(0);
    mockCaixa.gravarValor.mockClear();
    await fazer(caso("saldo: ajustar"));
    await waitFor(() => expect(mockCaixa.gravarValor).toHaveBeenCalledTimes(1));
    expect(mockEscrita.chamadasRede).toBe(0);
  });

  it.each([
    ["sem ligação", MSG_SEM_REDE],
    ["com envios por enviar", "Ainda há registos por enviar. Tente de novo daqui a pouco."],
  ])("%s: a frase passa tal e qual, não grava e não deixa ponto de desfazer", async (_o, frase) => {
    mockEscrita.rede = () => Promise.reject(new Error(frase));
    for (const nome of [
      "pagar o total, com uma parcela",
      "remover um de três pagamentos",
      "reabrir uma fatura com um pagamento",
    ]) {
      mockPacotes.length = 0;
      (mostrarToast as jest.Mock).mockClear();
      const c = caso(nome);
      await fazer(c);
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(frase));
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      expect(mockCaixa.gravarPatch).not.toHaveBeenCalled();
      await screen.unmount?.();
    }
  });

  it("falta carregar um domínio ou há erro de sincronização: recusa sem gravar", async () => {
    const c = caso("pagar o total, com uma parcela");
    await fazer({ ...c, entretanto: undefined });
    await waitFor(() => expect(mockPacotes).toHaveLength(1));

    mockPacotes.length = 0;
    (mostrarToast as jest.Mock).mockClear();
    mockSnapshot.mockClear();
    for (const estado of [
      () => useParcelasStore.setState({ carregado: false }),
      () => useTransferenciasStore.setState({ erro: true }),
      () => useCfgStore.setState({ erro: true }),
      () => useVeiculoStore.setState({ carregado: false }),
    ]) {
      await screen.unmount?.();
      await abrirConta(c);
      await abrirPasso("Pagar");
      await act(async () => estado());
      await fireEvent.press(screen.getByRole("button", { name: "Registar pagamento" }));
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SINCRONIZAR));
      (mostrarToast as jest.Mock).mockClear();
    }
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("apagar e reabrir pedem confirmação; cancelar não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    for (const nome of ["remover um de três pagamentos", "reabrir uma fatura com um pagamento"]) {
      await fazer(caso(nome));
      await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
      await screen.unmount?.();
      mockConfirmar.mockClear();
    }
    expect(mockPacotes).toEqual([]);
    expect(mockEscrita.chamadasRede).toBe(0);
  });

  it("as perguntas dizem o que acontece: apagar um pagamento e reabrir (com o número de pagamentos)", async () => {
    await fazer(caso("remover um de três pagamentos"));
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockConfirmar.mock.calls[0]).toEqual(["Apagar este pagamento?", undefined]);
    await screen.unmount?.();
    mockConfirmar.mockClear();
    await fazer(caso("reabrir uma fatura com dois pagamentos"));
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockConfirmar.mock.calls[0]).toEqual([
      "Reabrir a fatura de julho 2026? Apaga 2 pagamento(s).",
      { verbo: "Reabrir", perigo: true },
    ]);
  });

  it("a lista de pagamentos muda DURANTE a espera da rede: recusa, porque a conta só se lê depois", async () => {
    // Se a conta fosse lida antes da rede, a lista antiga passava a conferência e gravava-se por
    // cima do pagamento feito noutro aparelho.
    let libertarRede: () => void = () => {};
    mockEscrita.rede = () => new Promise<void>((r) => (libertarRede = r));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    await waitFor(() => expect(mockEscrita.chamadasRede).toBe(1));
    carregar(c, {
      faturasPagas: [
        {
          cartao: c.conta,
          mes: c.mes,
          entrada: {
            pagamentos: [{ id: "outro", data: "2026-07-15", valor: 5000, de: "Conta D" }],
          },
        },
      ],
    });
    await act(async () => libertarRede());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_FATURA_MUDOU));
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("o valor devido muda DURANTE a espera da rede: recusa sem gravar", async () => {
    let libertarRede: () => void = () => {};
    mockEscrita.rede = () => new Promise<void>((r) => (libertarRede = r));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    await waitFor(() => expect(mockEscrita.chamadasRede).toBe(1));
    carregar(c, {
      despesas: [
        {
          id: "dNovo",
          descricao: "Compra",
          valor: 3000,
          data: "2026-06-02",
          categoria: "Compras",
          contaCartao: c.conta,
        },
      ],
    });
    await act(async () => libertarRede());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_FATURA_MUDOU));
    expect(mockPacotes).toEqual([]);
  });

  it("se o cálculo lançar com dados estranhos, o erro vai para o registo e os botões não ficam presos", async () => {
    let libertarRede: () => void = () => {};
    mockEscrita.rede = () => new Promise<void>((r) => (libertarRede = r));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    await waitFor(() => expect(mockEscrita.chamadasRede).toBe(1));
    const espia = jest.spyOn(fatura, "calcularFatura").mockImplementation(() => {
      throw new Error("dados estranhos");
    });
    try {
      await act(async () => libertarRede());
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("dados estranhos"));
    } finally {
      espia.mockRestore();
    }
    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
    expect(mockPacotes).toEqual([]);
    // O botão voltou a estar livre: dá para tentar de novo.
    expect(
      screen.getByRole("button", { name: "Registar pagamento" }).props.accessibilityState.disabled,
    ).toBe(false);
    mockEscrita.rede = () => Promise.resolve();
    await fireEvent.press(screen.getByRole("button", { name: "Registar pagamento" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
  });

  it("o servidor recusa dentro do limite: a frase chega à pessoa, a folha fica aberta e o erro é registado", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("regra do servidor"));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("regra do servidor"));
    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
    // A folha continua aberta (pode corrigir e repetir) e o botão voltou a estar livre.
    expect(screen.getByRole("header", { name: tituloPagar(c) })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Registar pagamento" }).props.accessibilityState.disabled,
    ).toBe(false);
  });

  it("um erro do Firebase não mostra o texto técnico: a frase da web", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(
        Object.assign(new Error("PERMISSION_DENIED: x"), { code: "PERMISSION_DENIED" }),
      );
    await fazer(caso("pagar o total, com uma parcela"));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível registar o pagamento."),
    );
  });

  it("os avisos de sucesso são os da web", async () => {
    await fazer(caso("pagar o total, com uma parcela"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Fatura paga"));
    (mostrarToast as jest.Mock).mockClear();
    await screen.unmount?.();
    await fazer(caso("pagamento parcial"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Pagamento parcial registado"));
    (mostrarToast as jest.Mock).mockClear();
    await screen.unmount?.();
    await fazer(caso("remover um de três pagamentos"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("↩ Pagamento apagado"));
    await screen.unmount?.();
    await fazer(caso("reabrir uma fatura com um pagamento"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("↩ Fatura reaberta"));
  });
});

describe("sem resposta do servidor em 15 s: os botões ficam desligados até haver resposta", () => {
  // O limite de 15 s passa a 40 ms só neste grupo.
  beforeEach(() => {
    limiteDaResposta.ms = 40;
  });
  afterEach(() => {
    limiteDaResposta.ms = LIMITE_RESPOSTA_MS;
  });

  it("avisa, mantém o botão desligado, e ao chegar a resposta a folha fecha", async () => {
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA), {
      timeout: 2000,
    });
    // A folha continua aberta e NADA do ecrã grava outra vez enquanto a escrita está pendente.
    const botao = () => screen.getByRole("button", { name: "Registar pagamento" });
    expect(botao().props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(botao());
    expect(mockPacotes).toHaveLength(1);
    // Os botões das outras operações também estão desligados (a folha da conta, por baixo).
    await act(async () => responder());
    await waitFor(() => expect(screen.queryByRole("header", { name: tituloPagar(c) })).toBeNull());
  });

  it("se a resposta chega tarde e foi aceite, o sucesso diz-se na mesma", async () => {
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA), {
      timeout: 2000,
    });
    expect(mostrarToast).not.toHaveBeenCalledWith("Fatura paga");
    await act(async () => responder());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Fatura paga"));
  });

  it("se a escrita pendente falhar depois, diz-se e a folha fica para repetir", async () => {
    let falhar: (e: Error) => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((_r, rej) => (falhar = rej));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA), {
      timeout: 2000,
    });
    await act(async () => falhar(new Error("a ligação caiu")));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("a ligação caiu"));
    expect(screen.getByRole("header", { name: tituloPagar(c) })).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Registar pagamento" }).props.accessibilityState
          .disabled,
      ).toBe(false),
    );
  });
});

describe("um só pedido por toque", () => {
  it("dois toques seguidos em Registar pagamento gravam uma vez", async () => {
    // O servidor só responde quando o teste manda (e não ao fim de N ms): com a máquina ocupada, um
    // prazo de relógio deixava o servidor responder ANTES do segundo toque e o teste media a sorte.
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    const c = caso("pagar o total, com uma parcela");
    await fazer(c);
    const botao = screen.getByRole("button", { name: "Registar pagamento" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await act(async () => responder());
    await new Promise((r) => setTimeout(r, 80));
    expect(mockPacotes).toHaveLength(1);
  });

  it("enquanto grava, os botões da folha da conta e o apagar ficam desligados", async () => {
    mockEscrita.resposta = () => new Promise<void>(() => {});
    const c = caso("remover um de três pagamentos");
    await fazer(c);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    // A folha da conta fechou (a ação corre depois de ela sair); ao reabri-la tudo está desligado.
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${nomeDe(c)}, `)));
    for (const nome of ["Ajustar valor", "Reabrir"]) {
      expect(screen.getByRole("button", { name: nome }).props.accessibilityState.disabled).toBe(
        true,
      );
    }
    for (const b of screen.getAllByLabelText("Apagar pagamento")) {
      expect(b.props.accessibilityState.disabled).toBe(true);
    }
  });
});

describe("as folhas de escrita: o que mostram e protegem", () => {
  it("Pagar aparece dentro da folha da conta (sem a fechar), com a seta de voltar e o que a web sugere", async () => {
    const c = caso("pagar o total, com uma parcela");
    await abrirConta(c);
    await fireEvent.press(screen.getByRole("button", { name: "Pagar" }));
    // A folha da conta não fecha: o formulário toma o lugar do resumo, com o título dele.
    expect(screen.getByRole("header", { name: tituloPagar(c) })).toBeTruthy();
    expect(screen.queryByRole("header", { name: nomeDe(c) })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reabrir" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Voltar à conta" }));
    expect(screen.getByRole("header", { name: nomeDe(c) })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pagar" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Pagar" }));
    // O que falta pagar vem preenchido e o resumo é o da web.
    expect(screen.getByLabelText("Valor (€), pode ser parcial").props.value).toBe("525,00");
    expect(screen.getByText("A pagar € 525,00 · Pago € 0,00 · Restante € 525,00")).toBeTruthy();
    // Um só botão primário por folha.
    expect(screen.getByRole("button", { name: "Registar pagamento" })).toBeTruthy();
    expect(tamanhos[tituloPagar(c)]).toBe("grande");
  });

  it("sem conta de débito não se paga: avisa e o botão fica desligado", async () => {
    const c = caso("pagar o total, com uma parcela");
    carregar(c);
    const cfg = useCfgStore.getState().cfg;
    useCfgStore.setState({
      cfg: {
        ...cfg,
        contasCartoes: cfg.contasCartoes.filter((x) => cfg.tipoCartao[x] === "credit"),
      },
    });
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByLabelText(/^Visa A, /));
    await abrirPasso("Pagar");
    expect(screen.getByText("Adicione primeiro uma conta.")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Registar pagamento" }).props.accessibilityState.disabled,
    ).toBe(true);
  });

  it("o valor manual arranca no valor guardado e o saldo no calculado", async () => {
    const m = caso("valor manual: repor");
    await abrirConta(m);
    await abrirPasso("Ajustar valor");
    expect(screen.getByLabelText("Valor manual").props.value).toBe("110,00");
    expect(screen.getByText("Cálculo automático: € 100,00")).toBeTruthy();
    await screen.unmount?.();

    const s = caso("saldo: ajustar");
    await abrirConta(s);
    await abrirPasso("Ajustar saldo");
    expect(screen.getByLabelText("Saldo que a conta tem hoje (€)").props.value).toBe("4.629,99");
    expect(screen.getByText("Calculado agora: € 4.629,99")).toBeTruthy();
  });

  it("modo discreto: os valores do resumo e do cálculo viram ••••", async () => {
    const c = caso("pagar o total, com uma parcela");
    carregar(c);
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, modoDiscreto: true } });
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByLabelText(/^Visa A, /));
    await abrirPasso("Pagar");
    expect(screen.getByText(/^A pagar ••••/)).toBeTruthy();
  });

  it("sem sessão diz que a sessão terminou e não grava", async () => {
    const c = caso("pagar o total, com uma parcela");
    await abrirConta(c);
    await abrirPasso("Pagar");
    await act(async () => useAuthStore.setState({ status: "deslogado", sessao: null }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar pagamento" }));
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });

  it("o apagar de um pagamento tem o rótulo «Apagar pagamento», um por pagamento", async () => {
    const c = caso("remover um de três pagamentos");
    await abrirConta(c);
    expect(screen.getAllByLabelText("Apagar pagamento")).toHaveLength(3);
  });
});
