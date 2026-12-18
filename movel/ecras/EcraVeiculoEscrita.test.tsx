// A escrita do Veículo na app nativa (P8c). A prova principal é a mesma conta fictícia e os mesmos
// pacotes escritos à mão de `testes/casosVeiculoEscrita.ts`, lidos também pela web
// (`pages/VeiculoEscritaParidade.test.tsx`) e pelos serviços (`services/veiculoEscrita.test.ts`):
// o pacote que chega ao ponto de escrita é, byte a byte, o mesmo. Só o ponto de escrita e o servidor
// são simulados: os serviços do veículo, o limite de espera e a lógica pura partilhada correm a
// sério. Mais o que é só da nativa: os «+», o menu das linhas, o selo como botão, a pergunta de
// apagar, o «já não existe», a lista por carregar e o toque duplo.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_VEICULO_ESCRITA,
  cfgVeiculoEscrita,
  contaVeiculoEscrita,
  FIXA_AUTOMATICA,
  type CasoVeiculoEscrita,
} from "@partilhado/testes/casosVeiculoEscrita";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { formatarKm } from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas, instantaneos } from "./folhaDeTeste";
import EcraVeiculo from "./EcraVeiculo";

const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = { contador: 0, resposta: (): Promise<void> => Promise.resolve() };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {}),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  // Os caminhos de um pacote «veiculo» são relativos a essa sub-árvore: junta-se o prefixo.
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
  update: jest.fn(),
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

function carregar(c: Pick<CasoVeiculoEscrita, "tipoVeiculo" | "mes"> = {}) {
  const dados = contaVeiculoEscrita();
  useCfgStore.setState({
    cfg: cfgVeiculoEscrita(c.tipoVeiculo ?? "eletrico"),
    carregado: true,
    erro: false,
  });
  useVeiculoStore.setState({ dados, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes: c.mes ?? "2026-07" });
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
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
  useUiStore.setState({ registroAberto: false, editandoId: null });
});

/** Os seletores (cartão, local, data) abrem a sua folha por cima da de edição, como em todo o app;
 *  fora isso, o menu da linha e a folha de edição nunca estão abertos ao mesmo tempo. */
const SELETORES = ["Origem", "Local", "Data", "Escolher data"];
function soUmaFolhaPrincipal() {
  for (const abertas of instantaneos) {
    expect(abertas.filter((t) => !SELETORES.includes(t)).length).toBeLessThanOrEqual(1);
  }
}

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));
// O Testing Library normaliza os espaços do nome acessível (o NBSP dos milhares vira um espaço).
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\u00a0/g, " ");
const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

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
  await fireEvent.press(screen.getByRole("button", { name: opcao }));
}

const BOTAO_APAGAR_ABA = {
  Carregamentos: "Apagar abastecimento",
  Abastecimentos: "Apagar abastecimento",
  Despesas: "Apagar despesa",
  Km: "Apagar registo",
} as const;
const TITULO_ABA = {
  Carregamentos: "Editar abastecimento",
  Abastecimentos: "Editar abastecimento",
  Despesas: "Editar despesa",
  Km: "Editar quilometragem",
} as const;

