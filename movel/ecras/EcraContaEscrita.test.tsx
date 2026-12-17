// «Minha conta» na app nativa (P9g, ecrã desde o lote A2): foto, nome, senha, «Sair» e «Apagar
// conta» (P9i). O que a pessoa toca no `EcraConta` e o que grava (o que ele mostra está em
// `EcraConta.test.tsx`). Só o ponto de escrita, a rede, a galeria e o login são simulados; os
// registos (`registarConta`, `acoesConta`) correm a sério.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { auth } from "@partilhado/services/firebase";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { ErroDeFoto, escolherEReduzirFoto, MSG_IMAGEM_PESADA } from "../registo/reduzirFoto";
import EcraConta from "./EcraConta";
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
jest.mock("../componentes/EcraSobreposto", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/PainelFlutuante", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

function carregar(nome = "Ana", foto = "") {
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome, foto }, carregado: true, erro: false });
}

async function abrir() {
  await render(<EcraConta />);
}

/** Abre a folha do nome pela linha «Nome». */
async function abrirNome() {
  await abrir();
  await fireEvent.press(screen.getByRole("button", { name: /^Nome,/ }));
}

/** Com foto, o avatar abre o menu; escolhe-se uma das ações. */
async function noMenuDaFoto(acao: string) {
  await fireEvent.press(botao("Alterar foto"));
  await fireEvent.press(botao(acao));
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
  it("sem foto: «Adicionar foto»; mostra o e-mail", async () => {
    await abrir();
    expect(botao("Adicionar foto")).toBeTruthy();
    expect(screen.getByText("ana@exemplo.pt")).toBeTruthy();
    expect(screen.getByText("E-mail")).toBeTruthy();
    // Com senha (o aparelho de teste não diz o contrário) o e-mail abre a folha «E-mail».
    expect(botao("E-mail, ana@exemplo.pt")).toBeTruthy();
  });

  it("com foto: «Alterar foto» abre o menu com «Escolher outra foto» e «Apagar foto»", async () => {
    carregar("Ana", JPEG);
    await abrir();
    expect(screen.queryByRole("button", { name: "Apagar foto" })).toBeNull();
    await fireEvent.press(botao("Alterar foto"));
    expect(botao("Escolher outra foto")).toBeTruthy();
    expect(botao("Apagar foto")).toBeTruthy();
  });

  it("o campo do nome (na folha) tem o aspeto do da web", async () => {
    await abrirNome();
    const campo = screen.getByLabelText("Nome");
    expect(campo.props.maxLength).toBe(40);
    expect(campo.props.placeholder).toBe("Como quer ser chamado");
    expect(campo.props.autoComplete).toBe("name");
    expect(campo.props.value).toBe("Ana");
  });
});

describe("Minha conta: o nome", () => {
  it("«Guardar» está desligado sem mudanças, e também se só mudam os espaços", async () => {
    await abrirNome();
    expect(botao("Guardar")).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "  Ana  ");
    expect(botao("Guardar")).toBeDisabled();
    await fireEvent.press(botao("Guardar"));
    expect(mockPacotes).toHaveLength(0);
  });

  it("escrever um nome liga o botão; guardar grava UM valor limpo e fecha a folha", async () => {
    await abrirNome();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "  Ana    Silva ");
    expect(botao("Guardar")).toBeEnabled();
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/nome": "Ana Silva" }]));
    expect(mostrarToast).toHaveBeenCalledWith("Nome guardado");
    expect(screen.queryByLabelText("Folha Nome")).toBeNull();
  });

  it("enquanto o nome grava, «Guardar» mostra que está a trabalhar e não aceita outro toque", async () => {
    let largar = () => {};
    mockSegurar.espera = new Promise<void>((r) => (largar = r));
    await abrirNome();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Bia");
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(botao("Guardar").props.accessibilityState.busy).toBe(true));
    await fireEvent.press(botao("Guardar"));
    expect(mockPacotes).toHaveLength(1);
    await act(async () => largar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Nome guardado"));
  });

  it("apagar o nome (campo vazio) grava vazio", async () => {
    await abrirNome();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "");
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/nome": "" }]));
  });

  it("com a configuração por carregar, a folha diz-o e o campo fica para corrigir", async () => {
    await abrirNome();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Beatriz");
    useCfgStore.setState({ carregado: false });
    await fireEvent.press(botao("Guardar"));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(mockPacotes).toHaveLength(0);
    expect(screen.getByLabelText("Nome").props.value).toBe("Beatriz");
  });

  it("cada abertura recomeça com o nome guardado", async () => {
    await abrirNome();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Beatriz");
    await fireEvent.press(screen.getByLabelText("Fechar Nome"));
    await fireEvent.press(screen.getByRole("button", { name: /^Nome,/ }));
    expect(screen.getByLabelText("Nome").props.value).toBe("Ana");
  });
});

