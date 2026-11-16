// A escrita do TVDE na app nativa (P8e): semanas (registar, editar, apagar), Segurança Social por
// mês, despesas do TVDE, conta destino e fonte. A prova principal é a mesma conta fictícia e os
// mesmos pacotes escritos à mão de `testes/casosTvdeEscrita.ts`, lidos também pela web
// (`pages/TvdeEscritaParidade.test.tsx`) e pelos serviços (`services/tvdeEscrita.test.ts`): o pacote
// que chega ao ponto de escrita é, byte a byte, o mesmo. Só o ponto de escrita e o servidor são
// simulados: os serviços do TVDE, o limite de espera e a lógica pura partilhada correm a sério. Mais o
// que é só da nativa: as folhas, a sugestão de recarga (e o modo discreto), o veículo por carregar,
// a semana que outro aparelho registou ou apagou entretanto, a lista por sincronizar, o toque
// duplo, a recusa do servidor e o «guardado no telemóvel». Registar e desfazer a receita nas
// finanças (P8f) têm os seus testes em `EcraTvdeLancamento.test.tsx`.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_TVDE_ESCRITA,
  cfgContaTvdeEscrita,
  contaTvdeEscrita,
  dadosDepois,
  veiculoTvdeEscrita,
  type CasoTvdeEscrita,
} from "@partilhado/testes/casosTvdeEscrita";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import type { DadosTvde } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { CAMPOS_DINHEIRO_SEMANA } from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { rotuloDaSemana } from "@partilhado/utils/tvde-e-veiculo/tvde";
import { registrarErro } from "@partilhado/services/erroService";
import { fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas, instantaneos } from "./folhaDeTeste";
import { escolherContaDestino, escolherFonte } from "../registo/registarTvde";
import EcraTvde from "./EcraTvde";

const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = {
  contador: 0,
  resposta: (): Promise<void> => Promise.resolve(),
  ligado: true,
};
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {}),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  // Os caminhos de um pacote com sub-árvore (`tvde/cfg`) são relativos a ela: junta-se o prefixo.
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub?: string) => {
    mockPacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
    return mockEscrita.resposta();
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

const MSG_SEM_SINCRONIZAR = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";
const INICIO = "2026-03-02";
const TITULO = (n: number) => `Semana ${n} · ${rotuloDaSemana(INICIO, n)}`;

function carregar(c: Pick<CasoTvdeEscrita, "cfgTvde"> = {}, cfgConta = {}) {
  const dados = contaTvdeEscrita(c.cfgTvde);
  useCfgStore.setState({
    cfg: { ...cfgContaTvdeEscrita(), ...cfgConta },
    carregado: true,
    erro: false,
  });
  useTvdeStore.setState({ dados, carregado: true, erro: false });
  useVeiculoStore.setState({ dados: veiculoTvdeEscrita(), carregado: true, erro: false });
  useMesVisivelStore.setState({ mes: "2026-07" });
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
  mockEscrita.ligado = true;
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
});

/** O menu da linha, a folha da semana e as dos seletores nunca estão abertos ao mesmo tempo. */
function soUmaFolhaPrincipal() {
  for (const abertas of instantaneos) expect(abertas.length).toBeLessThanOrEqual(1);
}

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));
const campo = (rotulo: string) => screen.getByLabelText(rotulo);

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(campo(rotulo), "");
  for (const d of digitos) {
    const c = campo(rotulo);
    await fireEvent.changeText(c, `${c.props.value}${d}`);
  }
}

/** Toca na linha da semana e escolhe uma ação do menu; a ação corre quando o menu acaba de sair. */
async function menuDaSemana(n: number, acao: "Editar" | "Apagar") {
  await fireEvent.press(screen.getByLabelText(new RegExp(`^Semana ${n} · `)));
  await fireEvent.press(folha(TITULO(n)).getByRole("button", { name: acao }));
}

/** A conta sem a semana `n` (outro aparelho apagou-a). */
function semSemana(dados: DadosTvde, n: number): DadosTvde {
  const semanas = { ...dados.semanas };
  delete semanas[String(n)];
  return { ...dados, semanas };
}

