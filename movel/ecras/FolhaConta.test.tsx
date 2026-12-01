// «Minha conta» na app nativa (P9g): foto, nome, e-mail, «Trocar senha», «Sair» e «Apagar a conta»
// (P9i). O que a pessoa vê e toca, ligado a `BotaoPerfil` para provar a ordem das folhas (a «Minha
// conta» sai antes de abrir a da senha, a de apagar a conta ou a pergunta de sair). Só o ponto de escrita, a rede, a galeria e o login são simulados;
// os registos (`registarConta`, `acoesConta`) correm a sério.
import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { auth } from "@partilhado/services/firebase";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import BotaoPerfil, { abrirMinhaConta, FolhasDaConta } from "../componentes/BotaoPerfil";
import { ErroDeFoto, escolherEReduzirFoto, MSG_IMAGEM_PESADA } from "../registo/reduzirFoto";
import { esquecerFolhas, instantaneos } from "./folhaDeTeste";

const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ";

const mockPacotes: Record<string, unknown>[] = [];
const mockRede = { erro: null as Error | null };
// Segura a gravação até o teste a largar (para ver a folha enquanto o pedido está em curso).
const mockSegurar = { espera: null as Promise<void> | null };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {
    if (mockRede.erro) throw mockRede.erro;
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub = "") => {
    mockPacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
    );
    return mockSegurar.espera ?? Promise.resolve();
  }),
  estaLigado: () => true,
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/authService", () => ({
  sair: jest.fn(async () => {}),
  observarSessao: () => () => {},
  alterarSenha: jest.fn(async () => {}),
  mensagemDeErroAuth: () => "Não foi possível concluir. Tente de novo.",
  mensagemDeErroSenhaAtual: () => "A senha atual está incorreta.",
  SENHA_MINIMA: 8,
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: 0, quarentena: [] }),
}));
jest.mock("../registo/reduzirFoto", () => ({
  ...jest.requireActual("../registo/reduzirFoto"),
  escolherEReduzirFoto: jest.fn(),
}));
const mockConfirmar = jest.fn<Promise<boolean>, [string, unknown?]>(async () => true);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (m: string, a?: unknown) => mockConfirmar(m, a),
}));
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

function carregar(nome = "Ana", foto = "") {
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome, foto }, carregado: true, erro: false });
}

async function abrir() {
  await render(
    <>
      <BotaoPerfil />
      <FolhasDaConta />
    </>,
  );
  await act(async () => abrirMinhaConta());
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockRede.erro = null;
  mockSegurar.espera = null;
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
  carregar();
});

const botao = (nome: string) => screen.getByRole("button", { name: nome });

