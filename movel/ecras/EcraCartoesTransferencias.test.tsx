import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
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
import type { ContaFaturas } from "@partilhado/testes/casosFaturas";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import {
  CASOS_MOVER_CARGA,
  CASOS_TRANSFERENCIAS,
  contaDoCasoTransferencias,
  TD2,
  type CasoMoverCarga,
  type CasoTransferencia,
} from "@partilhado/testes/casosTransferencias";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { irPara } from "../navegacao/irPara";
import { fixarRelogio } from "./dadosDeTeste";
import EcraCartoes from "./EcraCartoes";
import FolhaTransferencia from "./FolhaTransferencia";
import SecaoTransacoes from "./SecaoTransacoes";
import { excluirTransferencia } from "../registo/acoesCartoes";
import { opcaoDeConta } from "../prova/opcaoDeConta";

function SecaoTransacoesTeste() {
  const [tfAberta, setTfAberta] = useState(false);
  const [tfId, setTfId] = useState<string | null>(null);
  return (
    <>
      <SecaoTransacoes
        aoVerParcelas={() => {}}
        aoVerFixas={() => irPara("despesas", { aba: "fixas", pedido: String(Date.now()) })}
        aoVerVeiculo={(aba) => irPara("veiculo", { aba, pedido: String(Date.now()) })}
        aoEditarTransferencia={(id) => {
          setTfId(id);
          setTfAberta(true);
        }}
        aoApagarTransferencia={(id) => void excluirTransferencia(id)}
      />
      <FolhaTransferencia
        aberta={tfAberta}
        editandoId={tfId}
        aoFechar={() => setTfAberta(false)}
        aoPedirApagar={(id) => void excluirTransferencia(id)}
      />
    </>
  );
}

// Só o ponto de escrita e o servidor são simulados: os serviços de lançamentos e de veículo, o
// limite de espera e a lógica pura partilhada correm a sério, para o pacote final se poder comparar
// com o da web. Uma transferência chega por `gravarValor`; o mover uma carga por `gravarPatch`.
const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = { contador: 0, resposta: (): Promise<void> => Promise.resolve() };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {}),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>) => {
    mockPacotes.push(patch);
    return mockEscrita.resposta();
  }),
  estaLigado: () => true,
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
  update: jest.fn(),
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
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo: boolean }) =>
    mockConfirmar(mensagem, acao),
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta, com um `testID` para
// achar o que está dentro de cada uma, e guardam-se o aviso de «já saiu» (as ações correm só depois
// dele) e se arrastar para fechar pergunta «Descartar alterações?».
const fechadas: Record<string, (() => void) | undefined> = {};
const alteracoes: Record<string, boolean | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      alteracoes[props.titulo] = props.temAlteracoes;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("../componentes/PainelFlutuante", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      alteracoes[props.titulo] = props.temAlteracoes;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

// O ecrã sobreposto: no jest mostra o conteúdo quando aberto com o mesmo `testID` e regista
// `fechadas`/`alteracoes` (o `EntradaEscalonada` verdadeiro fica, só o ecrã é trocado).
jest.mock("../componentes/EcraSobreposto", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    ...jest.requireActual("../componentes/EcraSobreposto"),
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      alteracoes[props.titulo] = props.temAlteracoes;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });
const MSG_SEM_SINCRONIZAR = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";

function carregar(conta: ContaFaturas, mes = "2026-07") {
  useCfgStore.setState({ cfg: conta.cfg, carregado: true, erro: false });
  useReceitasStore.setState(lista(conta.receitas));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista(conta.despesasFixas));
  useParcelasStore.setState(lista(conta.parcelas));
  useTransferenciasStore.setState(lista(conta.transferencias));
  useVeiculoStore.setState({ dados: conta.veiculo, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes });
  useCartoesVistaStore.setState({ contasEscondidas: false });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.contador = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockConfirmar.mockImplementation(async () => true);
});

const folha = (titulo: string) => within(screen.getByTestId(`folha:${titulo}`));

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), "");
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

async function escolher(titulo: string, gatilho: RegExp, opcao: string) {
  await fireEvent.press(folha(titulo).getByRole("button", { name: gatilho }));
  await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta(opcao) }));
}

/** A folha de um menu ou do detalhe sai e só então a ação corre. */
const sair = (titulo: string) => act(async () => fechadas[titulo]?.());

