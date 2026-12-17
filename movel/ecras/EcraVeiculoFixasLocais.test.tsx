// A escrita das despesas fixas e dos locais de abastecimento do Veículo na app nativa (P8d). A prova
// principal é a mesma conta fictícia e os mesmos pacotes escritos à mão de
// `testes/casosVeiculoFixasLocais.ts`, lidos também pela web (`pages/VeiculoFixasLocaisParidade.test.tsx`)
// e pelos serviços (`services/veiculoFixasLocais.test.ts`): o pacote que chega ao ponto de escrita é,
// byte a byte, o mesmo. Só o ponto de escrita e o servidor são simulados: os serviços do veículo e da
// configuração, o limite de espera e a lógica pura partilhada correm a sério. Mais o que é só da
// nativa: o «+» das fixas, o menu das linhas e das pílulas, a pergunta de apagar, a rede exigida
// para os locais, o «já não existe», a lista por carregar, o toque duplo e o «sem resposta».
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_FIXAS_LOCAIS,
  cfgFixasLocais,
  contaFixasLocais,
  estadoDaFixa,
  type CasoFixasLocais,
} from "@partilhado/testes/casosVeiculoFixasLocais";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { registrarErro } from "@partilhado/services/erroService";
import { limiteDaResposta } from "../registo/registarFaturas";
import { fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas, instantaneos } from "./folhaDeTeste";
import EcraVeiculo from "./EcraVeiculo";

const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = { contador: 0, resposta: (): Promise<void> => Promise.resolve() };
const mockRede = { erro: null as Error | null };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {
    if (mockRede.erro) throw mockRede.erro;
  }),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  // Os caminhos de um pacote com sub-árvore (`veiculo`, `cfg`) são relativos a ela: junta-se o prefixo.
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub?: string) => {
    mockPacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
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
  // O renomear escreve direto, um só `update` na raiz da conta.
  update: jest.fn((_r: unknown, patch: Record<string, unknown>) => {
    mockPacotes.push(patch);
    return mockEscrita.resposta();
  }),
}));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo: boolean }) =>
    mockConfirmar(mensagem, acao),
}));
jest.mock("expo-router", () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (efeito: () => void | (() => void)) =>
    jest.requireActual("react").useEffect(efeito, [efeito]),
  Redirect: () => null,
}));
// A folha nativa é do sistema: aqui mostra o conteúdo quando aberta e regista que folhas estão
// abertas ao mesmo tempo (duas nunca se sobrepõem).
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

const MSG_SEM_SINCRONIZAR = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";

function carregar(mes = "2026-07") {
  const dados = contaFixasLocais();
  useCfgStore.setState({ cfg: cfgFixasLocais(), carregado: true, erro: false });
  useVeiculoStore.setState({ dados, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  return dados;
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.contador = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockRede.erro = null;
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
});

/** O menu da linha, a folha de edição e a de renomear nunca estão abertos ao mesmo tempo. */
function soUmaFolhaPrincipal() {
  for (const abertas of instantaneos) expect(abertas.length).toBeLessThanOrEqual(1);
}

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), "");
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

/** Toca na linha da fixa (abre direto «Editar despesa fixa»); se pedir Apagar, toca na lixeira. */
async function menuDaFixa(nome: string, acao: "Editar" | "Apagar") {
  await fireEvent.press(screen.getByRole("tab", { name: "Fixas" }));
  await fireEvent.press(screen.getByLabelText(new RegExp(`^${escapar(nome)}, `)));
  if (acao === "Apagar") {
    await fireEvent.press(
      folha("Editar despesa fixa").getByRole("button", { name: "Apagar despesa fixa" }),
    );
  }
}