describe("Minha conta: a foto", () => {
  it("sem foto abre logo a galeria: pede rede, reduz e grava `foto` como um valor", async () => {
    jest.mocked(escolherEReduzirFoto).mockResolvedValue(JPEG);
    await abrir();
    await fireEvent.press(botao("Adicionar foto"));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/foto": JPEG }]));
    expect(escolherEReduzirFoto).toHaveBeenCalledWith("A");
    expect(mostrarToast).toHaveBeenCalledWith("Foto guardada");
  });

  it("com foto, «Escolher outra foto» abre a galeria só depois de o menu sair", async () => {
    carregar("Ana", JPEG);
    jest.mocked(escolherEReduzirFoto).mockResolvedValue(null);
    await abrir();
    await fireEvent.press(botao("Alterar foto"));
    expect(escolherEReduzirFoto).not.toHaveBeenCalled();
    await fireEvent.press(botao("Escolher outra foto"));
    await waitFor(() => expect(escolherEReduzirFoto).toHaveBeenCalledTimes(1));
  });

  it("sem rede: a frase, a galeria NEM abre e nada se grava", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await fireEvent.press(botao("Adicionar foto"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(escolherEReduzirFoto).not.toHaveBeenCalled();
    expect(mockPacotes).toHaveLength(0);
  });

  it("cancelar a galeria não grava nem avisa", async () => {
    jest.mocked(escolherEReduzirFoto).mockResolvedValue(null);
    await abrir();
    await fireEvent.press(botao("Adicionar foto"));
    await waitFor(() => expect(escolherEReduzirFoto).toHaveBeenCalled());
    expect(mockPacotes).toHaveLength(0);
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("uma foto que não se consegue reduzir mostra a frase e não grava", async () => {
    jest.mocked(escolherEReduzirFoto).mockRejectedValue(new ErroDeFoto(MSG_IMAGEM_PESADA));
    await abrir();
    await fireEvent.press(botao("Adicionar foto"));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_IMAGEM_PESADA));
    expect(mockPacotes).toHaveLength(0);
  });

  it("enquanto reduz: «A processar…», desligado, e um segundo toque não abre outra galeria", async () => {
    let terminar: (u: string | null) => void = () => {};
    jest
      .mocked(escolherEReduzirFoto)
      .mockImplementation(() => new Promise<string | null>((r) => (terminar = r)));
    await abrir();
    await fireEvent.press(botao("Adicionar foto"));
    expect(botao("A processar…")).toBeDisabled();
    await fireEvent.press(botao("A processar…"));
    expect(escolherEReduzirFoto).toHaveBeenCalledTimes(1);
    await act(async () => terminar(null));
    expect(botao("Adicionar foto")).toBeEnabled();
  });

  it("enquanto a foto nova reduz, o botão está desligado e não abre o menu (não anula o apagar)", async () => {
    carregar("Ana", JPEG);
    let terminar: (u: string | null) => void = () => {};
    jest
      .mocked(escolherEReduzirFoto)
      .mockImplementation(() => new Promise<string | null>((r) => (terminar = r)));
    await abrir();
    await noMenuDaFoto("Escolher outra foto");
    expect(botao("A processar…")).toBeDisabled();
    await fireEvent.press(botao("A processar…"));
    expect(screen.queryByRole("button", { name: "Apagar foto" })).toBeNull();
    expect(mockPacotes).toHaveLength(0);
    await act(async () => terminar(null));
    expect(botao("Alterar foto")).toBeEnabled();
  });

  it("enquanto a foto se apaga, o botão da foto está desligado", async () => {
    carregar("Ana", JPEG);
    let largar: () => void = () => {};
    mockSegurar.espera = new Promise<void>((r) => (largar = r));
    await abrir();
    await noMenuDaFoto("Apagar foto");
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/foto": "" }]));
    expect(botao("A processar…")).toBeDisabled();
    await fireEvent.press(botao("A processar…"));
    expect(escolherEReduzirFoto).not.toHaveBeenCalled();
    await act(async () => largar());
    await waitFor(() => expect(botao("Alterar foto")).toBeEnabled());
  });

  it('apagar: sem pergunta, sem rede, grava `foto: ""`', async () => {
    carregar("Ana", JPEG);
    mockRede.erro = new Error(MSG_SEM_REDE);
    await abrir();
    await noMenuDaFoto("Apagar foto");
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/foto": "" }]));
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(mostrarToast).toHaveBeenCalledWith("Foto apagada");
  });
});

describe("Minha conta: as outras folhas", () => {
  it("«Senha» abre a folha da senha, e só ela", async () => {
    await abrir();
    await fireEvent.press(botao("Senha"));
    expect(screen.queryByLabelText("Folha Trocar senha")).toBeTruthy();
    // Um só nível de folha sobre o ecrã.
    expect(instantaneos.at(-1)).toEqual(["Trocar senha"]);
  });

  it("sem senha (só Apple ou Google) não há «Senha»; com senha há", async () => {
    const sessao = auth as { currentUser: unknown };
    const antes = sessao.currentUser;
    try {
      sessao.currentUser = { uid: "A", providerData: [{ providerId: "apple.com" }] };
      await abrir();
      expect(screen.queryByRole("button", { name: /^Senha/ })).toBeNull();
      expect(botao("Sair")).toBeTruthy();
      expect(botao("Apagar conta")).toBeTruthy();
      sessao.currentUser = {
        uid: "A",
        providerData: [{ providerId: "google.com" }, { providerId: "password" }],
      };
      await abrir();
      expect(botao("Senha")).toBeTruthy();
    } finally {
      sessao.currentUser = antes;
    }
  });

  it("«Apagar conta» abre a folha de apagar e não pergunta nem apaga nada", async () => {
    await abrir();
    await fireEvent.press(botao("Apagar conta"));
    expect(screen.queryByLabelText("Folha Apagar a conta")).toBeTruthy();
    expect(instantaneos.at(-1)).toEqual(["Apagar a conta"]);
    expect(mockConfirmar).not.toHaveBeenCalled();
  });

  it("«Sair» continua igual: pergunta e sai se confirmar, sem abrir folha nenhuma", async () => {
    const { sair } = jest.requireMock("@partilhado/services/authService");
    await abrir();
    await fireEvent.press(botao("Sair"));
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
    expect(mockConfirmar).toHaveBeenCalledWith("Sair da conta?", { verbo: "Sair", perigo: false });
    expect(instantaneos.at(-1)).toEqual([]);
  });
});