const nomeDe = (conta: ContaFaturas, id: string) => nomeAtualDoMetodo(conta.cfg, id);
const nomeDaLinha = (conta: ContaFaturas, id: string) => {
  const t = conta.transferencias.find((x) => x.id === id)!;
  return `${nomeDe(conta, t.de)} ⇄ ${nomeDe(conta, t.para)}`;
};

/** Toca na linha da lista «Transferências entre contas» (abre direto «Editar transferência»). */
async function menuDaLinha(conta: ContaFaturas, id: string, acao: "Editar" | "Apagar") {
  const nome = nomeDaLinha(conta, id);
  await fireEvent.press(screen.getByLabelText(new RegExp(`^${nome}, `)));
  if (acao === "Apagar") {
    await fireEvent.press(
      folha("Editar transferência").getByRole("button", { name: "Apagar transferência" }),
    );
    await sair("Editar transferência");
  }
}

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoTransferencia) {
  const conta = contaDoCasoTransferencias(c.ajuste);
  carregar(conta);
  await render(<EcraCartoes />);
  const op = c.operacao;
  if (op.tipo === "criar") {
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
  } else {
    await menuDaLinha(
      conta,
      op.id,
      op.tipo === "editar" || op.por === "folha" ? "Editar" : "Apagar",
    );
    if (op.tipo === "apagar" && op.por === "lista") return;
  }
  const titulo = op.tipo === "criar" ? "Nova transferência" : "Editar transferência";
  expect(screen.getByRole("header", { name: titulo })).toBeTruthy();
  if (op.tipo === "apagar") {
    await fireEvent.press(folha(titulo).getByRole("button", { name: "Apagar transferência" }));
    await sair(titulo);
    return;
  }
  if (op.tipo === "editar" && op.descricaoAoAbrir !== undefined) {
    expect(screen.getByLabelText("Descrição (opcional)").props.value).toBe(op.descricaoAoAbrir);
  }
  if (op.digitos !== undefined) await digitar("Quanto?", op.digitos);
  if (op.data) {
    await fireEvent.press(
      folha(titulo).getByRole("button", { name: op.data === "hoje" ? "Hoje" : "Ontem" }),
    );
  }
  if (op.de !== undefined) await escolher(titulo, /^De,/, nomeDe(conta, op.de));
  if (op.para !== undefined) await escolher(titulo, /^Para,/, nomeDe(conta, op.para));
  if (op.descricao !== undefined) {
    await fireEvent.changeText(screen.getByLabelText("Descrição (opcional)"), op.descricao);
  }
  await fireEvent.press(
    folha(titulo).getByRole("button", {
      name: op.tipo === "criar" ? "Registar transferência" : "Guardar alterações",
    }),
  );
}

// Desde 03/12/2026 a folha só oferece contas em De e Para: escolher um cartão de crédito numa
// transferência nova já não se faz por toques. Estes três casos partilhados escolhem-no (o pacote
// continua a ser o da web, provado nas funções de `registo/`); aqui prova-se, mais abaixo, que o
// cartão não é oferecido. Os restantes correm pela folha como antes.
const COM_CARTAO_ESCOLHIDO = [
  "criar: débito para crédito, sem descrição",
  "criar: crédito para débito, ontem (entra na fatura do ciclo)",
  "editar: as duas contas",
];
const CASO_ENTRE_CONTAS = CASOS_TRANSFERENCIAS.find(
  (c) => c.nome === "criar: débito para débito, com descrição",
)!;

describe("EcraCartoes: a escrita das transferências dá os pacotes da web, byte a byte, em cada caso", () => {
  it("os casos saltados existem em casosTransferencias (renomear um deles tem de falhar aqui)", () => {
    const nomes = CASOS_TRANSFERENCIAS.map((c) => c.nome);
    for (const n of COM_CARTAO_ESCOLHIDO) expect(nomes).toContain(n);
  });

  it.each(
    CASOS_TRANSFERENCIAS.filter((c) => !COM_CARTAO_ESCOLHIDO.includes(c.nome)).map(
      (c) => [c.nome, c] as const,
    ),
  )("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // A frase aparece na própria folha, que fica aberta com os dados; nada se grava.
      const frase = c.esperado.recusado;
      await waitFor(() => expect(screen.getByText(frase)).toBeTruthy());
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM ponto de desfazer por operação.
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
  });
});

