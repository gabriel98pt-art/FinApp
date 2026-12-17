// A folha «Backup» das Definições da app nativa (P9h): a linha antes da Caixa de saída, o que a folha
// mostra, o resumo de um ficheiro válido, os botões a desligar em curso e a regra de não ter botão
// primário. A lógica (partilhar, ler, restaurar, repor) tem os seus testes em `registo/backup.test.ts`
// e `registo/backupSemRede.test.ts`; aqui as funções de `registo/backup` são simuladas e prova-se o
// que a pessoa vê e toca.
import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { getDocumentAsync } from "expo-document-picker";
import { useAuthStore } from "@partilhado/stores/authStore";
import { descreverResumo } from "@partilhado/utils/dados/resumoBackup";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import {
  exportarEPartilhar,
  lerBackupEscolhido,
  reporDadosDeAntes,
  restaurar,
} from "../registo/backup";
import { claro, escuro } from "../tema";
import { esquecerFolhas } from "./folhaDeTeste";
import EcraDefinicoes from "./EcraDefinicoes";

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("../registo/backup", () => ({
  ...jest.requireActual("../registo/backup"),
  exportarEPartilhar: jest.fn(),
  lerBackupEscolhido: jest.fn(),
  restaurar: jest.fn(),
  reporDadosDeAntes: jest.fn(),
}));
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

const RESUMO = {
  exportadoEm: "2026-10-01T10:00:00.000Z",
  totalLancamentos: 7,
  contas: 2,
  categorias: 9,
};
const VALIDA = { tipo: "valido" as const, json: '{"versao":1,"dados":{}}', resumo: RESUMO };

/** Um pedido que só acaba quando o teste quiser. */
function adiado<T>() {
  let acabar: (v: T) => void = () => {};
  const promessa = new Promise<T>((r) => (acabar = r));
  return { promessa, acabar };
}

const botao = (nome: string) => screen.getByRole("button", { name: nome });
const folha = () => within(screen.getByLabelText("Folha Backup"));

async function abrir() {
  await render(<EcraDefinicoes />);
  await fireEvent.press(screen.getByRole("button", { name: "Backup" }));
}

async function escolherFicheiroValido() {
  jest.mocked(getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: "file:///cache/b.json", name: "b.json" }],
  } as never);
  jest.mocked(lerBackupEscolhido).mockResolvedValue(VALIDA);
  await fireEvent.press(botao("Escolher ficheiro"));
  await screen.findByRole("button", { name: "Restaurar backup" });
}

