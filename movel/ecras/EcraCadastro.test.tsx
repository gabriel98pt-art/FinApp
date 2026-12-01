// O ecrã do cadastro do perfil: andar entre os passos, o Continuar e o Saltar por tipo de conta, o
// que a conta antiga já tem (bloqueado) e o Concluir. O patch e a gravação têm os seus testes em
// `registo/cadastroPerfil.test.ts`; aqui o Concluir é simulado.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { router } from "expo-router";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { comInstituicoes, instituicao } from "@partilhado/testes/instituicoes";
import type { ConfigConta } from "@partilhado/types";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { concluirCadastro } from "../registo/cadastroPerfil";
import { vibrarSucesso } from "../componentes/vibrar";
import { OPACIDADE_DESATIVADO } from "../componentes/base";
import EcraCadastro from "./EcraCadastro";

jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));
jest.mock("../componentes/vibrar", () => ({ vibrarSucesso: jest.fn(), vibrarSelecao: jest.fn() }));
jest.mock("../registo/cadastroPerfil", () => ({
  ...jest.requireActual("../registo/cadastroPerfil"),
  concluirCadastro: jest.fn(async () => ({ estado: "pedido" })),
}));

function carregar(extra: Record<string, unknown>) {
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, ...extra } as ConfigConta,
    carregado: true,
    erro: false,
  });
}

const APOIO_FIXO_E_SUGESTOES =
  "O que já tem na conta aparece marcado e fixo. Ligue as sugestões que quiser juntar.";
const continuar = () => screen.getByRole("button", { name: "Continuar" });
const saltar = () => screen.queryByRole("button", { name: "Saltar" });
const desativado = (b: ReturnType<typeof continuar>) => b.props.accessibilityState?.disabled;

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("conta nova", () => {
  beforeEach(() => carregar({ cadastroConcluido: false }));

  it("anda pelos passos, com voltar e sem Saltar no 1, 2 e 4", async () => {
    await render(<EcraCadastro />);
    expect(screen.getByText("Qual é a sua moeda?")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Euro (€)" }).props.accessibilityState.checked).toBe(
      true,
    );
    expect(screen.queryByRole("button", { name: "Passo anterior" })).toBeNull();
    expect(saltar()).toBeNull();
    await fireEvent.press(continuar());

    expect(screen.getByText("O que costuma pagar?")).toBeTruthy();
    expect(screen.getByText("Passo 2 de 4")).toBeTruthy();
    expect(screen.getByText("Escolha o que usa. Pode mudar depois.")).toBeTruthy();
    expect(saltar()).toBeNull();
    expect(screen.queryByText("TVDE")).toBeNull();
    // Tudo desligado: sem nenhuma ligada não se continua.
    expect(desativado(continuar())).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Casa" }));
    expect(desativado(continuar())).toBe(false);

    await fireEvent.press(screen.getByRole("button", { name: "Passo anterior" }));
    expect(screen.getByText("Qual é a sua moeda?")).toBeTruthy();
    await fireEvent.press(continuar());
    await fireEvent.press(continuar());

    expect(screen.getByText("Onde está o seu dinheiro?")).toBeTruthy();
    expect(saltar()).not.toBeNull();
    await fireEvent.press(saltar()!);

    expect(screen.getByText("De onde vem o seu dinheiro?")).toBeTruthy();
    expect(saltar()).toBeNull();
    expect(screen.queryByText("TVDE")).toBeNull();
    const concluir = screen.getByRole("button", { name: "Concluir" });
    expect(desativado(concluir)).toBe(true);
  });

  it("acrescenta uma categoria nova, que entra ligada, e recusa o nome proibido", async () => {
    await render(<EcraCadastro />);
    await fireEvent.press(continuar());
    const campo = screen.getByLabelText("Nova categoria");
    await fireEvent.changeText(campo, "Gato");
    await fireEvent(campo, "submitEditing");
    expect(screen.getByRole("button", { name: "Gato" }).props.accessibilityState.selected).toBe(
      true,
    );
    await fireEvent.changeText(campo, "a/b");
    await fireEvent.press(screen.getByRole("button", { name: "Adicionar" }));
    expect(screen.getByText("O nome não pode ter . # $ [ ] nem barra.")).toBeTruthy();
  });

  it("cartão ligado sem nome não continua; dia fora de 1 a 31 avisa", async () => {
    await render(<EcraCadastro />);
    await fireEvent.press(continuar());
    await fireEvent.press(screen.getByRole("button", { name: "Casa" }));
    await fireEvent.press(continuar());
    await fireEvent.press(screen.getByRole("switch", { name: "Tenho cartão de crédito" }));
    expect(desativado(continuar())).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Nome do cartão"), "Visa");
    await fireEvent.changeText(screen.getByLabelText("Dia em que a fatura fecha"), "32");
    await fireEvent.press(continuar());
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Onde está o seu dinheiro?")).toBeTruthy();
  });

  it("Concluir grava as escolhas, vibra e vai para o Início", async () => {
    await render(<EcraCadastro />);
    await fireEvent.press(screen.getByRole("radio", { name: "Real (R$)" }));
    await fireEvent.press(continuar());
    await fireEvent.press(screen.getByRole("button", { name: "Casa" }));
    await fireEvent.press(continuar());
    await fireEvent.changeText(screen.getByLabelText("Nome da conta"), "Banco");
    await fireEvent.press(continuar());
    await fireEvent.press(screen.getByRole("button", { name: "Salário" }));
    await fireEvent.press(screen.getByRole("button", { name: "Concluir" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(concluirCadastro).toHaveBeenCalledWith(
      "A",
      {
        moeda: "BRL",
        categorias: ["Casa"],
        fontes: ["Salário"],
        conta: "Banco",
        cartao: null,
      },
      true,
    );
    expect(vibrarSucesso).toHaveBeenCalled();
  });

  it("sem rede mostra a frase, fica no passo e o Concluir continua ativo", async () => {
    jest.mocked(concluirCadastro).mockResolvedValueOnce({ estado: "recusado", erro: MSG_SEM_REDE });
    await render(<EcraCadastro />);
    await fireEvent.press(continuar());
    await fireEvent.press(screen.getByRole("button", { name: "Casa" }));
    await fireEvent.press(continuar());
    await fireEvent.press(continuar());
    await fireEvent.press(screen.getByRole("button", { name: "Salário" }));
    await fireEvent.press(screen.getByRole("button", { name: "Concluir" }));
    await waitFor(() => expect(screen.getByText(MSG_SEM_REDE)).toBeTruthy());
    expect(router.replace).not.toHaveBeenCalled();
    expect(desativado(screen.getByRole("button", { name: "Concluir" }))).toBe(false);
    expect(screen.getByRole("button", { name: "Salário" }).props.accessibilityState.selected).toBe(
      true,
    );
  });

  it("conta nova fica nova, mesmo que a conta mude a meio (as pílulas não mudam debaixo do dedo)", async () => {
    await render(<EcraCadastro />);
    await fireEvent.press(continuar());
    await act(async () =>
      useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, categoriasDespesa: ["Casa"] } }),
    );
    expect(screen.queryByRole("button", { name: "Casa, já existe" })).toBeNull();
    expect(screen.getByRole("button", { name: "Casa" }).props.accessibilityState.selected).toBe(
      false,
    );
  });
});

