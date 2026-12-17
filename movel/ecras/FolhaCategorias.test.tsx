// As categorias de despesa e as fontes de receita nas Definições da app nativa (P9e): as duas linhas
// com «N ativas», a folha com o menu de cada item (Ícone, Cor, Renomear, Apagar), o campo de registo,
// a pergunta de apagar e a rede exigida. A lógica de gravar tem os seus testes em
// `registo/registarCategorias.test.ts`; aqui prova-se o que a pessoa vê e toca. Só o ponto de
// escrita e o servidor são simulados.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { CORES_GRELHA, CORES_GRELHA_FONTE } from "@partilhado/utils/dados/montarDefinicoes";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { limiteDaResposta } from "../registo/registarFaturas";
import { carregarConta, cfgConta } from "../registo/contaCategoriasDeTeste";
import { esquecerFolhas, instantaneos } from "./folhaDeTeste";
import EcraDefinicoes from "./EcraDefinicoes";
import { BOTAO_DE_COR } from "../componentes/nomesAcessiveisDeTeste";
import { nomeDaCor } from "../componentes/nomesAcessiveis";

const mockPacotes: Record<string, unknown>[] = [];
const mockUpdates: Record<string, unknown>[] = [];
const mockEscrita = { resposta: (): Promise<void> => Promise.resolve() };
const mockRede = { erro: null as Error | null };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {
    if (mockRede.erro) throw mockRede.erro;
  }),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub = "") => {
    mockPacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
    );
    return mockEscrita.resposta();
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
  ref: () => ({}),
  update: jest.fn((_r: unknown, patch: Record<string, unknown>) => {
    mockUpdates.push(patch);
    return mockEscrita.resposta();
  }),
}));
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
jest.mock("../componentes/EcraSobreposto", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/PainelFlutuante", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockUpdates.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockRede.erro = null;
  mockConfirmar.mockImplementation(async () => true);
  limiteDaResposta.ms = 15_000;
  esquecerFolhas();
  carregarConta();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));