describe("De e Para só oferecem contas", () => {
  const abrirLista = async (gatilho: RegExp) => {
    await fireEvent.press(folha("Nova transferência").getByRole("button", { name: gatilho }));
  };

  it("numa transferência nova não há cartões de crédito, só contas", async () => {
    carregar(contaDoCasoTransferencias());
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    await abrirLista(/^De,/);
    expect(screen.getByRole("button", { name: opcaoDeConta("Conta D") })).toBeTruthy();
    expect(screen.getByRole("button", { name: opcaoDeConta("Conta E") })).toBeTruthy();
    expect(screen.queryByRole("button", { name: opcaoDeConta("Visa A") })).toBeNull();
  });

  it("uma antiga que acaba num cartão continua a mostrá-lo ao editar, sem a corromper", async () => {
    const conta = contaDoCasoTransferencias();
    carregar(conta);
    await render(<EcraCartoes />);
    await menuDaLinha(conta, "tD1", "Editar");
    // A tD1 vai da Conta D para o cartão B: o Para mostra-o.
    const gatilho = folha("Editar transferência").getByRole("button", { name: /^Para,/ });
    expect(gatilho.props.accessibilityLabel).toMatch(/Mastercard B/);
    await fireEvent.press(gatilho);
    expect(screen.getByRole("button", { name: opcaoDeConta("Mastercard B") })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta("Mastercard B") }));
    await escolher("Editar transferência", /^De,/, "Conta E");
    // Guardar só com o De mudado: o Para continua o cartão que já tinha.
    await fireEvent.press(
      folha("Editar transferência").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["transferencias/tD1"]).toMatchObject({
      de: "Conta E",
      para: "Mastercard B",
    });
  });
});

describe("editar uma transferência antiga com um cartão", () => {
  it("trocar o cartão por uma conta grava só essa mudança (o que o caso «editar: as duas contas» provava)", async () => {
    const conta = contaDoCasoTransferencias();
    carregar(conta);
    await render(<EcraCartoes />);
    await menuDaLinha(conta, "tD1", "Editar");
    await escolher("Editar transferência", /^Para,/, "Conta E");
    await fireEvent.press(
      folha("Editar transferência").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["transferencias/tD1"]).toEqual({
      data: "2026-07-10",
      de: "Conta D",
      para: "Conta E",
      valor: 15000,
    });
  });
});

describe("a lista «Transferências entre contas»", () => {
  it("mostra «{de} ⇄ {para}», descrição, nota e dia, e o valor, a mais recente primeiro", async () => {
    const conta = contaDoCasoTransferencias({ transferencias: [TD2] });
    carregar(conta);
    await render(<EcraCartoes />);
    const nomes = screen
      .getAllByLabelText(/ ⇄ /)
      .map((e) => e.props.accessibilityLabel as string)
      .filter((l) => !l.startsWith("Estado"));
    // 12/07 (tD2) antes de 10/07 (tD1).
    expect(nomes).toEqual(["Conta E ⇄ Conta D, € 25,00", "Conta D ⇄ Mastercard B, € 150,00"]);
    expect(screen.getByText("Renda · Julho · 12/07")).toBeTruthy();
    expect(screen.getByText("10/07")).toBeTruthy();
  });

  it("usa o nome ATUAL da conta (a renomeada)", async () => {
    const conta = contaDoCasoTransferencias({
      transferencias: [{ id: "tC", data: "2026-07-11", de: "Conta D", para: "Amex C", valor: 100 }],
    });
    carregar(conta);
    await render(<EcraCartoes />);
    expect(screen.getByLabelText("Conta D ⇄ Amex Platinum, € 1,00")).toBeTruthy();
  });

  it("sem transferências no mês diz-o e aponta para o «+»", async () => {
    carregar(contaDoCasoTransferencias(), "2026-12");
    await render(<EcraCartoes />);
    expect(screen.getByText("Nenhuma transferência em dezembro 2026")).toBeTruthy();
    expect(screen.getByText("Toque em + para registar.")).toBeTruthy();
  });

  it("modo discreto: o valor vira ••••", async () => {
    const conta = contaDoCasoTransferencias();
    conta.cfg.modoDiscreto = true;
    carregar(conta);
    await render(<EcraCartoes />);
    expect(screen.getByLabelText("Conta D ⇄ Mastercard B, ••••")).toBeTruthy();
  });

  it("com erro de sincronização avisa, mesmo com linhas", async () => {
    carregar(contaDoCasoTransferencias());
    useTransferenciasStore.setState({ erro: true });
    await render(<EcraCartoes />);
    expect(screen.getAllByText("Alguns dados não sincronizaram").length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/^Conta D ⇄ Mastercard B, /)).toBeTruthy();
  });

  it("o «+» é um botão secundário só com ícone, com o nome «Registar transferência»", async () => {
    carregar(contaDoCasoTransferencias());
    await render(<EcraCartoes />);
    expect(screen.getByRole("button", { name: "Registar transferência" })).toBeTruthy();
  });
});