/** Toca na pílula do local e escolhe uma ação do menu. */
async function menuDoLocal(nome: string, acao: "Renomear" | "Apagar") {
  await fireEvent.press(screen.getByRole("tab", { name: "Abastecimentos" }));
  await fireEvent.press(screen.getByRole("button", { name: `Ações de ${nome}` }));
  await fireEvent.press(folha(nome).getByRole("button", { name: acao }));
}

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoFixasLocais) {
  const dados = carregar();
  await render(<EcraVeiculo />);
  const op = c.operacao;

  if (op.tipo === "encerrarFixa") {
    return menuDaFixa(dados.despesasFixas.find((x) => x.id === op.id)!.descricao, "Apagar");
  }
  if (op.tipo === "apagarLocal") return menuDoLocal(op.nome, "Apagar");
  if (op.tipo === "criarLocal") {
    await fireEvent.press(screen.getByRole("tab", { name: "Abastecimentos" }));
    await fireEvent.changeText(screen.getByLabelText("Nome do local de abastecimento"), op.nome);
    return fireEvent.press(screen.getByRole("button", { name: "Registar" }));
  }
  if (op.tipo === "renomearLocal") {
    await menuDoLocal(op.de, "Renomear");
    const titulo = `Renomear ${op.de}`;
    expect(screen.getByRole("header", { name: titulo })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), op.para);
    return fireEvent.press(folha(titulo).getByRole("button", { name: "Renomear" }));
  }

  // Criar e editar uma fixa.
  let titulo: string;
  let passos;
  if (op.tipo === "criarFixa") {
    await fireEvent.press(screen.getByRole("tab", { name: "Fixas" }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa fixa" }));
    titulo = "Nova despesa fixa";
    passos = op;
  } else {
    await menuDaFixa(dados.despesasFixas.find((x) => x.id === op.id)!.descricao, "Editar");
    titulo = "Editar despesa fixa";
    passos = op.passos;
    if (op.descricaoAoAbrir !== undefined) {
      expect(screen.getByLabelText("Descrição").props.value).toBe(op.descricaoAoAbrir);
    }
    if (op.diaAoAbrir !== undefined) {
      expect(screen.getByLabelText("Dia do vencimento").props.value).toBe(op.diaAoAbrir);
    }
  }
  expect(screen.getByRole("header", { name: titulo })).toBeTruthy();
  if (passos.digitos !== undefined) await digitar("Quanto por mês?", passos.digitos);
  if (passos.descricao !== undefined) {
    await fireEvent.changeText(screen.getByLabelText("Descrição"), passos.descricao);
  }
  if (passos.dia !== undefined) {
    await fireEvent.changeText(screen.getByLabelText("Dia do vencimento"), passos.dia);
  }
  await fireEvent.press(
    folha(titulo).getByRole("button", {
      name: op.tipo === "criarFixa" ? "Criar fixa" : "Guardar alterações",
    }),
  );
}

describe("EcraVeiculo: fixas e locais dão os pacotes da web, byte a byte, em cada caso", () => {
  it.each(CASOS_FIXAS_LOCAIS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      const frase = c.esperado.recusado;
      // Numa folha a frase aparece nela, que fica aberta com os dados; nos locais, num aviso.
      await waitFor(() => {
        const naFolha = screen.queryByText(frase) !== null;
        const noAviso = (mostrarToast as jest.Mock).mock.calls.some(([m]) => m === frase);
        expect(naFolha || noAviso).toBe(true);
      });
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM ponto de desfazer por operação.
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    if (c.estadoFinal) {
      const { id, fixa } = c.estadoFinal;
      expect(canonico(estadoDaFixa(contaFixasLocais(), mockPacotes, id))).toBe(canonico(fixa));
    }
    if (c.aviso) expect(mostrarToast).toHaveBeenCalledWith(c.aviso);
    if (c.pergunta) expect(mockConfirmar).toHaveBeenCalledWith(c.pergunta, undefined);
    soUmaFolhaPrincipal();
  });
});