const irParaExtras = () => fireEvent.press(screen.getByRole("tab", { name: "Extras" }));

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoTvdeEscrita) {
  carregar(c);
  await render(<EcraTvde />);
  const op = c.operacao;

  if (op.tipo === "criarSemana" || op.tipo === "editarSemana") {
    if (op.tipo === "criarSemana") {
      await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    } else {
      await menuDaSemana(op.n, "Editar");
    }
    expect(screen.getByRole("header", { name: TITULO(op.n) })).toBeTruthy();
    // O que a folha mostra ao abrir.
    for (const [k, nome] of CAMPOS_DINHEIRO_SEMANA) {
      const esperado = op.aoAbrir?.dinheiro?.[k];
      if (esperado !== undefined) expect(campo(nome).props.value).toBe(esperado);
    }
    if (op.aoAbrir?.horas) expect(campo("Horas").props.value).toBe(op.aoAbrir.horas.nativa);
    if (op.aoAbrir?.pct) expect(campo("% frota").props.value).toBe(op.aoAbrir.pct.nativa);
    // O que a pessoa escreve.
    for (const [k, nome] of CAMPOS_DINHEIRO_SEMANA) {
      const d = op.passos.digitos?.[k];
      if (d !== undefined) await digitar(nome, d);
    }
    if (op.passos.horas !== undefined) await fireEvent.changeText(campo("Horas"), op.passos.horas);
    if (op.passos.viag !== undefined) await fireEvent.changeText(campo("Viagens"), op.passos.viag);
    if (op.passos.pct !== undefined) await fireEvent.changeText(campo("% frota"), op.passos.pct);
    return fireEvent.press(folha(TITULO(op.n)).getByRole("button", { name: "Guardar semana" }));
  }
  if (op.tipo === "apagarSemana") return menuDaSemana(op.n, "Apagar");

  await irParaExtras();
  if (op.tipo === "segSocial") {
    if (op.mes !== undefined) {
      const [a, m] = op.mes.split("-").map(Number);
      const passos = (a - 2026) * 12 + (m - 7);
      for (let i = 0; i < Math.abs(passos); i++) {
        await fireEvent.press(
          screen.getByRole("button", { name: passos < 0 ? "Mês anterior" : "Mês seguinte" }),
        );
      }
    }
    await digitar("Valor da Segurança Social", op.digitos);
    return fireEvent.press(screen.getByRole("button", { name: "Guardar" }));
  }
  if (op.tipo === "criarDespesa") {
    await digitar("Quanto?", op.digitos);
    await fireEvent.changeText(campo("Descrição"), op.descricao);
    return fireEvent.press(screen.getByRole("button", { name: "Registar" }));
  }
  if (op.tipo === "apagarDespesa") {
    const d = contaTvdeEscrita().despesas.find((x) => x.id === op.id)!;
    return fireEvent.press(screen.getByRole("button", { name: `Apagar ${d.descricao}` }));
  }
  const campoDoSeletor =
    op.tipo === "escolherConta" ? "Conta destino da receita" : "Fonte da receita";
  await fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${campoDoSeletor}, `) }));
  const opcao = op.tipo === "escolherConta" ? op.nome : op.fonte;
  return fireEvent.press(folha(campoDoSeletor).getByRole("button", { name: opcao }));
}

describe("EcraTvde: a escrita dá os pacotes da web, byte a byte, em cada caso", () => {
  it("o `canonico` escreve os decimais (12.5) como nos outros dois sítios", () => {
    expect(canonico({ pct: 12.5, horas: 7.5 })).toBe('{"horas":7.5,"pct":12.5}');
  });

  it.each(CASOS_TVDE_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      const frase = c.esperado.recusado;
      // Numa folha a frase aparece nela, que fica aberta com os dados; nos Extras e nas linhas,
      // num aviso.
      await waitFor(() => {
        const naFolha = screen.queryByText(frase) !== null;
        const noAviso = (mostrarToast as jest.Mock).mock.calls.some(([m]) => m === frase);
        expect(naFolha || noAviso).toBe(true);
      });
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      if (c.semPergunta) expect(mockConfirmar).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM ponto de desfazer por operação.
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    if (c.aviso) expect(mostrarToast).toHaveBeenCalledWith(c.aviso);
    if (c.pergunta) expect(mockConfirmar).toHaveBeenCalledWith(c.pergunta, undefined);
    if (c.lucroDepois) {
      // O lucro que a lista mostra depois de gravar é o do `eurTvde` (que arredonda).
      await act(async () =>
        useTvdeStore.setState({
          dados: dadosDepois(contaTvdeEscrita(c.cfgTvde), mockPacotes),
        }),
      );
      const linha = screen.getByLabelText(new RegExp(`^Semana ${c.lucroDepois.n} · `));
      expect(within(linha).getByText(c.lucroDepois.texto)).toBeTruthy();
    }
    soUmaFolhaPrincipal();
  });
});

describe("a folha da semana", () => {
  it("o «+» abre a semana seguinte à última registada, com os campos da web e um só primário", async () => {
    carregar();
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    const f = folha(TITULO(20));
    for (const [, nome] of CAMPOS_DINHEIRO_SEMANA) expect(campo(nome)).toBeTruthy();
    expect(campo("Horas").props.value).toBe("");
    expect(campo("Viagens").props.value).toBe("");
    expect(campo("% frota").props.value).toBe("6");
    expect(f.getByRole("button", { name: "Guardar semana" })).toBeTruthy();
    expect(f.queryByRole("button", { name: "Apagar semana" })).toBeNull();
    // Nada se grava só por abrir.
    expect(mockPacotes).toEqual([]);
  });

  it("editar tem «Apagar semana» no fim e o teste da semana mantém-se (não há controlo para o mudar)", async () => {
    carregar();
    await render(<EcraTvde />);
    await menuDaSemana(19, "Editar");
    const f = folha(TITULO(19));
    expect(f.getByRole("button", { name: "Apagar semana" })).toBeTruthy();
    expect(f.queryByText(/teste/i)).toBeNull();
    await fireEvent.press(f.getByRole("button", { name: "Guardar semana" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect((mockPacotes[0]["tvde/semanas/19"] as { teste: boolean }).teste).toBe(true);
  });

  it("a sugestão de recarga mostra-se ao lado do campo, e o modo discreto esconde-a (o valor escrito não)", async () => {
    carregar();
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    expect(screen.getByText(/cargas da semana: € 35,50/)).toBeTruthy();
    expect(campo("Recarga própria").props.value).toBe("35,50");
  });

  it("no modo discreto a sugestão some mas o campo mostra o valor", async () => {
    carregar({}, { modoDiscreto: true });
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    expect(screen.queryByText(/cargas da semana/)).toBeNull();
    expect(campo("Recarga própria").props.value).toBe("35,50");
    expect(campo("Aluguel").props.value).toBe("260,00");
  });

  it("com o veículo por carregar não há sugestão: o campo começa vazio, com uma nota, e grava na mesma", async () => {
    carregar();
    useVeiculoStore.setState({ carregado: false });
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    expect(campo("Recarga própria").props.value).toBe("");
    expect(screen.getByText(/cargas do veículo por carregar/)).toBeTruthy();
    await digitar("Faturação", "48000");
    await fireEvent.press(folha(TITULO(20)).getByRole("button", { name: "Guardar semana" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect((mockPacotes[0]["tvde/semanas/20"] as { recP: number }).recP).toBe(0);
  });

  it("com o veículo por carregar, a nota só aparece quando a sugestão seria usada", async () => {
    // A 19 já tem a recarga própria guardada (0): a sugestão não entra, a nota seria um aviso sem efeito.
    carregar();
    useVeiculoStore.setState({ carregado: false });
    await render(<EcraTvde />);
    await menuDaSemana(19, "Editar");
    expect(screen.queryByText(/cargas do veículo por carregar/)).toBeNull();
  });

  it("com o veículo por carregar, uma semana antiga sem recarga própria guardada mostra a nota", async () => {
    carregar();
    useVeiculoStore.setState({ carregado: false });
    await render(<EcraTvde />);
    await menuDaSemana(18, "Editar");
    expect(screen.getByText(/cargas do veículo por carregar/)).toBeTruthy();
  });

  it("uma semana que outro aparelho registou entretanto não se pisa: recusa e nada grava", async () => {
    carregar();
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    await digitar("Faturação", "48000");
    const dados = useTvdeStore.getState().dados;
    await act(async () =>
      useTvdeStore.setState({
        dados: { ...dados, semanas: { ...dados.semanas, "20": dados.semanas["19"] } },
      }),
    );
    await fireEvent.press(folha(TITULO(20)).getByRole("button", { name: "Guardar semana" }));
    await waitFor(() =>
      expect(screen.getByText("A semana 20 já foi registada. Abra-a para editar.")).toBeTruthy(),
    );
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("guardar uma semana que outro aparelho entretanto apagou diz «já não existe» e não a ressuscita", async () => {
    const dados = carregar();
    await render(<EcraTvde />);
    await menuDaSemana(19, "Editar");
    await act(async () => useTvdeStore.setState({ dados: semSemana(dados, 19) }));
    await fireEvent.press(folha(TITULO(19)).getByRole("button", { name: "Guardar semana" }));
    await waitFor(() => expect(screen.getByText("Esta semana já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("com o TVDE por sincronizar o «+» fica desligado; e se perder a sincronização a meio, a folha diz porquê", async () => {
    carregar();
    useTvdeStore.setState({ carregado: false });
    await render(<EcraTvde />);
    expect(screen.getByRole("button", { name: "Registar semana" })).toBeDisabled();
    await act(async () => useTvdeStore.setState({ carregado: true }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    await digitar("Faturação", "48000");
    await act(async () => useTvdeStore.setState({ erro: true }));
    await fireEvent.press(folha(TITULO(20)).getByRole("button", { name: "Guardar semana" }));
    await waitFor(() => expect(screen.getByText(MSG_SEM_SINCRONIZAR)).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("a % frota vazia fica na folha com a frase, e o texto escrito mantém-se", async () => {
    carregar();
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    await fireEvent.changeText(campo("% frota"), "");
    await fireEvent.changeText(campo("Horas"), "7,5");
    await fireEvent.press(folha(TITULO(20)).getByRole("button", { name: "Guardar semana" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByText("Escreva a % frota.")).toBeTruthy();
    expect(campo("Horas").props.value).toBe("7,5");
    expect(mockPacotes).toEqual([]);
  });

  it("dois toques seguidos em «Guardar semana» gravam uma vez", async () => {
    carregar();
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    await digitar("Faturação", "48000");
    const botao = folha(TITULO(20)).getByRole("button", { name: "Guardar semana" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await act(async () => responder());
    expect(mockPacotes).toHaveLength(1);
  });

  it("um servidor que recusa dentro do limite deixa a folha aberta com a frase e deixa repetir", async () => {
    carregar();
    mockEscrita.resposta = () => Promise.reject(new Error("PERMISSION_DENIED"));
    await render(<EcraTvde />);
    await menuDaSemana(19, "Editar");
    const guardar = () =>
      fireEvent.press(folha(TITULO(19)).getByRole("button", { name: "Guardar semana" }));
    await guardar();
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByLabelText(`Folha ${TITULO(19)}`)).toBeTruthy();
    expect(registrarErro).toHaveBeenCalled();
    mockEscrita.resposta = () => Promise.resolve();
    await guardar();
    await waitFor(() => expect(mockPacotes).toHaveLength(2));
  });

  it("sem rede: passa os 2 s, a folha diz que ficou guardado e o «Concluir» fecha", async () => {
    // O limite de espera é real (2 s): uma escrita que nunca responde passa-o.
    mockEscrita.resposta = () => new Promise<void>(() => {});
    mockEscrita.ligado = false;
    carregar();
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    await digitar("Faturação", "48000");
    await fireEvent.press(folha(TITULO(20)).getByRole("button", { name: "Guardar semana" }));
    await waitFor(() => expect(screen.getByText(MSG_PENDENTE)).toBeTruthy(), { timeout: 4000 });
    expect(mockPacotes).toHaveLength(1);
    await fireEvent.press(folha(TITULO(20)).getByRole("button", { name: "Concluir" }));
    expect(screen.queryByLabelText(`Folha ${TITULO(20)}`)).toBeNull();
  });

  it("sem sessão diz que a sessão terminou e não grava", async () => {
    carregar();
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    await digitar("Faturação", "48000");
    await fireEvent.press(folha(TITULO(20)).getByRole("button", { name: "Guardar semana" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar."),
    );
    expect(mockPacotes).toEqual([]);
  });
});

describe("apagar uma semana", () => {
  it("«Apagar semana» na folha fecha-a e só depois da saída pergunta; cancelar não grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => false);
    await render(<EcraTvde />);
    await menuDaSemana(16, "Editar");
    await fireEvent.press(folha(TITULO(16)).getByRole("button", { name: "Apagar semana" }));
    expect(screen.queryByLabelText(`Folha ${TITULO(16)}`)).toBeNull();
    await waitFor(() =>
      expect(mockConfirmar).toHaveBeenCalledWith("Apagar a semana 16?", undefined),
    );
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
    soUmaFolhaPrincipal();
  });

  it.each([
    ["por carregar", { carregado: false }],
    ["com erro de sincronização", { erro: true }],
  ])(
    "com o TVDE %s, apagar diz que falta sincronizar (não «já não existe») e não pergunta",
    async (_n, estado) => {
      carregar();
      useTvdeStore.setState(estado);
      await render(<EcraTvde />);
      await menuDaSemana(16, "Apagar");
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SINCRONIZAR));
      expect(mostrarToast).not.toHaveBeenCalledWith("Esta semana já não existe.");
      expect(mockConfirmar).not.toHaveBeenCalled();
      expect(mockPacotes).toEqual([]);
    },
  );

  it("pelo botão da folha, a semana apaga-se: um pacote e a folha já fechada", async () => {
    carregar();
    await render(<EcraTvde />);
    await menuDaSemana(16, "Editar");
    await fireEvent.press(folha(TITULO(16)).getByRole("button", { name: "Apagar semana" }));
    await waitFor(() => expect(mockPacotes).toEqual([{ "tvde/semanas/16": null }]));
    expect(mostrarToast).toHaveBeenCalledWith("Semana apagada");
  });

  it("uma semana registada nas finanças recusa antes de perguntar, também pela folha", async () => {
    carregar();
    await render(<EcraTvde />);
    await menuDaSemana(17, "Editar");
    await fireEvent.press(folha(TITULO(17)).getByRole("button", { name: "Apagar semana" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Desfaça o lançamento antes de apagar a semana."),
    );
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(mockPacotes).toEqual([]);
  });

  it("se, durante a pergunta, outro aparelho registou a receita, a semana não se apaga", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => {
      const dados = useTvdeStore.getState().dados;
      useTvdeStore.setState({
        dados: { ...dados, lancamentos: { ...dados.lancamentos, "16": "recB" } },
      });
      return true;
    });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Apagar");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Desfaça o lançamento antes de apagar a semana."),
    );
    expect(mockPacotes).toEqual([]);
  });

  it("uma semana que outro aparelho apagou durante a pergunta diz «já não existe» e não grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => {
      useTvdeStore.setState({ dados: semSemana(useTvdeStore.getState().dados, 16) });
      return true;
    });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Apagar");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Esta semana já não existe."));
    expect(mockPacotes).toEqual([]);
  });
});

describe("os Extras", () => {
  it("a conta destino guardada que já não existe diz «Escolher conta…» e as outras ficam à escolha", async () => {
    carregar({ cfgTvde: { contaReceita: "conta-velha" } });
    await render(<EcraTvde />);
    await irParaExtras();
    expect(screen.getByText("Escolher conta…")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Conta destino da receita, Escolher conta…" }),
    );
    const f = folha("Conta destino da receita");
    // As três contas, nenhuma opção que limpe a escolha (a web também não deixa).
    expect(f.getByRole("button", { name: "Banco Azul" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Banco Verde · Crédito" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Banco Verde · Débito" })).toBeTruthy();
    expect(f.queryByRole("button", { name: "Escolher conta…" })).toBeNull();
  });

  it("a fonte guardada entra na lista mesmo que já não exista nas fontes", async () => {
    carregar({ cfgTvde: { fonteReceita: "Antiga" } });
    await render(<EcraTvde />);
    await irParaExtras();
    await fireEvent.press(screen.getByRole("button", { name: "Fonte da receita, Antiga" }));
    const f = folha("Fonte da receita");
    for (const fonte of ["TVDE", "Vencimento", "Extra", "Antiga"]) {
      expect(f.getByRole("button", { name: fonte })).toBeTruthy();
    }
  });

  it("escolher uma conta ou uma fonte que entretanto deixou de existir recusa e não grava", async () => {
    carregar();
    await act(async () =>
      useCfgStore.setState({
        cfg: { ...cfgContaTvdeEscrita(), contasCartoes: ["conta-azul"], fontesReceita: ["TVDE"] },
      }),
    );
    expect(await escolherContaDestino("A", "cartao-verde")).toEqual({
      estado: "invalido",
      erro: "Esta conta já não existe.",
    });
    expect(await escolherFonte("A", "Extra")).toEqual({
      estado: "invalido",
      erro: "Esta fonte já não existe.",
    });
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("a conta e a fonte pedem a configuração carregada; sem ela, os valores não sincronizaram", async () => {
    carregar();
    useCfgStore.setState({ carregado: false });
    expect(await escolherContaDestino("A", "conta-azul")).toEqual({
      estado: "invalido",
      erro: MSG_SEM_SINCRONIZAR,
    });
    expect(await escolherFonte("A", "TVDE")).toEqual({
      estado: "invalido",
      erro: MSG_SEM_SINCRONIZAR,
    });
    expect(mockPacotes).toEqual([]);
  });

  it("sem contas configuradas só há a frase, sem seletor", async () => {
    carregar({}, { contasCartoes: [] });
    await render(<EcraTvde />);
    await irParaExtras();
    expect(screen.getByText(/Configure suas contas em Definições/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Conta destino da receita, / })).toBeNull();
  });

  it("a Seg. Social: o campo só se esvazia quando o pedido seguiu; o mês é o de hoje", async () => {
    carregar();
    await render(<EcraTvde />);
    await irParaExtras();
    expect(
      screen.getByRole("button", { name: new RegExp(rotuloMes("2026-07"), "i") }),
    ).toBeTruthy();
    // Vazio recusa e o toast diz porquê.
    await fireEvent.press(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Escreva o valor."));
    await digitar("Valor da Segurança Social", "15000");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await waitFor(() => expect(campo("Valor da Segurança Social").props.value).toBe(""));
  });

  it("a despesa: o campo e a descrição só se esvaziam quando o pedido seguiu", async () => {
    carregar();
    await render(<EcraTvde />);
    await irParaExtras();
    await digitar("Quanto?", "1250");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Descrição obrigatória."));
    expect(campo("Quanto?").props.value).toBe("12,50");
    await fireEvent.changeText(campo("Descrição"), "Pneus");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await waitFor(() => expect(campo("Descrição").props.value).toBe(""));
    expect(campo("Quanto?").props.value).toBe("0,00");
  });

  it("dois toques seguidos em «Registar» gravam uma despesa só", async () => {
    carregar();
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    await render(<EcraTvde />);
    await irParaExtras();
    await digitar("Quanto?", "1250");
    await fireEvent.changeText(campo("Descrição"), "Pneus");
    const botao = screen.getByRole("button", { name: "Registar" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    await act(async () => responder());
    expect(mockPacotes).toHaveLength(1);
  });

  it("uma despesa que outro aparelho apagou durante a pergunta diz «já não existe» e não grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => {
      useTvdeStore.setState({ dados: { ...useTvdeStore.getState().dados, despesas: [] } });
      return true;
    });
    await render(<EcraTvde />);
    await irParaExtras();
    await fireEvent.press(screen.getByRole("button", { name: "Apagar Lavagem" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Esta despesa já não existe."));
    expect(mockPacotes).toEqual([]);
  });

  it("cancelar a pergunta de apagar uma despesa não grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => false);
    await render(<EcraTvde />);
    await irParaExtras();
    await fireEvent.press(screen.getByRole("button", { name: "Apagar Lavagem" }));
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledWith("Apagar Lavagem?", undefined));
    expect(mockPacotes).toEqual([]);
  });

  it("no modo discreto o valor que se escreve mostra-se e a lista esconde os euros", async () => {
    carregar({}, { modoDiscreto: true });
    await render(<EcraTvde />);
    await irParaExtras();
    await digitar("Quanto?", "1250");
    expect(campo("Quanto?").props.value).toBe("12,50");
    expect(within(screen.getByTestId("tvde-despesas-lista")).queryByText(/€/)).toBeNull();
  });
});

describe("a receita nas finanças só se oferece no menu da linha (P8f)", () => {
  it("a semana registada (17) oferece Desfazer lançamento e a 16 oferece Registar receita; a folha de editar não oferece nenhuma", async () => {
    carregar();
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByLabelText(/^Semana 17 · /));
    expect(screen.getByText("Desfazer lançamento")).toBeTruthy();
    expect(screen.queryByText("Registar receita")).toBeNull();
    await fireEvent.press(folha(TITULO(17)).getByRole("button", { name: "Editar" }));
    expect(screen.queryByText(/Registar receita|Desfazer lançamento/)).toBeNull();
  });
});
