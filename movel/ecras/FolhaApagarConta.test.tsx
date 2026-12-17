// A folha «Apagar a conta» (P9i): a nota, o campo da senha, o botão a vermelho e a senha que não
// fica à espera. A lógica (alerta, limite de 15 s, frases) tem os seus testes em
// `registo/apagarConta.test.ts`; aqui `apagarContaNativa` é simulada e só se vê o que a folha faz.
import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useToastStore } from "@partilhado/stores/toastStore";
import { confirmacaoDaConta } from "../conta/entrarSocial";
import {
  apagarContaNativa,
  apagarContaNativaSocial,
  type ResultadoApagarConta,
} from "../registo/apagarConta";
import { esquecerConta } from "../sessao/contaAtiva";
import { claro, escuro } from "../tema";
import FolhaApagarConta from "./conta/FolhaApagarConta";

jest.mock("../registo/apagarConta", () => ({
  apagarContaNativa: jest.fn(),
  apagarContaNativaSocial: jest.fn(),
}));
jest.mock("../conta/entrarSocial", () => ({ confirmacaoDaConta: jest.fn(() => "senha") }));
const mockCaixa = { pendentes: 3, quarentena: [] as { id: string }[] };
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", ...mockCaixa }),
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

const SENHA = "SenhaSecreta!42";
const campo = () => screen.getByLabelText("Senha para apagar a conta");
const apagar = () => screen.getByRole("button", { name: /^(Apagar conta|A apagar…)$/ });
const fundo = (el: ReturnType<typeof apagar>) =>
  (StyleSheet.flatten(el.props.style) as { backgroundColor?: string }).backgroundColor;

beforeEach(() => {
  jest.clearAllMocks();
  mockCaixa.pendentes = 3;
  mockCaixa.quarentena = [];
  jest.mocked(apagarContaNativa).mockResolvedValue("recusado");
  jest.mocked(apagarContaNativaSocial).mockResolvedValue("recusado");
  jest.mocked(confirmacaoDaConta).mockReturnValue("senha");
  useToastStore.setState({ mensagem: "", visivel: false });
});