describe("as fixas: o «+», o menu e a folha", () => {
  it("o «+» abre a folha vazia, com os campos da web, um só primário e sem apagar", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa fixa" }));
    const f = folha("Nova despesa fixa");
    expect(screen.getByLabelText("Quanto por mês?").props.value).toBe("0,00");
    expect(screen.getByLabelText("Descrição").props.value).toBe("");
    expect(screen.getByLabelText("Dia do vencimento").props.value).toBe("");
    expect(screen.getByPlaceholderText("1-31")).toBeTruthy();
    expect(f.getByRole("button", { name: "Criar fixa" })).toBeTruthy();
    expect(f.queryByRole("button", { name: "Apagar despesa fixa" })).toBeNull();
    // Nada se grava só por abrir.
    expect(mockPacotes).toEqual([]);
  });

  it("a folha de editar abre com os valores da fixa e tem «Apagar despesa fixa» no fim", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await menuDaFixa("Ginásio", "Editar");
    const f = folha("Editar despesa fixa");
    expect(screen.getByLabelText("Quanto por mês?").props.value).toBe("20,00");
    expect(screen.getByLabelText("Descrição").props.value).toBe("Ginásio · mensal");
    expect(screen.getByLabelText("Dia do vencimento").props.value).toBe("5");
    expect(f.getByRole("button", { name: "Guardar alterações" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Apagar despesa fixa" })).toBeTruthy();
  });

  it("«Apagar despesa fixa» fecha a folha e só depois de ela sair faz a pergunta", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await menuDaFixa("Lavagem", "Editar");
    await fireEvent.press(
      folha("Editar despesa fixa").getByRole("button", { name: "Apagar despesa fixa" }),
    );
    await waitFor(() =>
      expect(mockPacotes).toEqual([{ "veiculo/despesasFixas/fxA/fim": "2026-07" }]),
    );
    expect(mockConfirmar).toHaveBeenCalledWith("Apagar Lavagem?", undefined);
    expect(screen.queryByLabelText("Folha Editar despesa fixa")).toBeNull();
    soUmaFolhaPrincipal();
  });

  it("se a pessoa cancela a pergunta, nada se grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => false);
    await render(<EcraVeiculo />);
    await menuDaFixa("Lavagem", "Apagar");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("o selo continua a marcar e desmarcar, fora do menu: o pacote é o de sempre", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Lavagem: pendente" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(Object.keys(mockPacotes[0]).sort()).toEqual([
      "veiculo/despesas/ID_1",
      "veiculo/despesasFixas/fxA/pagoPorMes/2026-07",
    ]);
    // Tocar no selo não abriu o menu da linha.
    expect(screen.queryByLabelText("Folha Lavagem")).toBeNull();
  });

  it("encerrar uma fixa que já terminou antes de hoje recusa (a web estendia-a até hoje)", async () => {
    const dados = carregar("2026-02");
    dados.despesasFixas.push({
      id: "fxH",
      descricao: "Antiga",
      valor: 1000,
      categoria: "Veículo",
      fim: "2026-03",
      pagoPorMes: {},
    });
    useVeiculoStore.setState({ dados: { ...dados } });
    await render(<EcraVeiculo />);
    await menuDaFixa("Antiga", "Apagar");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Esta fixa já terminou antes de hoje."),
    );
    // Verifica ANTES de perguntar: não há «Apagar Antiga?» para depois recusar.
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("guardar uma fixa que outro aparelho entretanto tirou diz «já não existe» e não grava", async () => {
    const dados = carregar();
    await render(<EcraVeiculo />);
    await menuDaFixa("Lavagem", "Editar");
    await act(async () =>
      useVeiculoStore.setState({
        dados: { ...dados, despesasFixas: dados.despesasFixas.filter((f) => f.id !== "fxA") },
      }),
    );
    await fireEvent.press(
      folha("Editar despesa fixa").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText("Esta fixa já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("encerrar com a lista do veículo por carregar diz que os valores não sincronizaram", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await menuDaFixa("Lavagem", "Editar");
    await act(async () => useVeiculoStore.setState({ carregado: false }));
    await fireEvent.press(
      folha("Editar despesa fixa").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText(MSG_SEM_SINCRONIZAR)).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("um servidor que recusa dentro do limite deixa a folha aberta com a frase e deixa repetir", async () => {
    carregar();
    mockEscrita.resposta = () => Promise.reject(new Error("PERMISSION_DENIED"));
    await render(<EcraVeiculo />);
    await menuDaFixa("Lavagem", "Editar");
    const guardar = () =>
      fireEvent.press(
        folha("Editar despesa fixa").getByRole("button", { name: "Guardar alterações" }),
      );
    await guardar();
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByLabelText("Folha Editar despesa fixa")).toBeTruthy();
    mockEscrita.resposta = () => Promise.resolve();
    await guardar();
    await waitFor(() => expect(mockPacotes).toHaveLength(2));
  });

  it("dois toques seguidos em «Criar fixa» gravam uma vez", async () => {
    carregar();
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa fixa" }));
    await digitar("Quanto por mês?", "2500");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Portagem");
    const botao = folha("Nova despesa fixa").getByRole("button", { name: "Criar fixa" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await act(async () => responder());
    expect(mockPacotes).toHaveLength(1);
  });

  it("o dia «1e1» fica na folha com a frase, e nada se grava", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa fixa" }));
    await digitar("Quanto por mês?", "2500");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Portagem");
    await fireEvent.changeText(screen.getByLabelText("Dia do vencimento"), "1e1");
    await fireEvent.press(folha("Nova despesa fixa").getByRole("button", { name: "Criar fixa" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByLabelText("Dia do vencimento").props.value).toBe("1e1");
    expect(mockPacotes).toEqual([]);
  });

  it("no modo discreto o valor que se escreve mostra-se", async () => {
    carregar();
    useCfgStore.setState({ cfg: { ...cfgFixasLocais(), modoDiscreto: true } });
    await render(<EcraVeiculo />);
    await menuDaFixa("Ginásio", "Editar");
    expect(screen.getByLabelText("Quanto por mês?").props.value).toBe("20,00");
  });
});

describe("os locais: as pílulas, o menu e o campo", () => {
  it("cada pílula tem 44 de alvo e o nome «Ações de {local}»; o campo e «Registar» estão por baixo", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    for (const local of ["Hub Norte", "Galp Centro", "Repsol Sul"]) {
      expect(screen.getByRole("button", { name: `Ações de ${local}` })).toHaveStyle({
        minHeight: 44,
      });
    }
    expect(screen.getByPlaceholderText("Nome (ex. Galp Matosinhos)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Locais de abastecimento" })).toBeTruthy();
  });

  it("o menu da pílula tem Renomear e Apagar; abrir não grava", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Ações de Repsol Sul" }));
    const menu = folha("Repsol Sul");
    expect(menu.getByRole("button", { name: "Renomear" })).toBeTruthy();
    expect(menu.getByRole("button", { name: "Apagar" })).toBeTruthy();
    expect(mockPacotes).toEqual([]);
  });

  it("a folha de renomear traz o nome atual, o aviso da web e um só primário", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await menuDoLocal("Hub Norte", "Renomear");
    const f = folha("Renomear Hub Norte");
    expect(screen.getByLabelText("Nome novo").props.value).toBe("Hub Norte");
    expect(
      screen.getByText("Os abastecimentos já registados passam a mostrar o nome novo."),
    ).toBeTruthy();
    expect(f.getByRole("button", { name: "Renomear" })).toBeTruthy();
    soUmaFolhaPrincipal();
  });

  it("depois de registar com sucesso o campo esvazia-se; numa recusa o texto fica", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    const campo = () => screen.getByLabelText("Nome do local de abastecimento");
    await fireEvent.changeText(campo(), "Hub Norte");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Já existe um item com esse nome."),
    );
    expect(campo().props.value).toBe("Hub Norte");
    await fireEvent.changeText(campo(), "Hub Sul");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await waitFor(() => expect(campo().props.value).toBe(""));
  });

  it("dois toques seguidos em «Registar» gravam uma vez", async () => {
    carregar();
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await fireEvent.changeText(screen.getByLabelText("Nome do local de abastecimento"), "Hub Sul");
    const botao = screen.getByRole("button", { name: "Registar" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await act(async () => responder());
    expect(mockPacotes).toHaveLength(1);
  });

  it("apagar um local que outro aparelho já apagou diz «já não existe» e não grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => {
      useCfgStore.setState({
        cfg: { ...cfgFixasLocais(), locaisCarregamento: ["Hub Norte", "Galp Centro"] },
      });
      return true;
    });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await menuDoLocal("Repsol Sul", "Apagar");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Este local já não existe."));
    expect(mockPacotes).toEqual([]);
  });

  it("cancelar a pergunta de apagar um local não grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => false);
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await menuDoLocal("Repsol Sul", "Apagar");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });
});