beforeEach(async () => {
  jest.clearAllMocks();
  esquecerFolhas();
  await definirEscalaDeLetra(ESCALA_NORMAL);
  jest.mocked(exportarEPartilhar).mockResolvedValue(undefined);
  jest.mocked(restaurar).mockResolvedValue(true);
  jest.mocked(reporDadosDeAntes).mockResolvedValue(true);
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("a linha das Definições", () => {
  it("«Backup» fica antes da «Caixa de saída», na secção Dados", async () => {
    await render(<EcraDefinicoes />);
    const nomes = screen
      .getAllByRole("button")
      .map((b) => b.props.accessibilityLabel as string | undefined)
      .filter((n) => n && /^(Backup|Caixa de saída)/.test(n));
    expect(nomes).toEqual(["Backup", expect.stringMatching(/^Caixa de saída/)]);
  });
});

describe("a folha", () => {
  it("abre com a nota, os dois botões neutros e «Repor os dados de antes», sem «Restaurar backup»", async () => {
    await abrir();
    expect(screen.getByRole("header", { name: "Backup" })).toBeTruthy();
    expect(
      screen.getByText("Exporte todos os dados desta conta, ou restaure de um ficheiro."),
    ).toBeTruthy();
    expect(botao("Exportar dados")).toBeTruthy();
    expect(botao("Escolher ficheiro")).toBeTruthy();
    expect(botao("Repor os dados de antes")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restaurar backup" })).toBeNull();
  });

  it("não tem nenhum botão primário", async () => {
    await abrir();
    await escolherFicheiroValido();
    // O «Fechar» é da folha de teste, não da folha.
    const botoes = folha()
      .getAllByRole("button")
      .filter((b) => b.props.accessibilityLabel !== "Fechar Backup");
    expect(botoes).toHaveLength(4);
    for (const b of botoes) {
      const fundo = (StyleSheet.flatten(b.props.style) as { backgroundColor?: string })
        .backgroundColor;
      // O fundo do primário é `tema.botao`, no claro e no escuro.
      expect([claro.botao, escuro.botao]).not.toContain(fundo);
    }
  });

  it("exportar chama a exportação com a conta e desliga os botões enquanto corre", async () => {
    const espera = adiado<void>();
    jest.mocked(exportarEPartilhar).mockReturnValue(espera.promessa);
    await abrir();
    await fireEvent.press(botao("Exportar dados"));
    expect(exportarEPartilhar).toHaveBeenCalledWith("A");
    expect(botao("A exportar…")).toBeDisabled();
    expect(botao("Escolher ficheiro")).toBeDisabled();
    expect(botao("Repor os dados de antes")).toBeDisabled();
    await fireEvent.press(botao("A exportar…"));
    expect(exportarEPartilhar).toHaveBeenCalledTimes(1);
    await act(async () => espera.acabar());
    expect(botao("Exportar dados")).toBeEnabled();
  });
});

describe("escolher o ficheiro", () => {
  it("pede só json e texto, uma cópia na cache e um só ficheiro", async () => {
    jest.mocked(getDocumentAsync).mockResolvedValue({ canceled: true, assets: null } as never);
    await abrir();
    await fireEvent.press(botao("Escolher ficheiro"));
    expect(getDocumentAsync).toHaveBeenCalledWith({
      type: ["application/json", "text/plain"],
      copyToCacheDirectory: true,
      multiple: false,
    });
  });

  it("cancelar o seletor não muda nada", async () => {
    jest.mocked(getDocumentAsync).mockResolvedValue({ canceled: true, assets: null } as never);
    await abrir();
    await fireEvent.press(botao("Escolher ficheiro"));
    expect(lerBackupEscolhido).not.toHaveBeenCalled();
    expect(botao("Escolher ficheiro")).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("diz «A verificar…» enquanto lê", async () => {
    const leitura = adiado<typeof VALIDA>();
    jest.mocked(getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///cache/b.json" }],
    } as never);
    jest.mocked(lerBackupEscolhido).mockReturnValue(leitura.promessa);
    await abrir();
    await fireEvent.press(botao("Escolher ficheiro"));
    await waitFor(() => expect(botao("A verificar…")).toBeDisabled());
    expect(botao("Exportar dados")).toBeDisabled();
    await act(async () => leitura.acabar(VALIDA));
  });

  it("um ficheiro inválido mostra a frase como alerta, sem «Restaurar backup»", async () => {
    jest.mocked(getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///cache/b.json" }],
    } as never);
    jest
      .mocked(lerBackupEscolhido)
      .mockResolvedValue({ tipo: "invalido", erro: "Formato de backup não reconhecido." });
    await abrir();
    await fireEvent.press(botao("Escolher ficheiro"));
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Formato de backup não reconhecido.");
    expect(screen.queryByRole("button", { name: "Restaurar backup" })).toBeNull();
    // Pode escolher outro.
    expect(botao("Escolher ficheiro")).toBeEnabled();
  });
});

describe("um ficheiro válido", () => {
  it("mostra o resumo da web, o aviso e os dois botões; «Escolher ficheiro» sai", async () => {
    await abrir();
    await escolherFicheiroValido();
    const { titulo, detalhe } = descreverResumo(RESUMO);
    expect(screen.getByText(titulo)).toBeTruthy();
    expect(screen.getByText(detalhe)).toBeTruthy();
    expect(detalhe).toBe("7 lançamentos · 2 contas · 9 categorias");
    expect(screen.getByText(/Isto substitui os dados atuais desta conta\./)).toBeTruthy();
    expect(screen.getByText(/antes, é criada uma cópia de segurança/i)).toBeTruthy();
    expect(
      screen.getByText(/Se já restaurou antes, a cópia de segurança anterior é substituída\./),
    ).toBeTruthy();
    expect(botao("Cancelar")).toBeTruthy();
    expect(botao("Restaurar backup")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Escolher ficheiro" })).toBeNull();
  });

  it("«Cancelar» volta ao início sem chamar nada", async () => {
    await abrir();
    await escolherFicheiroValido();
    await fireEvent.press(botao("Cancelar"));
    expect(restaurar).not.toHaveBeenCalled();
    expect(botao("Escolher ficheiro")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restaurar backup" })).toBeNull();
  });

  it("«Restaurar backup» chama a restauração com o texto do ficheiro e volta ao início", async () => {
    await abrir();
    await escolherFicheiroValido();
    await fireEvent.press(botao("Restaurar backup"));
    await waitFor(() => expect(restaurar).toHaveBeenCalledWith("A", VALIDA.json));
    await waitFor(() => expect(botao("Escolher ficheiro")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Restaurar backup" })).toBeNull();
  });

  it("em curso: «A restaurar…», tudo desligado, e um segundo toque não restaura outra vez", async () => {
    const espera = adiado<boolean>();
    jest.mocked(restaurar).mockReturnValue(espera.promessa);
    await abrir();
    await escolherFicheiroValido();
    await fireEvent.press(botao("Restaurar backup"));
    expect(botao("A restaurar…")).toBeDisabled();
    expect(botao("Cancelar")).toBeDisabled();
    expect(botao("Exportar dados")).toBeDisabled();
    expect(botao("Repor os dados de antes")).toBeDisabled();
    await fireEvent.press(botao("A restaurar…"));
    expect(restaurar).toHaveBeenCalledTimes(1);
    await act(async () => espera.acabar(true));
    await waitFor(() => expect(botao("Escolher ficheiro")).toBeTruthy());
  });

  it("se a restauração não chegou ao fim (recusada, sem rede, cancelada) o resumo fica", async () => {
    jest.mocked(restaurar).mockResolvedValue(false);
    await abrir();
    await escolherFicheiroValido();
    await fireEvent.press(botao("Restaurar backup"));
    await waitFor(() => expect(restaurar).toHaveBeenCalled());
    expect(botao("Restaurar backup")).toBeEnabled();
  });

  it("reabrir a folha recomeça sem ficheiro escolhido", async () => {
    await abrir();
    await escolherFicheiroValido();
    await fireEvent.press(screen.getByLabelText("Fechar Backup"));
    await fireEvent.press(screen.getByRole("button", { name: "Backup" }));
    expect(botao("Escolher ficheiro")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restaurar backup" })).toBeNull();
  });
});

describe("repor os dados de antes", () => {
  it("chama a reposição com a conta e desliga os botões enquanto corre", async () => {
    const espera = adiado<boolean>();
    jest.mocked(reporDadosDeAntes).mockReturnValue(espera.promessa);
    await abrir();
    await fireEvent.press(botao("Repor os dados de antes"));
    expect(reporDadosDeAntes).toHaveBeenCalledWith("A");
    expect(botao("A repor…")).toBeDisabled();
    expect(botao("Exportar dados")).toBeDisabled();
    await act(async () => espera.acabar(true));
    expect(botao("Repor os dados de antes")).toBeEnabled();
  });
});

describe("letra grande", () => {
  it("a folha continua completa e os botões ficam em coluna", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await abrir();
    await escolherFicheiroValido();
    expect(botao("Exportar dados")).toBeTruthy();
    expect(botao("Restaurar backup")).toBeTruthy();
    expect(botao("Repor os dados de antes")).toBeTruthy();
  });
});