describe("FolhaApagarConta", () => {
  it("diz o que apaga e manda exportar o backup antes (sem prometer que o backup recupera)", async () => {
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    expect(
      screen.getByText(
        "Apaga a conta e todos os dados guardados nela, sem volta. Se quiser ficar com uma cópia, exporte o backup antes.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/nem o backup recupera/)).toBeNull();
  });

  it("o campo esconde a senha, diz ao sistema o que é e tem o nome para o leitor de ecrã", async () => {
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    expect(campo().props).toMatchObject({
      secureTextEntry: true,
      textContentType: "password",
      autoComplete: "current-password",
      autoCapitalize: "none",
    });
    expect(screen.getByText("Senha")).toBeTruthy();
  });

  it("só tem um botão, a vermelho, e nenhum primário; não pede mais nada para escrever", async () => {
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    const botoes = screen
      .getAllByRole("button")
      // O fechar da folha e o olho da senha não são ações da folha.
      .filter(
        (b) => !["Fechar Apagar a conta", "Mostrar senha"].includes(b.props.accessibilityLabel),
      );
    expect(botoes).toHaveLength(1);
    expect([claro.botao, escuro.botao]).not.toContain(fundo(apagar()));
    expect(screen.getAllByLabelText(/./).filter((n) => n.type === "TextInput")).toHaveLength(1);
  });

  it("toca e chama a lógica com a senha e os registos por enviar", async () => {
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    await fireEvent.changeText(campo(), SENHA);
    await fireEvent.press(apagar());
    await waitFor(() => expect(apagarContaNativa).toHaveBeenCalledWith(SENHA, 3));
  });

  it("conta também os recusados: 2 por enviar e 1 recusado dizem 3", async () => {
    mockCaixa.pendentes = 2;
    mockCaixa.quarentena = [{ id: "q1" }];
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    await fireEvent.changeText(campo(), SENHA);
    await fireEvent.press(apagar());
    await waitFor(() => expect(apagarContaNativa).toHaveBeenCalledWith(SENHA, 3));
  });

  it("em curso: «A apagar…», desligado, campo bloqueado; dois toques chamam uma vez", async () => {
    let terminar: (r: ResultadoApagarConta) => void = () => {};
    jest
      .mocked(apagarContaNativa)
      .mockImplementation(() => new Promise<ResultadoApagarConta>((r) => (terminar = r)));
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    await fireEvent.changeText(campo(), SENHA);
    await fireEvent.press(apagar());
    expect(screen.getByText("A apagar…")).toBeTruthy();
    expect(apagar()).toBeDisabled();
    expect(campo().props.editable).toBe(false);
    await fireEvent.press(apagar());
    expect(apagarContaNativa).toHaveBeenCalledTimes(1);
    await act(async () => terminar("recusado"));
    await waitFor(() => expect(apagar()).toBeEnabled());
  });

  it.each<ResultadoApagarConta>(["recusado", "semResposta", "feito"])(
    "depois de «%s» a senha limpa-se",
    async (resultado) => {
      jest.mocked(apagarContaNativa).mockResolvedValue(resultado);
      await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
      await fireEvent.changeText(campo(), SENHA);
      await fireEvent.press(apagar());
      await waitFor(() => expect(campo().props.value).toBe(""));
    },
  );

  it("alerta cancelado ou senha vazia («nada»): a senha fica para tentar outra vez", async () => {
    jest.mocked(apagarContaNativa).mockResolvedValue("nada");
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    await fireEvent.changeText(campo(), SENHA);
    await fireEvent.press(apagar());
    await waitFor(() => expect(apagar()).toBeEnabled());
    expect(campo().props.value).toBe(SENHA);
  });

  it("fechar e reabrir recomeça com o campo vazio", async () => {
    const { rerender } = await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    await fireEvent.changeText(campo(), SENHA);
    await rerender(<FolhaApagarConta aberta={false} aoFechar={() => {}} />);
    await rerender(<FolhaApagarConta aberta aoFechar={() => {}} />);
    expect(campo().props.value).toBe("");
  });

  it("com «feito» avisa que a conta foi apagada, sem a senha, e o aviso sobrevive à saída da sessão", async () => {
    jest.mocked(apagarContaNativa).mockResolvedValue("feito");
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    await fireEvent.changeText(campo(), SENHA);
    await fireEvent.press(apagar());
    await waitFor(() =>
      expect(useToastStore.getState()).toMatchObject({
        mensagem: "A conta e todos os dados foram apagados.",
        visivel: true,
      }),
    );
    expect(useToastStore.getState().mensagem).not.toContain(SENHA);
    // O que corre quando o Firebase termina a sessão não apaga o aviso.
    esquecerConta();
    expect(useToastStore.getState()).toMatchObject({
      mensagem: "A conta e todos os dados foram apagados.",
      visivel: true,
    });
  });

  it.each<ResultadoApagarConta>(["recusado", "semResposta", "nada"])(
    "com «%s» não há aviso de conta apagada",
    async (resultado) => {
      jest.mocked(apagarContaNativa).mockResolvedValue(resultado);
      await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
      await fireEvent.changeText(campo(), SENHA);
      await fireEvent.press(apagar());
      await waitFor(() => expect(apagarContaNativa).toHaveBeenCalled());
      await waitFor(() => expect(apagar()).toBeEnabled());
      expect(useToastStore.getState().mensagem).toBe("");
    },
  );
});

describe("FolhaApagarConta sem senha (entrou pela Apple ou pelo Google)", () => {
  it.each([
    ["apple", "Confirmar com a Apple"],
    ["google", "Confirmar com o Google"],
  ] as const)("%s: sem campo de senha, um só botão a vermelho «%s»", async (fornecedor, rotulo) => {
    jest.mocked(confirmacaoDaConta).mockReturnValue(fornecedor);
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    expect(screen.queryByLabelText("Senha para apagar a conta")).toBeNull();
    const botao = screen.getByRole("button", { name: rotulo });
    expect([claro.botao, escuro.botao]).not.toContain(fundo(botao));
    await fireEvent.press(botao);
    await waitFor(() => expect(apagarContaNativaSocial).toHaveBeenCalledWith(fornecedor, 3));
    expect(apagarContaNativa).not.toHaveBeenCalled();
  });

  it("em curso mostra «A apagar…» e desliga; com «feito» avisa que a conta foi apagada", async () => {
    jest.mocked(confirmacaoDaConta).mockReturnValue("apple");
    let terminar: (r: ResultadoApagarConta) => void = () => {};
    jest
      .mocked(apagarContaNativaSocial)
      .mockImplementation(() => new Promise<ResultadoApagarConta>((r) => (terminar = r)));
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar com a Apple" }));
    expect(apagar()).toBeDisabled();
    await act(async () => terminar("feito"));
    await waitFor(() =>
      expect(useToastStore.getState().mensagem).toBe("A conta e todos os dados foram apagados."),
    );
  });

  it("com senha (mesmo tendo também o Google) pede a senha como sempre", async () => {
    await render(<FolhaApagarConta aberta aoFechar={() => {}} />);
    expect(campo()).toBeTruthy();
    expect(screen.queryByText(/Confirmar com/)).toBeNull();
  });
});