describe("os locais pedem rede e a conta carregada", () => {
  it.each([
    [
      "criar",
      () =>
        fireEvent.changeText(screen.getByLabelText("Nome do local de abastecimento"), "Hub Sul"),
    ],
    ["apagar", () => menuDoLocal("Repsol Sul", "Apagar")],
  ] as const)(
    "%s sem ligação: a frase passa tal e qual, nada grava e não vai para erros_app",
    async (nome, preparar) => {
      carregar();
      mockRede.erro = new Error(MSG_SEM_REDE);
      await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
      await preparar();
      if (nome === "criar") await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      expect(registrarErro).not.toHaveBeenCalled();
    },
  );

  it("renomear sem ligação: a folha fica aberta com a frase e nada grava", async () => {
    carregar();
    mockRede.erro = new Error(MSG_SEM_REDE);
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await menuDoLocal("Hub Norte", "Renomear");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Hub Sul");
    await fireEvent.press(folha("Renomear Hub Norte").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(screen.getByText(MSG_SEM_REDE)).toBeTruthy());
    expect(screen.getByLabelText("Folha Renomear Hub Norte")).toBeTruthy();
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("com a configuração por carregar criar não grava: a lista de omissão apagava os locais", async () => {
    carregar();
    useCfgStore.setState({ carregado: false });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await fireEvent.changeText(screen.getByLabelText("Nome do local de abastecimento"), "Hub Sul");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SINCRONIZAR));
    expect(mockPacotes).toEqual([]);
  });

  it("com o veículo por carregar renomear recusa: a cascata não apanharia os abastecimentos", async () => {
    carregar();
    useVeiculoStore.setState({ carregado: false });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await menuDoLocal("Hub Norte", "Renomear");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Hub Sul");
    await fireEvent.press(folha("Renomear Hub Norte").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(screen.getByText(MSG_SEM_SINCRONIZAR)).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("renomear um local que entretanto desapareceu diz «já não existe»", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await menuDoLocal("Repsol Sul", "Renomear");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Repsol Norte");
    await act(async () =>
      useCfgStore.setState({
        cfg: { ...cfgFixasLocais(), locaisCarregamento: ["Hub Norte", "Galp Centro"] },
      }),
    );
    await fireEvent.press(folha("Renomear Repsol Sul").getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(screen.getByText("Este local já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });
});

describe("renomear: o servidor sem resposta", () => {
  afterEach(() => {
    limiteDaResposta.ms = 15_000;
  });

  it("passado o limite diz «sem resposta»; um novo pedido só entra quando a resposta chegar", async () => {
    carregar();
    limiteDaResposta.ms = 30;
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await menuDoLocal("Hub Norte", "Renomear");
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Hub Sul");
    await fireEvent.press(folha("Renomear Hub Norte").getByRole("button", { name: "Renomear" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Sem resposta do servidor. Confira o nome do local antes de o renomear outra vez.",
      ),
    );
    expect(mockPacotes).toHaveLength(1);
    // Enquanto a resposta não chega, nenhum pedido de locais entra.
    await fireEvent.changeText(screen.getByLabelText("Nome do local de abastecimento"), "Hub Sul");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Há um pedido de locais em curso. Aguarde."),
    );
    expect(mockPacotes).toHaveLength(1);
    // A resposta chega: o aviso de sucesso diz-se e o pedido seguinte já entra.
    mockEscrita.resposta = () => Promise.resolve();
    await act(async () => responder());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Agora chama-se Hub Sul"));
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(2));
  });
});