describe("conta antiga", () => {
  beforeEach(() =>
    carregar({ currency: "GBP", categoriasDespesa: ["Casa", "TVDE"], fontesReceita: ["TVDE"] }),
  );

  it("as contas que já existem ficam bloqueadas, esbatidas como um botão desativado", async () => {
    carregar(comInstituicoes(instituicao("Nubank", "credito")));
    await render(<EcraCadastro />);
    await fireEvent.press(continuar());
    await fireEvent.press(continuar());
    const linha = screen.getByLabelText("Nubank, já existe");
    expect(linha.props.accessibilityState).toEqual({ disabled: true });
    expect(StyleSheet.flatten(linha.props.style).opacity).toBe(OPACIDADE_DESATIVADO);
  });

  it("marca a moeda atual, mostra o que existe bloqueado e deixa saltar do passo 2 em diante", async () => {
    await render(<EcraCadastro />);
    expect(screen.getByRole("radio", { name: "Libra (£)" }).props.accessibilityState.checked).toBe(
      true,
    );
    expect(saltar()).toBeNull();
    await fireEvent.press(continuar());
    const existe = screen.getByRole("button", { name: "TVDE, já existe" });
    expect(existe.props.accessibilityState).toMatchObject({ disabled: true, selected: true });
    expect(screen.getByRole("button", { name: "Casa, já existe" })).toBeTruthy();
    expect(screen.getByText(APOIO_FIXO_E_SUGESTOES)).toBeTruthy();
    // Sem nada novo ligado continua-se na mesma.
    expect(desativado(continuar())).toBe(false);
    await fireEvent.press(saltar()!);
    expect(
      screen.getByText("As contas que já tem aparecem esmaecidas. Pode juntar mais."),
    ).toBeTruthy();
    await fireEvent.press(saltar()!);
    expect(screen.getByText(APOIO_FIXO_E_SUGESTOES)).toBeTruthy();
    expect(screen.getByRole("button", { name: "TVDE, já existe" })).toBeTruthy();
    await fireEvent.press(saltar()!);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(concluirCadastro).toHaveBeenCalledWith(
      "A",
      { moeda: "GBP", categorias: [], fontes: [], conta: "", cartao: null },
      false,
    );
  });
});
