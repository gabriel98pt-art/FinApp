// Contas e cartões nas Definições da app nativa (P9f): a linha com «N ativas», a folha com o menu de
// cada conta (Registar método, Renomear, Apagar), os dois dias da fatura, o campo de registo, a
// pergunta de apagar e a rede exigida. A lógica de gravar tem os seus testes em
// `registo/registarContas.test.ts` e `registo/contasSemRede.test.ts`; aqui prova-se o que a pessoa
// vê e toca. Só o ponto de escrita e o servidor são simulados.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { contaMigrada, contaPorMigrar } from "../registo/contaContasDeTeste";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import { excluirContaOuCartao } from "../registo/acoesContas";
import { esquecerFolhas, instantaneos } from "./folhaDeTeste";
import EcraDefinicoes from "./EcraDefinicoes";

const mockPacotes: Record<string, unknown>[] = [];
const mockRede = { erro: null as Error | null, espera: null as Promise<void> | null };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {
    if (mockRede.espera) await mockRede.espera;
    if (mockRede.erro) throw mockRede.erro;
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub = "") => {
    mockPacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
    );
    return Promise.resolve();
  }),
  estaLigado: () => true,
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("firebase/database", () => ({ onValue: jest.fn(), ref: () => ({}), update: jest.fn() }));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: 0, quarentena: [] }),
}));
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
jest.mock("../componentes/SinoNotificacoes", () => ({
  ...jest.requireActual("../componentes/SinoNotificacoes"),
  __esModule: true,
  default: () => null,
}));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo: boolean }) =>
    mockConfirmar(mensagem, acao),
}));
// A folha nativa é do sistema: aqui mostra o conteúdo quando aberta e regista que folhas estão
// abertas ao mesmo tempo.
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/PainelFlutuante", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

// O ecrã sobreposto dos Serviços de prestações: no jest mostra o conteúdo quando aberto.
jest.mock("../componentes/EcraSobreposto", () => ({
  ...jest.requireActual("../componentes/EcraSobreposto"),
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const PERGUNTA = (nome: string) =>
  `Apagar ${nome}?\nOs lançamentos que já a usam não mudam. Os pagamentos de fatura, o saldo inicial e a fatura manual desta conta são apagados.`;

function carregar(cfg = contaMigrada()) {
  useCfgStore.setState({ cfg, carregado: true, erro: false });
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockRede.erro = null;
  mockRede.espera = null;
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
  await definirEscalaDeLetra(ESCALA_NORMAL);
  carregar();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));
const contas = () => folha("Contas e cartões");

async function abrir() {
  await render(<EcraDefinicoes />);
  await fireEvent.press(screen.getByRole("button", { name: /^Contas e cartões, / }));
}

/** Toca numa conta e escolhe uma ação do menu; a ação corre quando o menu acaba de sair. */
async function menuDe(nome: string, acao: "Registar método" | "Renomear" | "Apagar") {
  await fireEvent.press(contas().getByRole("button", { name: `Ações de ${nome}` }));
  await fireEvent.press(folha(nome).getByRole("button", { name: acao }));
}

const campoFecho = (nome: string) =>
  screen.getByLabelText(`Dia de fechamento da fatura de ${nome}, vazio é o último dia do mês`);
const campoVencimento = (nome: string) =>
  screen.getByLabelText(`Dia de vencimento da fatura de ${nome}`);

async function sairDoCampo(campo: ReturnType<typeof campoFecho>, texto: string) {
  await fireEvent.changeText(campo, texto);
  await fireEvent(campo, "endEditing", { nativeEvent: { text: texto } });
}

describe("a linha das Definições", () => {
  it("fica a seguir às categorias e às fontes e diz quantas estão ativas, no singular quando é uma", async () => {
    await render(<EcraDefinicoes />);
    const nomes = screen
      .getAllByRole("button")
      .map((b) => b.props.accessibilityLabel as string | undefined)
      .filter((n) => n && /^(Categorias de despesa|Contas e cartões|Fontes de receita), /.test(n));
    expect(nomes).toEqual([
      expect.stringMatching(/^Categorias de despesa, /),
      expect.stringMatching(/^Fontes de receita, /),
      "Contas e cartões, 3 ativas",
    ]);
    await act(async () => {
      const c = contaMigrada();
      useCfgStore.setState({ cfg: { ...c, contasCartoes: ["Nubank"] } });
    });
    expect(screen.getByRole("button", { name: "Contas e cartões, 1 ativa" })).toBeTruthy();
  });
});

describe("a linha Serviços de prestações", () => {
  it("fica a seguir às contas e abre o seu ecrã com o campo do nome, sem abrir a folha das contas", async () => {
    useCfgStore.setState({
      cfg: { ...contaMigrada(), intermediadoresParcelamento: ["Klarna", "Scalapay"] },
    });
    await render(<EcraDefinicoes />);
    expect(screen.queryByLabelText("Folha Serviços de prestações")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Serviços de prestações, 2 ativas" }));
    const ecra = folha("Serviços de prestações");
    expect(ecra.getByLabelText("Nome do serviço de prestações")).toBeTruthy();
    expect(ecra.getByText("Klarna")).toBeTruthy();
    expect(ecra.getByLabelText("Apagar Scalapay")).toBeTruthy();
    expect(screen.queryByLabelText("Folha Contas e cartões")).toBeNull();
    // O título é o do ecrã: o conteúdo não o repete.
    expect(screen.getAllByRole("header", { name: "Serviços de prestações" })).toHaveLength(1);
  });

  it("fecha com a seta do ecrã", async () => {
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: /^Serviços de prestações, / }));
    await fireEvent.press(screen.getByRole("button", { name: "Fechar Serviços de prestações" }));
    expect(screen.queryByLabelText("Folha Serviços de prestações")).toBeNull();
  });
});