describe("Minha conta: a vista", () => {
  it("sem foto: «Escolher foto», sem «Apagar foto»; mostra o e-mail só de leitura", async () => {
    await abrir();
    expect(botao("Escolher foto")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apagar foto" })).toBeNull();
    expect(screen.getByText("ana@exemplo.pt")).toBeTruthy();
    expect(screen.getByText("E-mail")).toBeTruthy();
  });

  it("com foto: «Trocar foto» e «Apagar foto»", async () => {
    carregar("Ana", JPEG);
    await abrir();
    expect(botao("Trocar foto")).toBeTruthy();
    expect(botao("Apagar foto")).toBeTruthy();
  });

  it("o campo do nome tem o aspeto do da web", async () => {
    await abrir();
    const campo = screen.getByLabelText("Nome (opcional)");
    expect(campo.props.maxLength).toBe(40);
    expect(campo.props.placeholder).toBe("Como quer ser chamado");
    expect(campo.props.autoComplete).toBe("name");
    expect(campo.props.value).toBe("Ana");
  });

  it("«Apagar a conta» é o último botão, a vermelho como «Apagar foto» e diferente do «Sair»", async () => {
    carregar("Ana", JPEG);
    await abrir();
    const fundo = (nome: string) =>
      (StyleSheet.flatten(botao(nome).props.style) as { backgroundColor?: string }).backgroundColor;
    expect(fundo("Apagar a conta")).toBe(fundo("Apagar foto"));
    expect(fundo("Apagar a conta")).not.toBe(fundo("Sair"));
    const botoes = within(screen.getByLabelText("Folha Minha conta")).getAllByRole("button");
    expect(botoes.at(-1)).toBe(botao("Apagar a conta"));
  });
});

describe("Minha conta: o nome", () => {
  it("«Guardar» está desligado sem mudanças, e também se só mudam os espaços", async () => {
    await abrir();
    expect(botao("Guardar")).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Nome (opcional)"), "  Ana  ");
    expect(botao("Guardar")).toBeDisabled();
    await fireEvent.press(botao("Guardar"));
    expect(mockPacotes).toHaveLength(0);
  });

  it("escrever um nome liga o botão; guardar grava UM valor limpo e limpa o campo", async () => {
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome (opcional)"), "  Ana    Silva ");
    expect(botao("Guardar")).toBeEnabled();
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/nome": "Ana Silva" }]));
    expect(mostrarToast).toHaveBeenCalledWith("Nome guardado");
    expect(screen.getByLabelText("Nome (opcional)").props.value).toBe("Ana Silva");
  });

  it("enquanto o nome grava, «Guardar» mostra que está a trabalhar e não aceita outro toque", async () => {
    let largar = () => {};
    mockSegurar.espera = new Promise<void>((r) => (largar = r));
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome (opcional)"), "Bia");
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(botao("Guardar").props.accessibilityState.busy).toBe(true));
    await fireEvent.press(botao("Guardar"));
    expect(mockPacotes).toHaveLength(1);
    await act(async () => largar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Nome guardado"));
  });

  it("apagar o nome (campo vazio) grava vazio", async () => {
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome (opcional)"), "");
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/nome": "" }]));
  });

  it("com a configuração por carregar, diz-o e o campo fica para corrigir", async () => {
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome (opcional)"), "Beatriz");
    useCfgStore.setState({ carregado: false });
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalled());
    expect(mockPacotes).toHaveLength(0);
    expect(screen.getByLabelText("Nome (opcional)").props.value).toBe("Beatriz");
  });

  it("cada abertura recomeça com o nome guardado", async () => {
    await abrir();
    await fireEvent.changeText(screen.getByLabelText("Nome (opcional)"), "Beatriz");
    await fireEvent.press(screen.getByLabelText("Fechar Minha conta"));
    await act(async () => abrirMinhaConta());
    expect(screen.getByLabelText("Nome (opcional)").props.value).toBe("Ana");
  });
});