/** Abre a folha de uma das duas listas pela linha das Definições. */
async function abrir(lista: "Categorias de despesa" | "Fontes de receita") {
  await render(<EcraDefinicoes />);
  await fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${lista}, `) }));
}

/** Toca num item e escolhe uma ação do menu; a ação corre quando o menu acaba de sair. */
async function menuDe(lista: string, nome: string, acao: "Ícone" | "Cor" | "Renomear" | "Apagar") {
  await fireEvent.press(folha(lista).getByRole("button", { name: `Ações de ${nome}` }));
  await fireEvent.press(folha(nome).getByRole("button", { name: acao }));
}

describe("as linhas das Definições", () => {
  it("dizem quantas estão ativas, no singular quando é uma", async () => {
    await render(<EcraDefinicoes />);
    expect(screen.getByRole("button", { name: "Categorias de despesa, 3 ativas" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fontes de receita, 2 ativas" })).toBeTruthy();
    await act(async () =>
      useCfgStore.setState({ cfg: { ...cfgConta(), fontesReceita: ["Extra"] } }),
    );
    expect(screen.getByRole("button", { name: "Fontes de receita, 1 ativa" })).toBeTruthy();
  });
});

describe("a folha", () => {
  it("lista cada item como um botão «Ações de {nome}» e o campo do nome novo", async () => {
    await abrir("Categorias de despesa");
    for (const nome of ["Mercado", "Casa", "Lazer"]) {
      expect(
        folha("Categorias de despesa").getByRole("button", { name: `Ações de ${nome}` }),
      ).toBeTruthy();
    }
    expect(screen.getByPlaceholderText("Nova categoria…")).toBeTruthy();
    expect(screen.getByLabelText("Registar em Categorias de despesa")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar" })).toBeTruthy();
  });

  it("as fontes têm o seu campo e as suas linhas", async () => {
    await abrir("Fontes de receita");
    expect(
      folha("Fontes de receita").getByRole("button", { name: "Ações de Salário" }),
    ).toBeTruthy();
    expect(screen.getByPlaceholderText("Nova fonte…")).toBeTruthy();
  });

  it("o menu tem Ícone, Cor, Renomear e Apagar (a vermelho)", async () => {
    await abrir("Categorias de despesa");
    await fireEvent.press(
      folha("Categorias de despesa").getByRole("button", { name: "Ações de Casa" }),
    );
    for (const acao of ["Ícone", "Cor", "Renomear", "Apagar"]) {
      expect(folha("Casa").getByRole("button", { name: acao })).toBeTruthy();
    }
  });
});

describe("registar", () => {
  it("grava a lista, esvazia o campo e avisa", async () => {
    await abrir("Categorias de despesa");
    await fireEvent.changeText(
      screen.getByLabelText("Registar em Categorias de despesa"),
      "Viagens",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]).toEqual({
      "cfg/categoriasDespesa": ["Mercado", "Casa", "Lazer", "Viagens"],
    });
    await waitFor(() =>
      expect(screen.getByLabelText("Registar em Categorias de despesa").props.value).toBe(""),
    );
    expect(mostrarToast).toHaveBeenCalledWith("Viagens registado");
  });

  it("uma recusa (repetido, barra, vazio) diz porquê e deixa o texto", async () => {
    await abrir("Categorias de despesa");
    const campo = () => screen.getByLabelText("Registar em Categorias de despesa");
    for (const [texto, frase] of [
      ["Casa", "Já existe um item com esse nome."],
      ["Casa/Jardim", "O nome não pode ter . # $ [ ] nem barra."],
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
    await abrir("Fontes de receita");
    await fireEvent.changeText(screen.getByLabelText("Registar em Fontes de receita"), "Prémio");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(mockPacotes).toHaveLength(0);
    expect(screen.getByLabelText("Registar em Fontes de receita").props.value).toBe("Prémio");
  });
});

describe("apagar", () => {
  it("pergunta com o verbo «Apagar» (a vermelho, por omissão) e depois apaga", async () => {
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Casa", "Apagar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    // Sem terceiro argumento: o `confirmarAcao` usa «Apagar» a vermelho.
    expect(mockConfirmar).toHaveBeenCalledWith(
      "Apagar Casa? Lançamentos que já usam esse nome não mudam.",
      undefined,
    );
    expect(mockPacotes[0]).toEqual({ "cfg/categoriasDespesa": ["Mercado", "Lazer"] });
    expect(mostrarToast).toHaveBeenCalledWith("Casa apagado");
  });

  it("cancelar a pergunta não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await abrir("Fontes de receita");
    await menuDe("Fontes de receita", "Extra", "Apagar");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockPacotes).toHaveLength(0);
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("o último diz «Tem de ficar pelo menos uma.» sem perguntar", async () => {
    useCfgStore.setState({ cfg: { ...cfgConta(), fontesReceita: ["Extra"] } });
    await abrir("Fontes de receita");
    await menuDe("Fontes de receita", "Extra", "Apagar");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Tem de ficar pelo menos uma."));
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(mockPacotes).toHaveLength(0);
  });

  it("sem rede: pergunta e depois diz a frase de sem ligação", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Casa", "Apagar");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(mockPacotes).toHaveLength(0);
  });
});

describe("renomear", () => {
  it("uma categoria: o aviso da web e um só update com a cascata", async () => {
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Mercado", "Renomear");
    expect(screen.getByRole("header", { name: "Renomear Mercado" })).toBeTruthy();
    expect(
      screen.getByText("Lançamentos, orçamento e o ícone/cor seguem para o nome novo."),
    ).toBeTruthy();
    expect(screen.getByLabelText("Nome novo").props.value).toBe("Mercado");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Supermercado");
    await fireEvent.press(folha("Renomear Mercado").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(mockUpdates).toHaveLength(1));
    const patch = mockUpdates[0];
    expect(patch["cfg/categoriasDespesa"]).toEqual(["Supermercado", "Casa", "Lazer"]);
    expect(patch["cfg/orcamentos/Supermercado"]).toBe(30000);
    expect(patch["cfg/orcamentos/Mercado"]).toBeNull();
    for (const c of [
      "despesasCorrentes/d1",
      "despesasFixas/f1",
      "veiculo/despesasFixas/vf1",
      "veiculo/despesas/dv1",
      "parcelas/p1",
    ]) {
      expect(patch[`${c}/categoria`]).toBe("Supermercado");
    }
    // Nada pela caixa de saída.
    expect(mockPacotes).toHaveLength(0);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Agora chama-se Supermercado"));
  });

  it("uma fonte: o aviso das fontes (sem orçamento) e a receita dela", async () => {
    await abrir("Fontes de receita");
    await menuDe("Fontes de receita", "Salário", "Renomear");
    expect(screen.getByText("Receitas e o ícone/cor seguem para o nome novo.")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Ordenado");
    await fireEvent.press(folha("Renomear Salário").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(mockUpdates).toHaveLength(1));
    expect(canonico(mockUpdates[0])).toBe(
      canonico({
        "cfg/fontesReceita": ["Ordenado", "Extra"],
        "cfg/categoriaIcone/Ordenado": "banknote",
        "cfg/categoriaIcone/Salário": null,
        "cfg/categoriaCor/Ordenado": CORES_GRELHA[1],
        "cfg/categoriaCor/Salário": null,
        "receitas/r1/fonte": "Ordenado",
      }),
    );
  });

  it("uma recusa deixa a folha aberta com a frase", async () => {
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Mercado", "Renomear");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Casa");
    await fireEvent.press(folha("Renomear Mercado").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(screen.getByText("Já existe um item com esse nome.")).toBeTruthy());
    expect(screen.getByRole("header", { name: "Renomear Mercado" })).toBeTruthy();
    expect(mockUpdates).toHaveLength(0);
  });

  it("sem resposta do servidor: a frase, e nenhum pedido entra até a resposta chegar", async () => {
    limiteDaResposta.ms = 30;
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Mercado", "Renomear");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Supermercado");
    await fireEvent.press(folha("Renomear Mercado").getByRole("button", { name: "Renomear" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Sem resposta do servidor. Confira o nome antes de o renomear outra vez.",
      ),
    );
    await fireEvent.changeText(
      screen.getByLabelText("Registar em Categorias de despesa"),
      "Viagens",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Há um pedido de categorias em curso. Aguarde."),
    );
    expect(mockPacotes).toHaveLength(0);
    await act(async () => responder());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Agora chama-se Supermercado"));
  });
});

describe("ícone e cor", () => {
  it("o ícone grava pela caixa o valor absoluto; «Sem ícone» apaga", async () => {
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Casa", "Ícone");
    expect(screen.getByRole("header", { name: "Ícone de Casa" })).toBeTruthy();
    // O ícone atual vem marcado.
    expect(
      folha("Ícone de Casa").getByRole("button", { name: "talheres" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    await fireEvent.press(
      folha("Ícone de Casa").getByRole("button", { name: "carrinho de compras" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]).toEqual({ "cfg/categoriaIcone/Casa": "shopping-cart" });
    // Sem aviso de sucesso, como na web.
    expect(mostrarToast).not.toHaveBeenCalled();
    await menuDe("Categorias de despesa", "Casa", "Ícone");
    await fireEvent.press(folha("Ícone de Casa").getByRole("button", { name: "Sem ícone" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(2));
    expect(mockPacotes[1]).toEqual({ "cfg/categoriaIcone/Casa": null });
  });

  it("a cor das categorias não tem o verde; a das fontes tem, à frente", async () => {
    const verde = CORES_GRELHA_FONTE[0];
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Casa", "Cor");
    expect(
      folha("Cor de Casa").queryByRole("button", { name: `Cor ${nomeDaCor(verde)}` }),
    ).toBeNull();
    expect(folha("Cor de Casa").getAllByRole("button", { name: BOTAO_DE_COR })).toHaveLength(
      CORES_GRELHA.length,
    );
    await fireEvent.press(
      folha("Cor de Casa").getByRole("button", { name: `Cor ${nomeDaCor(CORES_GRELHA[5])}` }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]).toEqual({ "cfg/categoriaCor/Casa": CORES_GRELHA[5] });
  });

  it("uma fonte pode escolher o verde", async () => {
    const verde = CORES_GRELHA_FONTE[0];
    await abrir("Fontes de receita");
    await menuDe("Fontes de receita", "Extra", "Cor");
    expect(folha("Cor de Extra").getAllByRole("button", { name: BOTAO_DE_COR })).toHaveLength(
      CORES_GRELHA_FONTE.length,
    );
    await fireEvent.press(
      folha("Cor de Extra").getByRole("button", { name: `Cor ${nomeDaCor(verde)}` }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]).toEqual({ "cfg/categoriaCor/Extra": verde });
  });

  it("a cor atual vem marcada e as dos outros itens da lista avisam que estão em uso", async () => {
    await abrir("Categorias de despesa");
    // «Mercado» tem a primeira cor; abrindo a de «Casa», essa cor é de outro item.
    await menuDe("Categorias de despesa", "Casa", "Cor");
    expect(
      folha("Cor de Casa").getByRole("button", {
        name: `Cor ${nomeDaCor(CORES_GRELHA[0])}, já usada por outra categoria`,
      }),
    ).toBeTruthy();
  });

  it("o ícone e a cor funcionam sem rede (vão pela caixa)", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Casa", "Ícone");
    await fireEvent.press(
      folha("Ícone de Casa").getByRole("button", { name: "carrinho de compras" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
  });
});

describe("folhas", () => {
  it("o menu de um item e a folha que ele abre nunca estão abertos ao mesmo tempo", async () => {
    await abrir("Categorias de despesa");
    await menuDe("Categorias de despesa", "Casa", "Ícone");
    await fireEvent.press(
      folha("Ícone de Casa").getByRole("button", { name: "Fechar Ícone de Casa" }),
    );
    await menuDe("Categorias de despesa", "Casa", "Renomear");
    expect(screen.getByRole("header", { name: "Renomear Casa" })).toBeTruthy();
    for (const abertas of instantaneos) {
      expect(
        abertas.includes("Casa") &&
          abertas.some((t) => t === "Ícone de Casa" || t === "Renomear Casa"),
      ).toBe(false);
    }
  });
});