describe("a folha", () => {
  it("tem a nota, uma linha por conta com o tipo, e o campo do nome com o tipo e «Registar»", async () => {
    await abrir();
    expect(
      screen.getByText(
        "Cada conta ou cartão fica disponível em Transações, Registo Rápido e nos filtros por conta.",
      ),
    ).toBeTruthy();
    for (const nome of ["Nubank", "Itaú · Débito", "Itaú · Crédito"]) {
      expect(contas().getByRole("button", { name: `Ações de ${nome}` })).toBeTruthy();
    }
    expect(screen.getByPlaceholderText("Nome (ex. AB Gold)")).toBeTruthy();
    expect(screen.getByLabelText("Nome da conta ou cartão")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Crédito" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Conta" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar" })).toBeTruthy();
  });

  it("separa em Contas e Cartões de crédito, e um grupo vazio não aparece", async () => {
    await abrir();
    // contaMigrada: Nubank e Itaú · Crédito são cartões; Itaú · Débito é conta.
    const titulos = contas()
      .getAllByRole("header")
      .map((h) => h.props.children as string);
    expect(titulos).toEqual(expect.arrayContaining(["Contas", "Cartões de crédito"]));
    expect(titulos.indexOf("Contas")).toBeLessThan(titulos.indexOf("Cartões de crédito"));
    await act(async () => {
      useCfgStore.setState({ cfg: { ...contaMigrada(), contasCartoes: ["Nubank"] } });
    });
    expect(screen.queryByRole("header", { name: "Contas" })).toBeNull();
    expect(screen.getByRole("header", { name: "Cartões de crédito" })).toBeTruthy();
  });

  it("só os cartões de crédito têm os dois dias da fatura, com os rótulos da web", async () => {
    await abrir();
    expect(campoFecho("Nubank").props.placeholder).toBe("fim do mês");
    expect(campoVencimento("Nubank").props.placeholder).toBe("1 a 31");
    expect(campoFecho("Itaú · Crédito")).toBeTruthy();
    expect(screen.queryByLabelText(/Dia de fechamento da fatura de Itaú · Débito/)).toBeNull();
    // O teclado é o numérico.
    expect(campoFecho("Nubank").props.keyboardType).toBe("number-pad");
  });

  it("mostra o dia guardado nos campos", async () => {
    const c = contaMigrada();
    carregar({
      ...c,
      diaFechamentoFatura: { Nubank: 5 },
      diaVencimentoFatura: { Nubank: 12 },
      instituicoes: c.instituicoes.map((i) =>
        i.id === "Nubank"
          ? {
              ...i,
              metodos: [
                {
                  id: "Nubank",
                  tipo: "credito" as const,
                  diaFechamentoFatura: 5,
                  diaVencimentoFatura: 12,
                },
              ],
            }
          : i,
      ),
    });
    await abrir();
    expect(campoFecho("Nubank").props.value).toBe("5");
    expect(campoVencimento("Nubank").props.value).toBe("12");
  });

  it("o menu tem Registar método, Renomear e Apagar", async () => {
    await abrir();
    await fireEvent.press(contas().getByRole("button", { name: "Ações de Nubank" }));
    for (const acao of ["Registar método", "Renomear", "Apagar"]) {
      expect(folha("Nubank").getByRole("button", { name: acao })).toBeTruthy();
    }
  });

  it("com letra muito grande os campos dos dias continuam à vista", async () => {
    await abrir();
    await definirEscalaDeLetra(ESCALA_GRANDE);
    expect(campoFecho("Nubank")).toBeTruthy();
    expect(campoVencimento("Nubank")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar" })).toBeTruthy();
  });
});

describe("registar", () => {
  it("grava, esvazia o campo e avisa", async () => {
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome da conta ou cartão"), "Revolut");
    await fireEvent.press(screen.getByRole("radio", { name: "Conta" }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["cfg/contasCartoes"]).toEqual([
      "Nubank",
      "Itaú",
      "Itaú · Crédito",
      "Revolut",
    ]);
    expect(mockPacotes[0]["cfg/tipoCartao/Revolut"]).toBe("debit");
    await waitFor(() =>
      expect(screen.getByLabelText("Nome da conta ou cartão").props.value).toBe(""),
    );
    expect(mostrarToast).toHaveBeenCalledWith("Conta registada");
  });

  it("numa conta por migrar grava a árvore inteira", async () => {
    carregar(contaPorMigrar());
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome da conta ou cartão"), "Revolut");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(Object.keys(mockPacotes[0]["cfg/instituicoes"] as object)).toEqual([
      "Nubank",
      "Carteira",
      "Revolut",
    ]);
    expect(mostrarToast).toHaveBeenCalledWith("Cartão de crédito registado");
  });

  it("uma recusa (repetido, barra, vazio) diz porquê e deixa o texto", async () => {
    await abrir();
    const campo = () => screen.getByLabelText("Nome da conta ou cartão");
    for (const [texto, frase] of [
      ["Nubank", "Já existe um item com esse nome."],
      ["Banco/X", "O nome não pode ter . # $ [ ] nem barra."],
      ["   ", "Escreva um nome primeiro."],
    ]) {
      await fireEvent.changeText(campo(), texto);
      await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
      await waitFor(() => expect(mostrarToast).toHaveBeenLastCalledWith(frase));
      expect(campo().props.value).toBe(texto);
    }
    expect(mockPacotes).toHaveLength(0);
  });

  it("sem rede: a frase tal e qual, nada gravado e o texto fica", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome da conta ou cartão"), "Revolut");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(mockPacotes).toHaveLength(0);
    expect(screen.getByLabelText("Nome da conta ou cartão").props.value).toBe("Revolut");
  });
});