describe("Minha conta: a foto", () => {
  it("escolher: pede rede, abre a galeria e grava `foto` como um valor", async () => {
    jest.mocked(escolherEReduzirFoto).mockResolvedValue(JPEG);
    await abrir();
    await fireEvent.press(botao("Escolher foto"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/foto": JPEG }]));
    expect(escolherEReduzirFoto).toHaveBeenCalledWith("A");
    expect(mostrarToast).toHaveBeenCalledWith("Foto guardada");
  });

  it("sem rede: a frase, a galeria NEM abre e nada se grava", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await fireEvent.press(botao("Escolher foto"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(escolherEReduzirFoto).not.toHaveBeenCalled();
    expect(mockPacotes).toHaveLength(0);
  });

  it("cancelar a galeria não grava nem avisa", async () => {
    jest.mocked(escolherEReduzirFoto).mockResolvedValue(null);
    await abrir();
    await fireEvent.press(botao("Escolher foto"));
    await waitFor(() => expect(escolherEReduzirFoto).toHaveBeenCalled());
    expect(mockPacotes).toHaveLength(0);
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("uma foto que não se consegue reduzir mostra a frase e não grava", async () => {
    jest.mocked(escolherEReduzirFoto).mockRejectedValue(new ErroDeFoto(MSG_IMAGEM_PESADA));
    await abrir();
    await fireEvent.press(botao("Escolher foto"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_IMAGEM_PESADA));
    expect(mockPacotes).toHaveLength(0);
  });

  it("enquanto reduz: «A processar…», desligado, e um segundo toque não abre outra galeria", async () => {
    let terminar: (u: string | null) => void = () => {};
    jest
      .mocked(escolherEReduzirFoto)
      .mockImplementation(() => new Promise<string | null>((r) => (terminar = r)));
    await abrir();
    await fireEvent.press(botao("Escolher foto"));
    expect(botao("A processar…")).toBeDisabled();
    await fireEvent.press(botao("A processar…"));
    expect(escolherEReduzirFoto).toHaveBeenCalledTimes(1);
    await act(async () => terminar(null));
    expect(botao("Escolher foto")).toBeEnabled();
  });

  it("enquanto a foto nova reduz, «Apagar foto» está desligado (não anula o apagar)", async () => {
    carregar("Ana", JPEG);
    let terminar: (u: string | null) => void = () => {};
    jest
      .mocked(escolherEReduzirFoto)
      .mockImplementation(() => new Promise<string | null>((r) => (terminar = r)));
    await abrir();
    await fireEvent.press(botao("Trocar foto"));
    expect(botao("Apagar foto")).toBeDisabled();
    await fireEvent.press(botao("Apagar foto"));
    expect(mockPacotes).toHaveLength(0);
    await act(async () => terminar(null));
    expect(botao("Apagar foto")).toBeEnabled();
  });

  it("enquanto a foto se apaga, a escolha da foto está desligada", async () => {
    carregar("Ana", JPEG);
    let largar: () => void = () => {};
    mockSegurar.espera = new Promise<void>((r) => (largar = r));
    await abrir();
    await fireEvent.press(botao("Apagar foto"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/foto": "" }]));
    // Só o botão que trabalha diz «A processar…»; «Trocar foto» só fica desligado.
    expect(screen.queryByRole("button", { name: "A processar…" })).toBeNull();
    expect(botao("Trocar foto")).toBeDisabled();
    await fireEvent.press(botao("Trocar foto"));
    expect(escolherEReduzirFoto).not.toHaveBeenCalled();
    await act(async () => largar());
    await waitFor(() => expect(botao("Trocar foto")).toBeEnabled());
  });

  it('apagar: sem pergunta, sem rede, grava `foto: ""`', async () => {
    carregar("Ana", JPEG);
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await fireEvent.press(botao("Apagar foto"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/foto": "" }]));
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(mostrarToast).toHaveBeenCalledWith("Foto apagada");
  });
});

describe("Minha conta: as outras folhas", () => {
  it("«Trocar senha» fecha a «Minha conta» e só abre a da senha depois de ela sair", async () => {
    await abrir();
    await fireEvent.press(botao("Trocar senha"));
    expect(screen.queryByLabelText("Folha Trocar senha")).toBeTruthy();
    // Nunca duas ao mesmo tempo: a nativa pisava-se a meio da saída.
    expect(instantaneos.slice(3)).toEqual([["Minha conta"], [], ["Trocar senha"]]);
    expect(screen.queryByLabelText("Folha Minha conta")).toBeNull();
  });

  it("sem senha (só Apple ou Google) não há «Trocar senha»; com senha há", async () => {
    const sessao = auth as { currentUser: unknown };
    const antes = sessao.currentUser;
    try {
      sessao.currentUser = { uid: "A", providerData: [{ providerId: "apple.com" }] };
      await abrir();
      expect(screen.queryByRole("button", { name: "Trocar senha" })).toBeNull();
      expect(botao("Sair")).toBeTruthy();
      expect(botao("Apagar a conta")).toBeTruthy();
      sessao.currentUser = {
        uid: "A",
        providerData: [{ providerId: "google.com" }, { providerId: "password" }],
      };
      await abrir();
      expect(botao("Trocar senha")).toBeTruthy();
    } finally {
      sessao.currentUser = antes;
    }
  });

  it("«Apagar a conta» fecha a «Minha conta» e só abre a folha de apagar depois de ela sair", async () => {
    await abrir();
    await fireEvent.press(botao("Apagar a conta"));
    expect(screen.queryByLabelText("Folha Apagar a conta")).toBeTruthy();
    expect(instantaneos.slice(3)).toEqual([["Minha conta"], [], ["Apagar a conta"]]);
    expect(screen.queryByLabelText("Folha Minha conta")).toBeNull();
    // Só abrir a folha não pergunta nem apaga nada.
    expect(mockConfirmar).not.toHaveBeenCalled();
  });

  it("«Sair» continua igual: pergunta depois de a folha sair, e sai se confirmar", async () => {
    const { sair } = jest.requireMock("@partilhado/services/authService");
    await abrir();
    await fireEvent.press(botao("Sair"));
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
    expect(mockConfirmar).toHaveBeenCalledWith("Sair da conta?", { verbo: "Sair", perigo: false });
    expect(instantaneos.at(-1)).toEqual([]);
  });
});