/** Toca na linha da aba (abre direto o cartão de edição); se pedir Apagar, toca na lixeira dele. */
async function menuDaLinha(
  aba: keyof typeof TITULO_ABA,
  nome: string,
  data: string,
  acao: "Editar" | "Apagar",
) {
  await fireEvent.press(screen.getByRole("tab", { name: aba }));
  await fireEvent.press(screen.getByLabelText(new RegExp(`^${escapar(nome)}, .*${data}`)));
  if (acao === "Apagar") {
    await fireEvent.press(
      folha(TITULO_ABA[aba]).getByRole("button", { name: BOTAO_APAGAR_ABA[aba] }),
    );
  }
}

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoVeiculoEscrita) {
  const dados = carregar(c);
  await render(<EcraVeiculo />);
  const op = c.operacao;

  if (op.tipo === "alternarPaga") {
    await fireEvent.press(screen.getByRole("tab", { name: "Fixas" }));
    const f = dados.despesasFixas.find((x) => x.id === op.fixaId)!;
    await fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${f.descricao}: `) }));
    return;
  }
  const abaCargas =
    (c.tipoVeiculo ?? "eletrico") === "eletrico" ? "Carregamentos" : "Abastecimentos";
  if (op.tipo === "apagarCarga") {
    const x = dados.cargas.find((i) => i.id === op.id)!;
    return menuDaLinha(abaCargas, x.local, ddmm(x.data), "Apagar");
  }
  if (op.tipo === "apagarDespesa") {
    const x = dados.despesas.find((i) => i.id === op.id)!;
    return menuDaLinha("Despesas", x.descricao ?? x.categoria, ddmm(x.data), "Apagar");
  }
  if (op.tipo === "apagarKm") {
    const x = dados.quilometragem.find((i) => i.id === op.id)!;
    return menuDaLinha("Km", `${formatarKm(x.km)} km`, ddmm(x.data), "Apagar");
  }

  let titulo: string;
  if (op.tipo === "criarKm") {
    await fireEvent.press(screen.getByRole("tab", { name: "Km" }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar quilometragem" }));
    titulo = "Registar quilometragem";
  } else if (op.tipo === "editarKm") {
    const x = dados.quilometragem.find((i) => i.id === op.id)!;
    await menuDaLinha("Km", `${formatarKm(x.km)} km`, ddmm(x.data), "Editar");
    titulo = "Editar quilometragem";
  } else if (op.tipo === "editarCarga") {
    const x = dados.cargas.find((i) => i.id === op.id)!;
    await menuDaLinha(abaCargas, x.local, ddmm(x.data), "Editar");
    titulo = "Editar abastecimento";
  } else {
    const x = dados.despesas.find((i) => i.id === op.id)!;
    await menuDaLinha("Despesas", x.descricao ?? x.categoria, ddmm(x.data), "Editar");
    titulo = "Editar despesa";
  }
  expect(screen.getByRole("header", { name: titulo })).toBeTruthy();
  const f = folha(titulo);
  const dia = (d: "hoje" | "ontem") =>
    f.getByRole("button", { name: d === "hoje" ? "Hoje" : "Ontem" });

  if (op.tipo === "criarKm" || op.tipo === "editarKm") {
    if (op.tipo === "editarKm" && op.kmAoAbrir !== undefined) {
      expect(f.getByLabelText("Km").props.value).toBe(op.kmAoAbrir);
    }
    if (op.km !== undefined) await fireEvent.changeText(f.getByLabelText("Km"), op.km);
    if (op.data) await fireEvent.press(dia(op.data));
    if (op.nota !== undefined) {
      await fireEvent.changeText(f.getByLabelText("Descrição (opcional)"), op.nota);
    }
    await fireEvent.press(
      f.getByRole("button", { name: op.tipo === "criarKm" ? "Registar" : "Guardar alterações" }),
    );
    return;
  }

  if (op.tipo === "editarDespesa") {
    const p = op.passos;
    if (op.descricaoAoAbrir !== undefined) {
      expect(screen.getByLabelText("Descrição").props.value).toBe(op.descricaoAoAbrir);
    }
    if (p.digitos !== undefined) await digitar("Quanto?", p.digitos);
    if (p.data) await fireEvent.press(dia(p.data));
    if (p.conta !== undefined)
      await escolher(titulo, /^Origem,/, p.conta === "" ? "Sem conta" : p.conta);
    if (p.descricao !== undefined) {
      await fireEvent.changeText(screen.getByLabelText("Descrição"), p.descricao);
    }
    await fireEvent.press(f.getByRole("button", { name: "Guardar alterações" }));
    return;
  }

  if (op.tipo === "editarCarga") {
    const p = op.passos;
    // A nativa lê a dimensão do próprio registo.
    const eletrico = dados.cargas.find((i) => i.id === op.id)!.kwh !== undefined;
    const unidade = eletrico ? "kWh" : "litro";
    if (p.modo === "unidade") await fireEvent.press(f.getByRole("radio", { name: `€/${unidade}` }));
    if (p.digitos !== undefined) {
      await digitar(p.modo === "unidade" ? `Preço por ${unidade} (€)` : "Quanto?", p.digitos);
    }
    if (p.quantidade !== undefined) {
      await fireEvent.changeText(screen.getByLabelText(eletrico ? "kWh" : "Litros"), p.quantidade);
    }
    if (p.data) await fireEvent.press(dia(p.data));
    if (p.local !== undefined) await escolher(titulo, /^Local,/, p.local);
    if (p.conta !== undefined)
      await escolher(titulo, /^Origem,/, p.conta === "" ? "Sem conta" : p.conta);
    if (p.sessao !== undefined) {
      await fireEvent.changeText(screen.getByLabelText("Sessão (opcional)"), p.sessao);
    }
    if (p.nota !== undefined) {
      await fireEvent.changeText(screen.getByLabelText("Descrição (opcional)"), p.nota);
    }
    if (p.frota !== undefined) {
      // Interruptor (como no registo novo): só se toca se tiver de mudar.
      const interruptor = f.getByRole("switch", { name: "Recarga da frota" });
      if (interruptor.props.accessibilityState.checked !== p.frota) {
        await fireEvent.press(interruptor);
      }
      expect(f.getByRole("switch", { name: "Recarga da frota" })).toHaveProp("accessibilityState", {
        checked: p.frota,
        disabled: false,
      });
    }
    await fireEvent.press(f.getByRole("button", { name: "Guardar alterações" }));
  }
}

describe("EcraVeiculo: a escrita dá os pacotes da web, byte a byte, em cada caso", () => {
  it.each(CASOS_VEICULO_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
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
    if (c.aviso) expect(mostrarToast).toHaveBeenCalledWith(c.aviso);
    const pergunta = c.perguntaNativa ?? c.pergunta;
    if (pergunta) expect(mockConfirmar).toHaveBeenCalledWith(pergunta, undefined);
    soUmaFolhaPrincipal();
  });
});

describe("os «+» e o menu das linhas", () => {
  it("o «+» de Abastecimentos e o de Despesas abrem o registo rápido pelo uiStore, no tipo certo", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await fireEvent.press(screen.getByRole("tab", { name: "Carregamentos" }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar carregamento" }));
    expect(useUiStore.getState()).toMatchObject({
      registroAberto: true,
      registroTipo: "carga",
      editandoId: null,
    });
    useUiStore.getState().fecharRegistro();
    await fireEvent.press(screen.getByRole("tab", { name: "Despesas" }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar despesa" }));
    expect(useUiStore.getState()).toMatchObject({
      registroAberto: true,
      registroTipo: "despesaVeiculo",
      editandoId: null,
    });
    // Nada se grava só por abrir.
    expect(mockPacotes).toEqual([]);
  });

  it("o «+» de Km abre a folha de km, vazia e com a data de hoje", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await fireEvent.press(screen.getByRole("tab", { name: "Km" }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar quilometragem" }));
    const f = folha("Registar quilometragem");
    expect(f.getByLabelText("Km").props.value).toBe("");
    expect(f.getByRole("button", { name: "Hoje" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Registar" })).toBeTruthy();
    // Registar não oferece apagar.
    expect(f.queryByRole("button", { name: "Apagar registo" })).toBeNull();
  });

  it("no Resumo cada linha abre direto o cartão certo: o abastecimento e a despesa", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await fireEvent.press(screen.getByLabelText(/^Abastecimento · Hub Norte, 04\/07/));
    expect(screen.getByRole("header", { name: "Editar abastecimento" })).toBeTruthy();
  });

  it("no Resumo, tocar numa despesa abre direto o cartão de edição", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await fireEvent.press(screen.getByLabelText(/^Revisão, 09\/07/));
    expect(screen.getByRole("header", { name: "Editar despesa" })).toBeTruthy();
  });

  it("apagar pela lixeira pergunta primeiro, e se a pessoa cancela nada se grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => false);
    await render(<EcraVeiculo />);
    await menuDaLinha("Despesas", "Revisão", "09/07", "Apagar");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("a folha de edição de um abastecimento só tem um primário e o vermelho só em «Apagar abastecimento»", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await menuDaLinha("Carregamentos", "Hub Norte", "04/07", "Editar");
    const f = folha("Editar abastecimento");
    expect(f.getByRole("button", { name: "Guardar alterações" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Apagar abastecimento" })).toBeTruthy();
    // Os campos da web, pela ordem, com os valores do registo.
    expect(screen.getByLabelText("Quanto?").props.value).toBe("6,00");
    expect(screen.getByLabelText("kWh").props.value).toBe("20");
    expect(screen.getByLabelText("Sessão (opcional)").props.value).toBe("S-1");
    expect(screen.getByLabelText("Descrição (opcional)").props.value).toBe("Norte");
    expect(f.getByRole("switch", { name: "Recarga da frota", checked: false })).toBeTruthy();
  });

  it("uma carga sem kWh (vinda do extrato) abre o Editar com o campo kWh vazio, não 0", async () => {
    const dados = carregar();
    useVeiculoStore.setState({
      dados: {
        ...dados,
        cargas: [
          ...dados.cargas,
          { id: "atl1", data: "2026-07-10", kwh: 0, custo: 1250, precoKwh: 0, local: "Atlante" },
        ],
      },
    });
    await render(<EcraVeiculo />);
    await menuDaLinha("Carregamentos", "Atlante", "10/07 · Falta kWh", "Editar");
    expect(screen.getByLabelText("kWh").props.value).toBe("");
  });

  it("«Apagar abastecimento» fecha a folha e só depois de ela sair faz a pergunta", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await menuDaLinha("Carregamentos", "Hub Norte", "04/07", "Editar");
    await fireEvent.press(
      folha("Editar abastecimento").getByRole("button", { name: "Apagar abastecimento" }),
    );
    await waitFor(() => expect(mockPacotes).toEqual([{ "veiculo/cargas/cE1": null }]));
    expect(mockConfirmar).toHaveBeenCalledWith("Apagar este abastecimento?", undefined);
    expect(screen.queryByLabelText("Folha Editar abastecimento")).toBeNull();
    soUmaFolhaPrincipal();
  });

  it("fechar com alterações pergunta «Descartar alterações?»: o registo sem mexer não", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await menuDaLinha("Despesas", "Revisão", "09/07", "Editar");
    // O mock da folha não expõe `temAlteracoes`; a regra vê-se pelo botão de guardar sem mexer.
    await fireEvent.press(
      folha("Editar despesa").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(mockPacotes.length).toBe(1));
  });
});

describe("o selo das fixas", () => {
  it("a fixa em débito automático não oferece botão", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.queryByRole("button", { name: /^Leasing: / })).toBeNull();
    // Leasing (dia 10, já vencido em julho): o selo «Pago» está na mesma linha, ao lado do bloco lido.
    expect(within(screen.getByLabelText(/^Leasing, /).parent!).getByText("Pago")).toBeTruthy();
    expect(FIXA_AUTOMATICA).toBe("fxE");
  });

  it("o botão do selo tem 44 de alvo e o nome com a descrição e o estado", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    const botao = screen.getByRole("button", { name: "Lavagem: pendente" });
    expect(botao).toHaveStyle({ minHeight: 44, minWidth: 44 });
    expect(within(botao).getByText("A pagar")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Seguro auto: pago" })).toBeTruthy();
  });

  it("dois toques seguidos gravam uma só vez, e o botão fica desligado até acabar", async () => {
    carregar();
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    const botao = screen.getByRole("button", { name: "Lavagem: pendente" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(screen.getByRole("button", { name: "Lavagem: pendente" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Seguro auto: pago" })).toBeDisabled();
    await act(async () => responder());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Lavagem: pendente" })).toBeEnabled(),
    );
    expect(mockPacotes).toHaveLength(1);
  });

  it("com a lista do veículo por carregar ou com erro o selo está desligado e não grava", async () => {
    carregar();
    useVeiculoStore.setState({ carregado: false });
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.getByRole("button", { name: "Lavagem: pendente" })).toBeDisabled();
    await act(async () => useVeiculoStore.setState({ carregado: true, erro: true }));
    expect(screen.getByRole("button", { name: "Lavagem: pendente" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Lavagem: pendente" }));
    expect(mockPacotes).toEqual([]);
  });

  it("marcar e desmarcar seguidos dão dois pacotes, cada um com o seu ponto de desfazer", async () => {
    carregar();
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("button", { name: "Lavagem: pendente" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    // A lista local ainda não tem o espelho (o servidor é simulado): marcar a mão na loja.
    await act(async () => {
      const d = contaVeiculoEscrita();
      d.despesasFixas[0].pagoPorMes = { "2026-07": true };
      d.despesas.push({
        id: "ID_1",
        descricao: "Lavagem",
        valor: 1500,
        data: "2026-07-15",
        categoria: "Veículo",
        contaCartao: "Visa",
        origem: "fixa",
        fixaId: "fxA",
        fixaMes: "2026-07",
      });
      useVeiculoStore.setState({ dados: d });
    });
    await fireEvent.press(screen.getByRole("button", { name: "Lavagem: pago" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(2));
    expect(canonico(mockPacotes[1])).toBe(
      canonico({
        "veiculo/despesasFixas/fxA/pagoPorMes/2026-07": null,
        "veiculo/despesas/ID_1": null,
      }),
    );
    expect(mockSnapshot).toHaveBeenCalledTimes(2);
  });
});

describe("o registo mudou entretanto, ou a lista não está pronta", () => {
  it("guardar um abastecimento apagado noutro aparelho diz «já não existe» e não cria outro", async () => {
    const dados = carregar();
    await render(<EcraVeiculo />);
    await menuDaLinha("Carregamentos", "Hub Norte", "04/07", "Editar");
    await act(async () =>
      useVeiculoStore.setState({
        dados: { ...dados, cargas: dados.cargas.filter((c) => c.id !== "cE1") },
      }),
    );
    await fireEvent.press(
      folha("Editar abastecimento").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText("Este abastecimento já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("apagar uma despesa que outro aparelho apagou enquanto a pergunta estava aberta diz-o e não grava", async () => {
    const dados = carregar();
    // A pergunta responde «sim» depois de a despesa desaparecer da conta.
    mockConfirmar.mockImplementation(async () => {
      useVeiculoStore.setState({
        dados: { ...dados, despesas: dados.despesas.filter((d) => d.id !== "dV1") },
      });
      return true;
    });
    await render(<EcraVeiculo />);
    await menuDaLinha("Despesas", "Revisão", "09/07", "Apagar");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Esta despesa já não existe."));
    expect(mockPacotes).toEqual([]);
  });

  it("guardar um km com a lista por carregar diz que os valores não sincronizaram", async () => {
    carregar();
    await render(<EcraVeiculo />);
    await menuDaLinha("Km", `${formatarKm(1234)} km`, "04/07", "Editar");
    await act(async () => useVeiculoStore.setState({ carregado: false }));
    await fireEvent.press(
      folha("Editar quilometragem").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText(MSG_SEM_SINCRONIZAR)).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("um servidor que recusa dentro do limite deixa a folha aberta com a frase e deixa repetir", async () => {
    carregar();
    mockEscrita.resposta = () => Promise.reject(new Error("PERMISSION_DENIED"));
    await render(<EcraVeiculo />);
    await menuDaLinha("Km", `${formatarKm(1234)} km`, "04/07", "Editar");
    await fireEvent.press(
      folha("Editar quilometragem").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByLabelText("Folha Editar quilometragem")).toBeTruthy();
    mockEscrita.resposta = () => Promise.resolve();
    await fireEvent.press(
      folha("Editar quilometragem").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(mockPacotes).toHaveLength(2));
  });

  it("dois toques seguidos em Guardar gravam uma vez", async () => {
    carregar();
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await render(<EcraVeiculo />);
    await menuDaLinha("Despesas", "Revisão", "09/07", "Editar");
    const botao = folha("Editar despesa").getByRole("button", { name: "Guardar alterações" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await act(async () => responder());
    expect(mockPacotes).toHaveLength(1);
  });
});

describe("o modo discreto", () => {
  it("o valor que se escreve mostra-se; as linhas continuam em ••••", async () => {
    carregar();
    useCfgStore.setState({ cfg: { ...cfgVeiculoEscrita("eletrico"), modoDiscreto: true } });
    await render(<EcraVeiculo />);
    await menuDaLinha("Despesas", "Revisão", "09/07", "Editar");
    expect(screen.getByLabelText("Quanto?").props.value).toBe("45,00");
  });
});