describe("apagar", () => {
  it("pergunta com o texto novo SÓ depois de o menu sair, com «Apagar» a vermelho, e apaga", async () => {
    // Quando a pergunta chega, o menu já saiu: só a folha das contas está aberta.
    let abertasNaPergunta: string[] = [];
    mockConfirmar.mockImplementation(async () => {
      abertasNaPergunta = instantaneos.at(-1) ?? [];
      return true;
    });
    await abrir();
    await menuDe("Nubank", "Apagar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    // Sem segundo argumento: o `confirmarAcao` usa «Apagar» a vermelho.
    expect(mockConfirmar).toHaveBeenCalledWith(PERGUNTA("Nubank"), undefined);
    expect(abertasNaPergunta).toEqual(["Contas e cartões"]);
    expect(mockPacotes[0]["cfg/instituicoes/Nubank"]).toBeNull();
    expect(mockPacotes[0]["cfg/faturasPagas/Nubank"]).toBeNull();
    expect(mockPacotes[0]["cfg/saldosIniciais/Nubank"]).toBeNull();
    expect(mockPacotes[0]["cfg/faturaManual/Nubank"]).toBeNull();
    expect(mostrarToast).toHaveBeenCalledWith("Nubank apagado");
  });

  it("numa instituição de dois métodos a pergunta usa o nome com o tipo e sai só o método", async () => {
    await abrir();
    await menuDe("Itaú · Crédito", "Apagar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockConfirmar).toHaveBeenCalledWith(PERGUNTA("Itaú · Crédito"), undefined);
    expect(mockPacotes[0]["cfg/instituicoes/Itaú/metodos/Itaú · Crédito"]).toBeNull();
    expect(mockPacotes[0]["cfg/instituicoes/Itaú"]).toBeUndefined();
  });

  it("cancelar a pergunta não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await abrir();
    await menuDe("Nubank", "Apagar");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockPacotes).toHaveLength(0);
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("uma conta que já não existe diz-o e NÃO pergunta", async () => {
    // Se a conta some com o menu aberto, a linha (e o menu) desaparecem; chega aqui quando some entre
    // o toque e a ação, por isso chama-se a ação diretamente.
    await excluirContaOuCartao("Fantasma");
    expect(mostrarToast).toHaveBeenCalledWith("Essa conta ou cartão já não existe.");
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(mockPacotes).toHaveLength(0);
  });

  it("sem rede: pergunta e depois diz a frase de sem ligação", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await menuDe("Nubank", "Apagar");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(mockPacotes).toHaveLength(0);
  });
});

describe("renomear", () => {
  it("é um passo da folha do menu: nenhuma folha fecha ou abre, e ao gravar fecha tudo", async () => {
    await abrir();
    await fireEvent.press(contas().getByRole("button", { name: "Ações de Nubank" }));
    const aoAbrirOMenu = instantaneos.length;
    await fireEvent.press(folha("Nubank").getByRole("button", { name: "Renomear" }));
    expect(instantaneos).toHaveLength(aoAbrirOMenu);
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Nubank Roxo");
    await fireEvent.press(folha("Renomear Nubank").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    // O aviso de sucesso fecha a folha do menu de uma vez.
    await waitFor(() =>
      expect(screen.queryByRole("header", { name: "Renomear Nubank" })).toBeNull(),
    );
  });

  it("abre com o nome da instituição, o aviso e grava só o ramo do nome", async () => {
    await abrir();
    await menuDe("Itaú · Crédito", "Renomear");
    expect(screen.getByRole("header", { name: "Renomear Itaú" })).toBeTruthy();
    expect(
      screen.getByText("O nome novo aparece em tudo, no que já está registado também."),
    ).toBeTruthy();
    expect(screen.getByLabelText("Nome novo").props.value).toBe("Itaú");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Itaú Unibanco");
    await fireEvent.press(folha("Renomear Itaú").getByRole("button", { name: "Renomear" }));
    await waitFor(() =>
      expect(mockPacotes).toEqual([{ "cfg/instituicoes/Itaú/nome": "Itaú Unibanco" }]),
    );
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Agora chama-se Itaú Unibanco"));
  });

  it("uma recusa deixa a folha aberta com a frase", async () => {
    await abrir();
    await menuDe("Nubank", "Renomear");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Itaú");
    await fireEvent.press(folha("Renomear Nubank").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(screen.getByText("Já existe um item com esse nome.")).toBeTruthy());
    expect(screen.getByRole("header", { name: "Renomear Nubank" })).toBeTruthy();
    expect(mockPacotes).toHaveLength(0);
  });
});

describe("registar método", () => {
  it("aparece como passo na própria folha do menu (sem a fechar), com o tipo e um só primário", async () => {
    await abrir();
    await fireEvent.press(contas().getByRole("button", { name: "Ações de Nubank" }));
    const aoAbrirOMenu = instantaneos.length;
    await fireEvent.press(folha("Nubank").getByRole("button", { name: "Registar método" }));
    expect(screen.getByRole("header", { name: "Registar método em Nubank" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Nubank" })).toBeNull();
    // Nenhuma folha abriu nem fechou: o menu fica e mostra o passo (só as das contas e do menu).
    expect(instantaneos).toHaveLength(aoAbrirOMenu);
    expect(instantaneos.at(-1)).toEqual(["Contas e cartões", "Nubank"]);
    await fireEvent.press(folha("Registar método em Nubank").getByRole("radio", { name: "Conta" }));
    await fireEvent.press(
      folha("Registar método em Nubank").getByRole("button", { name: "Registar método" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["cfg/instituicoes/Nubank/metodos/Nubank · Débito"]).toEqual({
      tipo: "debito",
    });
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Conta registada"));
  });

  it("a seta volta ao menu na mesma folha, sem fechar nada", async () => {
    await abrir();
    await fireEvent.press(contas().getByRole("button", { name: "Ações de Nubank" }));
    await fireEvent.press(folha("Nubank").getByRole("button", { name: "Registar método" }));
    const aberturas = instantaneos.length;
    await fireEvent.press(screen.getByRole("button", { name: "Voltar ao menu" }));
    expect(screen.getByRole("header", { name: "Nubank" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Renomear" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Registar método em Nubank" })).toBeNull();
    expect(instantaneos).toHaveLength(aberturas);
  });

  it("reabrir recomeça em crédito, mesmo que tenha ficado em débito", async () => {
    await abrir();
    await menuDe("Nubank", "Registar método");
    await fireEvent.press(folha("Registar método em Nubank").getByRole("radio", { name: "Conta" }));
    await fireEvent.press(screen.getByLabelText("Fechar Registar método em Nubank"));
    await menuDe("Nubank", "Registar método");
    const tipo = (nome: string) =>
      folha("Registar método em Nubank").getByRole("radio", { name: nome });
    expect(tipo("Crédito").props.accessibilityState.checked).toBe(true);
    expect(tipo("Conta").props.accessibilityState.checked).toBe(false);
  });

  it("sem rede: a frase fica na folha e nada se grava", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await menuDe("Nubank", "Registar método");
    await fireEvent.press(
      folha("Registar método em Nubank").getByRole("button", { name: "Registar método" }),
    );
    await waitFor(() => expect(screen.getByText(MSG_SEM_REDE)).toBeTruthy());
    expect(mockPacotes).toHaveLength(0);
  });
});

describe("os dias da fatura", () => {
  it("gravam ao sair do campo, não a cada tecla, e o aviso é o da web", async () => {
    await abrir();
    await fireEvent.changeText(campoFecho("Nubank"), "5");
    expect(mockPacotes).toHaveLength(0);
    await fireEvent(campoFecho("Nubank"), "endEditing", { nativeEvent: { text: "5" } });
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]).toEqual({
      "cfg/diaFechamentoFatura/Nubank": 5,
      "cfg/instituicoes/Nubank/metodos/Nubank/diaFechamentoFatura": 5,
    });
    expect(mostrarToast).toHaveBeenCalledWith("Dia de fechamento guardado");
  });

  it("o vencimento grava no campo do vencimento", async () => {
    await abrir();
    await sairDoCampo(campoVencimento("Nubank"), "12");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["cfg/diaVencimentoFatura/Nubank"]).toBe(12);
    expect(mostrarToast).toHaveBeenCalledWith("Dia de vencimento guardado");
  });

  it.each(["45", "0", "abc"])("«%s» recusa e o campo volta ao valor da conta", async (texto) => {
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), texto);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Escolha um dia de 1 a 31."));
    expect(mockPacotes).toHaveLength(0);
    await waitFor(() => expect(campoFecho("Nubank").props.value).toBe(""));
  });

  it("depois de uma recusa («40»), fechar a folha não volta a enviar o texto", async () => {
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), "40");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Escolha um dia de 1 a 31."));
    jest.mocked(mostrarToast).mockClear();
    await fireEvent.press(screen.getByLabelText("Fechar Contas e cartões"));
    await act(async () => {});
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(mockPacotes).toHaveLength(0);
  });

  it("sair do campo sem mudar nada não pede rede nem avisa", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await fireEvent(campoFecho("Nubank"), "endEditing", { nativeEvent: { text: "" } });
    await sairDoCampo(campoFecho("Nubank"), "  ");
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(mockPacotes).toHaveLength(0);
  });

  it("sem rede: a frase e o campo volta ao valor da conta", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), "5");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    await waitFor(() => expect(campoFecho("Nubank").props.value).toBe(""));
    expect(mockPacotes).toHaveLength(0);
  });

  it("«05» com o 5 guardado é igual: nem pede rede nem mostra «sem rede»", async () => {
    const c = contaMigrada();
    carregar({
      ...c,
      diaFechamentoFatura: { Nubank: 5 },
      instituicoes: c.instituicoes.map((i) =>
        i.id === "Nubank"
          ? { ...i, metodos: [{ id: "Nubank", tipo: "credito" as const, diaFechamentoFatura: 5 }] }
          : i,
      ),
    });
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), "05");
    await waitFor(() => expect(campoFecho("Nubank").props.value).toBe("5"));
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(mockPacotes).toHaveLength(0);
  });

  it("dois campos seguidos com a trava ocupada: o segundo avisa e volta ao valor da conta", async () => {
    let largar: () => void = () => {};
    mockRede.espera = new Promise<void>((r) => (largar = r));
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), "5");
    await sairDoCampo(campoVencimento("Nubank"), "12");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Há um pedido de contas em curso. Aguarde."),
    );
    await waitFor(() => expect(campoVencimento("Nubank").props.value).toBe(""));
    expect(mockPacotes).toHaveLength(0);
    await act(async () => largar());
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["cfg/diaFechamentoFatura/Nubank"]).toBe(5);
    expect(mockPacotes[0]["cfg/diaVencimentoFatura/Nubank"]).toBeUndefined();
  });

  it("o que se escreve enquanto o pedido corre não se perde", async () => {
    let largar: () => void = () => {};
    mockRede.espera = new Promise<void>((r) => (largar = r));
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), "5");
    await fireEvent.changeText(campoFecho("Nubank"), "7");
    await act(async () => largar());
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(campoFecho("Nubank").props.value).toBe("7");
  });

  it("fechar a folha com o teclado aberto grava o dia escrito, uma só vez", async () => {
    await abrir();
    await fireEvent.changeText(campoFecho("Nubank"), "9");
    await fireEvent.press(screen.getByLabelText("Fechar Contas e cartões"));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["cfg/diaFechamentoFatura/Nubank"]).toBe(9);
    expect(mostrarToast).toHaveBeenCalledWith("Dia de fechamento guardado");
  });

  it("sair do campo e fechar a folha a seguir não grava duas vezes", async () => {
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), "9");
    await fireEvent.press(screen.getByLabelText("Fechar Contas e cartões"));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await act(async () => {});
    expect(mockPacotes).toHaveLength(1);
  });

  it("vazio apaga um dia que existia", async () => {
    const c = contaMigrada();
    carregar({
      ...c,
      diaFechamentoFatura: { Nubank: 5 },
      instituicoes: c.instituicoes.map((i) =>
        i.id === "Nubank"
          ? { ...i, metodos: [{ id: "Nubank", tipo: "credito" as const, diaFechamentoFatura: 5 }] }
          : i,
      ),
    });
    await abrir();
    await sairDoCampo(campoFecho("Nubank"), "");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["cfg/diaFechamentoFatura/Nubank"]).toBeNull();
  });
});