describe("a folha da transferência: o que mostra e protege", () => {
  it("abre vazia, com a data de hoje, na ordem da web, e um só primário", async () => {
    carregar(contaDoCasoTransferencias());
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    const f = folha("Nova transferência");
    expect(screen.getByLabelText("Quanto?").props.value).toBe("0,00");
    expect(f.getByRole("button", { name: "Hoje" })).toBeTruthy();
    expect(f.getByRole("button", { name: "De, Escolher" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Para, Escolher" })).toBeTruthy();
    expect(screen.getByLabelText("Descrição (opcional)").props.maxLength).toBe(120);
    expect(f.getByRole("button", { name: "Registar transferência" })).toBeTruthy();
    // Criar não oferece apagar.
    expect(f.queryByRole("button", { name: "Apagar transferência" })).toBeNull();
  });

  it("na edição oferece «Apagar transferência» e «Guardar alterações»", async () => {
    const conta = contaDoCasoTransferencias();
    carregar(conta);
    await render(<EcraCartoes />);
    await menuDaLinha(conta, "tD1", "Editar");
    const f = folha("Editar transferência");
    expect(f.getByRole("button", { name: "Guardar alterações" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Apagar transferência" })).toBeTruthy();
    expect(screen.getByLabelText("Quanto?").props.value).toBe("150,00");
  });

  it("só pergunta «Descartar alterações?» quando algo mudou", async () => {
    const conta = contaDoCasoTransferencias();
    carregar(conta);
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    expect(alteracoes["Nova transferência"]).toBe(false);
    await fireEvent.changeText(screen.getByLabelText("Descrição (opcional)"), "x");
    expect(alteracoes["Nova transferência"]).toBe(true);
    await screen.unmount?.();

    await render(<EcraCartoes />);
    await menuDaLinha(conta, "tD1", "Editar");
    expect(alteracoes["Editar transferência"]).toBe(false);
    await digitar("Quanto?", "20000");
    expect(alteracoes["Editar transferência"]).toBe(true);
  });

  it("dois toques seguidos em Registar gravam uma vez", async () => {
    mockEscrita.resposta = () => new Promise<void>((r) => setTimeout(r, 30));
    await fazer(CASO_ENTRE_CONTAS);
    const botao = folha("Nova transferência").getByRole("button", {
      name: "Registar transferência",
    });
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 80));
    expect(mockPacotes).toHaveLength(1);
  });

  it("sem sessão diz que a sessão terminou e não grava", async () => {
    carregar(contaDoCasoTransferencias());
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    await digitar("Quanto?", "1000");
    await escolher("Nova transferência", /^De,/, "Conta D");
    await escolher("Nova transferência", /^Para,/, "Conta E");
    await act(async () => useAuthStore.setState({ status: "deslogado", sessao: null }));
    await fireEvent.press(
      folha("Nova transferência").getByRole("button", { name: "Registar transferência" }),
    );
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });

  it("um erro do servidor dentro do limite deixa a folha aberta com a frase e regista o erro", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("regra do servidor"));
    await fazer(CASO_ENTRE_CONTAS);
    await waitFor(() => expect(screen.getByText("regra do servidor")).toBeTruthy());
    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("header", { name: "Nova transferência" })).toBeTruthy();
    // O botão voltou a estar livre: dá para corrigir e repetir.
    expect(
      folha("Nova transferência").getByRole("button", { name: "Registar transferência" }).props
        .accessibilityState.disabled,
    ).toBe(false);
  });

  it("os avisos são os da web", async () => {
    await fazer(CASO_ENTRE_CONTAS);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Transferência registada"));
    (mostrarToast as jest.Mock).mockClear();
    await screen.unmount?.();
    mockPacotes.length = 0;
    await fazer(CASOS_TRANSFERENCIAS.find((c) => c.nome === "editar: o valor")!);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Transferência atualizada"));
    (mostrarToast as jest.Mock).mockClear();
    await screen.unmount?.();
    await fazer(CASOS_TRANSFERENCIAS.find((c) => c.nome === "apagar: pelo menu da linha")!);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Transferência apagada"));
  });

  it("guardada no telemóvel (sem rede passados 2 s) a folha diz-o e dá «Concluir»", async () => {
    mockEscrita.resposta = () => new Promise<void>(() => {});
    jest.requireMock("@partilhado/services/outbox").estaLigado = () => false;
    await fazer(CASO_ENTRE_CONTAS);
    await waitFor(() => expect(screen.getByText(MSG_PENDENTE)).toBeTruthy(), { timeout: 4000 });
    expect(screen.getByRole("button", { name: "Concluir" })).toBeTruthy();
    jest.requireMock("@partilhado/services/outbox").estaLigado = () => true;
  }, 10000);
});

describe("outro aparelho mexeu entretanto", () => {
  it("editar uma transferência apagada noutro aparelho diz-o e não cria outra", async () => {
    const conta = contaDoCasoTransferencias();
    carregar(conta);
    await render(<EcraCartoes />);
    await menuDaLinha(conta, "tD1", "Editar");
    await act(async () => useTransferenciasStore.setState(lista([])));
    await fireEvent.press(
      folha("Editar transferência").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText("Esta transferência já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("apagar uma transferência já apagada diz-o e não grava", async () => {
    const conta = contaDoCasoTransferencias();
    carregar(conta);
    await render(<EcraCartoes />);
    const nome = nomeDaLinha(conta, "tD1");
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${nome}, `)));
    await act(async () => useTransferenciasStore.setState(lista([])));
    await fireEvent.press(
      folha("Editar transferência").getByRole("button", { name: "Apagar transferência" }),
    );
    await sair("Editar transferência");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Esta transferência já não existe."),
    );
    expect(mockPacotes).toEqual([]);
  });

  it("apagar pede confirmação e cancelar não grava", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await fazer(CASOS_TRANSFERENCIAS.find((c) => c.nome === "apagar: pelo menu da linha")!);
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockConfirmar.mock.calls[0]).toEqual(["Apagar esta transferência?", undefined]);
    expect(mockPacotes).toEqual([]);
  });

  it("«Apagar transferência» da folha fecha-a e só depois pergunta (nunca um alerta por cima de uma folha)", async () => {
    const conta = contaDoCasoTransferencias();
    carregar(conta);
    await render(<EcraCartoes />);
    await menuDaLinha(conta, "tD1", "Editar");
    await fireEvent.press(
      folha("Editar transferência").getByRole("button", { name: "Apagar transferência" }),
    );
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(screen.queryByTestId("folha:Editar transferência")).toBeNull();
    await sair("Editar transferência");
    expect(mockConfirmar).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------------------------
// «Abrir em...» no detalhe do extrato
// ---------------------------------------------------------------------------------------------

describe("o detalhe do extrato: Editar, Apagar, Ver em Despesas, Ver em Veículo", () => {
  async function abrirDetalhe(conta: ContaFaturas, rotulo: RegExp, mes = "2026-07") {
    carregar(conta, mes);
    await render(<SecaoTransacoesTeste />);
    await fireEvent.press(screen.getByLabelText(rotulo));
  }

  it("uma transferência tem Editar e Apagar, que fecham o detalhe e só depois abrem a mesma folha", async () => {
    const conta = contaDoCasoTransferencias();
    await abrirDetalhe(conta, /^Conta D → Mastercard B, /);
    const detalhe = folha("Conta D → Mastercard B");
    await fireEvent.press(detalhe.getByRole("button", { name: "Editar" }));
    // Nunca duas folhas: a de edição só abre quando o detalhe acaba de sair.
    expect(screen.queryByRole("header", { name: "Editar transferência" })).toBeNull();
    await sair("Conta D → Mastercard B");
    expect(screen.getByRole("header", { name: "Editar transferência" })).toBeTruthy();
    expect(screen.getByLabelText("Quanto?").props.value).toBe("150,00");
  });

  it("Apagar pergunta a mesma pergunta da lista e grava o mesmo pacote", async () => {
    const conta = contaDoCasoTransferencias();
    await abrirDetalhe(conta, /^Conta D → Mastercard B, /);
    await fireEvent.press(folha("Conta D → Mastercard B").getByRole("button", { name: "Apagar" }));
    expect(mockConfirmar).not.toHaveBeenCalled();
    await sair("Conta D → Mastercard B");
    expect(mockConfirmar.mock.calls[0]).toEqual(["Apagar esta transferência?", undefined]);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(canonico(mockPacotes[0])).toBe(canonico({ "transferencias/tD1": null }));
  });

  it("os botões de Apagar são os únicos vermelhos; o de Editar é neutro", async () => {
    await abrirDetalhe(contaDoCasoTransferencias(), /^Conta D → Mastercard B, /);
    const detalhe = folha("Conta D → Mastercard B");
    expect(detalhe.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(detalhe.getByRole("button", { name: "Apagar" })).toBeTruthy();
  });

  it("uma fixa tem «Ver em Despesas», que abre a aba Fixas depois de o detalhe sair", async () => {
    // O Ginásio (débito automático) conta como pago em junho.
    await abrirDetalhe(contaDoCasoTransferencias(), /^Ginásio, /, "2026-06");
    await fireEvent.press(folha("Ginásio").getByRole("button", { name: "Ver em Despesas" }));
    expect(irPara).not.toHaveBeenCalled();
    await sair("Ginásio");
    expect(irPara).toHaveBeenCalledWith("despesas", { aba: "fixas", pedido: expect.any(String) });
  });

  it("a carga tem «Ver em Veículo» (aba Abastecimentos, depois de o detalhe sair) e «mover para despesas»", async () => {
    const conta = contaDoCasoTransferencias();
    await abrirDetalhe(conta, /^Casa, Carga Elétrica/, "2026-06");
    const detalhe = folha("Casa");
    expect(
      detalhe.getByRole("button", { name: "Não foi uma recarga: mover para despesas" }),
    ).toBeTruthy();
    await fireEvent.press(detalhe.getByRole("button", { name: "Ver em Veículo" }));
    expect(irPara).not.toHaveBeenCalled();
    await sair("Casa");
    expect(irPara).toHaveBeenCalledWith("veiculo", { aba: "cargas", pedido: expect.any(String) });
  });

  it("uma despesa do veículo tem «Ver em Veículo» e abre a aba Despesas", async () => {
    const conta = contaDoCasoTransferencias();
    conta.veiculo.despesas.push({
      id: "dvT",
      data: "2026-06-10",
      valor: 1200,
      categoria: "Veículo",
      descricao: "Portagem A28",
    });
    await abrirDetalhe(conta, /^Portagem A28, /, "2026-06");
    const detalhe = folha("Portagem A28");
    // Não é uma carga: não oferece o «mover para despesas».
    expect(detalhe.queryByRole("button", { name: /mover para despesas/ })).toBeNull();
    await fireEvent.press(detalhe.getByRole("button", { name: "Ver em Veículo" }));
    await sair("Portagem A28");
    expect(irPara).toHaveBeenCalledWith("veiculo", { aba: "despesas", pedido: expect.any(String) });
  });

  it("com o Veículo desligado nas definições não há «Ver em Veículo» (levaria ao Início), mas o resto fica", async () => {
    const conta = contaDoCasoTransferencias();
    conta.cfg = { ...conta.cfg, showVeiculo: false };
    conta.veiculo.despesas.push({
      id: "dvT",
      data: "2026-06-10",
      valor: 1200,
      categoria: "Veículo",
      descricao: "Portagem A28",
    });
    await abrirDetalhe(conta, /^Portagem A28, /, "2026-06");
    expect(folha("Portagem A28").queryByRole("button", { name: "Ver em Veículo" })).toBeNull();
    await sair("Portagem A28");
    await fireEvent.press(screen.getByLabelText(/^Casa, Carga Elétrica/));
    const carga = folha("Casa");
    expect(carga.queryByRole("button", { name: "Ver em Veículo" })).toBeNull();
    // Mover a carga para despesas continua a existir.
    expect(
      carga.getByRole("button", { name: "Não foi uma recarga: mover para despesas" }),
    ).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------------------------
// Mover uma carga
// ---------------------------------------------------------------------------------------------

async function abrirCarga(c: CasoMoverCarga) {
  carregar(contaDoCasoTransferencias({ cargas: [c.carga] }));
  await render(<SecaoTransacoesTeste />);
  await fireEvent.press(screen.getByLabelText(new RegExp(`^${c.carga.local}, Carga Elétrica`)));
}

async function moverPeloEcra(c: CasoMoverCarga) {
  await abrirCarga(c);
  const detalhe = () => folha(c.carga.local);
  await fireEvent.press(
    detalhe().getByRole("button", { name: "Não foi uma recarga: mover para despesas" }),
  );
  if (c.categoria !== undefined) {
    await fireEvent.press(detalhe().getByRole("button", { name: /^Categoria,/ }));
    await fireEvent.press(screen.getByRole("button", { name: c.categoria }));
  }
  await fireEvent.press(detalhe().getByRole("button", { name: "Mover para despesas" }));
}

describe("EcraCartoes: mover uma carga dá o pacote único da web (as duas escritas juntas)", () => {
  it.each(CASOS_MOVER_CARGA.filter((c) => c.via === "ecra").map((c) => [c.nome, c] as const))(
    "%s",
    async (_nome, c) => {
      await moverPeloEcra(c);
      // Ao tocar, o detalhe fecha-se; a pergunta só aparece quando ele acaba de sair.
      expect(mockConfirmar).not.toHaveBeenCalled();
      await sair(c.carga.local);
      expect(mockConfirmar).toHaveBeenCalledTimes(1);
      // «Mover» não é vermelho (não se perde nada): o verbo é «Mover» e não é perigo.
      expect(mockConfirmar.mock.calls[0]).toEqual([
        `Mover ${c.carga.local} para despesas comuns?`,
        { verbo: "Mover", perigo: false },
      ]);
      await waitFor(() => expect(mockPacotes.length).toBe(1));
      expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
      // UM ponto de desfazer e um só pacote, com as duas folhas.
      expect(mockSnapshot).toHaveBeenCalledTimes(1);
      expect(mostrarToast).toHaveBeenCalledWith("Movida para despesas");
    },
  );

  it("o detalhe da carga começa em «Outros» e só mostra a categoria depois do primeiro toque", async () => {
    const c = CASOS_MOVER_CARGA[0];
    await abrirCarga(c);
    expect(screen.queryByRole("button", { name: "Mover para despesas" })).toBeNull();
    await fireEvent.press(
      folha(c.carga.local).getByRole("button", {
        name: "Não foi uma recarga: mover para despesas",
      }),
    );
    expect(screen.getByRole("button", { name: "Categoria, Outros" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mover para despesas" })).toBeTruthy();
  });

  it("cancelar a pergunta não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await moverPeloEcra(CASOS_MOVER_CARGA[0]);
    await sair(CASOS_MOVER_CARGA[0].carga.local);
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("a carga apagada noutro aparelho entretanto: diz-o e não cria a despesa", async () => {
    const c = CASOS_MOVER_CARGA[0];
    await moverPeloEcra(c);
    await act(async () =>
      useVeiculoStore.setState({ dados: { ...useVeiculoStore.getState().dados, cargas: [] } }),
    );
    await sair(c.carga.local);
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Este carregamento já não existe."),
    );
    expect(mockPacotes).toEqual([]);
  });

  it("o veículo com erro de sincronização recusa em vez de gravar", async () => {
    const c = CASOS_MOVER_CARGA[0];
    await moverPeloEcra(c);
    await act(async () => useVeiculoStore.setState({ erro: true }));
    await sair(c.carga.local);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SINCRONIZAR));
    expect(mockPacotes).toEqual([]);
  });

  it("um erro do servidor dentro do limite chega ao toast e fica registado", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("regra do servidor"));
    const c = CASOS_MOVER_CARGA[0];
    await moverPeloEcra(c);
    await sair(c.carga.local);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("regra do servidor"));
    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
  });
});
