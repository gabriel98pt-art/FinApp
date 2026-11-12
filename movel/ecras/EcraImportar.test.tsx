import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { getDocumentAsync } from "expo-document-picker";
import { registrarErro } from "@partilhado/services/erroService";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import {
  CASO_ANALISE,
  CASOS_IMPORTACAO,
  CASOS_SO_NATIVA,
  MSG_LINHAS_DEMAIS_CASOS,
  MSG_NENHUMA_LINHA_CASOS,
  bytesDoCaso,
  extratoComLinhas,
} from "@partilhado/testes/casosImportacao";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraImportar, { MSG_DOMINIO_COM_ERRO } from "./EcraImportar";

// ---- O ficheiro e o seletor são simulados: o jest não tem o sistema de ficheiros nem o iOS ------
// `mockFicheiros` guarda o que cada «cópia da cache» tem: os bytes e o tamanho que o sistema diria
// (pode ser maior que os bytes, para provar os limites sem alocar 10 MB).
const mockFicheiros = new Map<string, { bytes: Uint8Array; tamanho: number }>();
const mockApagados: string[] = [];
const mockLeituras: string[] = [];
let mockFalhaNaLeitura = false;
jest.mock("expo-file-system", () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get size() {
      return mockFicheiros.get(this.uri)?.tamanho ?? 0;
    }
    open() {
      const f = mockFicheiros.get(this.uri);
      return { readBytesSync: (n: number) => f?.bytes.slice(0, n), close: () => {} };
    }
    async bytes() {
      mockLeituras.push(this.uri);
      if (mockFalhaNaLeitura) throw new Error("falha em /cache/Extrato_Nome_Pessoal.csv");
      return mockFicheiros.get(this.uri)?.bytes;
    }
    delete() {
      mockApagados.push(this.uri);
    }
  },
}));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));

// Prova de que importar só lê: nenhuma gravação passa pela caixa de saída nem pelo servidor.
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));
const mockUpdate = jest.fn();
jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  update: (...a: unknown[]) => mockUpdate(...a),
  set: (...a: unknown[]) => mockUpdate(...a),
  remove: (...a: unknown[]) => mockUpdate(...a),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));

const picker = getDocumentAsync as jest.Mock;
const confirmar = confirmarAcao as jest.Mock;

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockFicheiros.clear();
  mockApagados.length = 0;
  mockLeituras.length = 0;
  mockFalhaNaLeitura = false;
  carregarContaExemplo();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  useImportacaoStore.getState().resetar();
});

/** Põe um ficheiro na «cache» e faz o seletor devolvê-lo. */
function escolhe(nome: string, bytes: Uint8Array, extra: { mime?: string; tamanho?: number } = {}) {
  const uri = `file:///cache/DocumentPicker/${nome}`;
  mockFicheiros.set(uri, { bytes, tamanho: extra.tamanho ?? bytes.length });
  picker.mockResolvedValue({
    canceled: false,
    assets: [
      { uri, name: nome, mimeType: "mime" in extra ? extra.mime : "text/csv", size: bytes.length },
    ],
  });
  return uri;
}

const ascii = (s: string) => new TextEncoder().encode(s);
const linhasDoRascunho = () => useImportacaoStore.getState().linhas;
const escolherFicheiro = async () =>
  fireEvent.press(await screen.findByRole("button", { name: "Escolher ficheiro" }));

describe("EcraImportar: os extratos fictícios dão as linhas escritas à mão", () => {
  for (const c of CASOS_IMPORTACAO) {
    it(c.nome, async () => {
      const uri = escolhe("extrato.csv", bytesDoCaso(c));
      await render(<EcraImportar />);
      await escolherFicheiro();
      if (c.esperado.length === 0) {
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_NENHUMA_LINHA_CASOS));
        expect(linhasDoRascunho()).toBeNull();
      } else {
        await waitFor(() => expect(linhasDoRascunho()).not.toBeNull());
        expect(
          linhasDoRascunho()?.map(({ data, descricao, valor }) => ({ data, descricao, valor })),
        ).toEqual(c.esperado);
        expect(
          screen.getByText(
            c.esperado.length === 1
              ? "1 linha analisada"
              : `${c.esperado.length} linhas analisadas`,
          ),
        ).toBeTruthy();
      }
      // A cópia da cache apaga-se sempre.
      expect(mockApagados).toEqual([uri]);
    });
  }

  it("colar o texto dá o mesmo que escolher o ficheiro", async () => {
    const c = CASOS_IMPORTACAO[0];
    await render(<EcraImportar />);
    await fireEvent.changeText(screen.getByLabelText("Texto do extrato"), c.texto ?? "");
    await fireEvent.press(screen.getByRole("button", { name: "Analisar" }));
    expect(
      linhasDoRascunho()?.map(({ data, descricao, valor }) => ({ data, descricao, valor })),
    ).toEqual(c.esperado);
  });

  it("«Analisar» está desligado sem texto", async () => {
    await render(<EcraImportar />);
    expect(screen.getByRole("button", { name: "Analisar" }).props.accessibilityState.disabled).toBe(
      true,
    );
  });
});

describe("EcraImportar: a análise contra a conta de exemplo", () => {
  const ESTADO = { atencao: "Atenção", duplicata: "Duplicata", novo: "Novo", pronto: "Pronto" };

  it(CASO_ANALISE.nome, async () => {
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() => expect(linhasDoRascunho()).not.toBeNull());
    const linhas = linhasDoRascunho() ?? [];
    CASO_ANALISE.linhas.forEach((esperada, i) => {
      expect(linhas[i]).toMatchObject({
        id: i,
        descricao: esperada.descricao,
        valor: esperada.valor,
        decisao: esperada.decisao,
        acao: esperada.acao,
        categoriaEscolhida: esperada.categoriaEscolhida,
        duplicata: { status: esperada.duplicataStatus },
      });
    });
    // O que o ecrã mostra: contadores, sugestão e estado de cada linha.
    for (const contador of CASO_ANALISE.contagem) expect(screen.getByText(contador)).toBeTruthy();
    for (const esperada of CASO_ANALISE.linhas) {
      const l = screen.getByLabelText(new RegExp(`^${esperada.descricao},`));
      expect(l.props.accessibilityLabel).toContain(esperada.sugestao);
      expect(l.props.accessibilityLabel).toContain(ESTADO[esperada.estado]);
      expect(screen.getByText(`${ESTADO[esperada.estado]} · ${esperada.detalhe}`)).toBeTruthy();
    }
  });

  it("mostra a data, a sugestão e o valor com sinal", async () => {
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    expect(await screen.findByText("04/07 · Alimentação")).toBeTruthy();
    expect(screen.getByText("20/07 · Lazer")).toBeTruthy();
    expect(screen.getByText("22/07 · Sem categoria")).toBeTruthy();
    expect(screen.getByText(/280,00/)).toBeTruthy();
  });
});

describe("EcraImportar: modo discreto", () => {
  it("os valores não se veem nem se leem (••••, «valor oculto»)", async () => {
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, modoDiscreto: true } });
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("3 linhas analisadas");
    expect(screen.getAllByText("••••").length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText(/280,00/)).toBeNull();
    for (const esperada of CASO_ANALISE.linhas) {
      const rotulo = screen.getByLabelText(new RegExp(`^${esperada.descricao},`)).props
        .accessibilityLabel as string;
      expect(rotulo).toContain("valor oculto");
      expect(rotulo).not.toMatch(/\d,\d\d/);
    }
  });

  it("sem modo discreto os valores aparecem", async () => {
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("3 linhas analisadas");
    expect(screen.queryByText("••••")).toBeNull();
  });
});

describe("EcraImportar: domínio da conta com erro", () => {
  it("avisa que as duplicatas podem estar incompletas, sem bloquear", async () => {
    useDespesasStore.setState({ erro: true });
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    expect(screen.getByText(MSG_DOMINIO_COM_ERRO)).toBeTruthy();
    await escolherFicheiro();
    expect(await screen.findByText("3 linhas analisadas")).toBeTruthy();
    expect(screen.getByText(MSG_DOMINIO_COM_ERRO)).toBeTruthy();
  });

  it("sem erro em nenhum domínio não há aviso", async () => {
    await render(<EcraImportar />);
    expect(screen.queryByText(MSG_DOMINIO_COM_ERRO)).toBeNull();
  });
});

describe("EcraImportar: o que só a app nativa faz", () => {
  for (const c of CASOS_SO_NATIVA) {
    it(c.nome, async () => {
      const uri = escolhe(c.ficheiro.nome, ascii(c.ficheiro.inicio), {
        mime: c.ficheiro.mime,
        tamanho: c.ficheiro.tamanho,
      });
      await render(<EcraImportar />);
      await escolherFicheiro();
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(c.mensagem));
      expect(linhasDoRascunho()).toBeNull();
      // Nunca se lê o ficheiro inteiro (o tamanho vê-se antes) e a cópia apaga-se.
      expect(mockLeituras).toEqual([]);
      expect(mockApagados).toEqual([uri]);
    });
  }

  it("2001 linhas: recusa; 2000 linhas: analisa", async () => {
    escolhe("muitas.csv", ascii(extratoComLinhas(2001)));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_LINHAS_DEMAIS_CASOS));
    expect(linhasDoRascunho()).toBeNull();

    escolhe("justas.csv", ascii(extratoComLinhas(2000)));
    await escolherFicheiro();
    expect(await screen.findByText("2000 linhas analisadas")).toBeTruthy();
    expect(linhasDoRascunho()).toHaveLength(2000);
  });

  it("o texto colado acima de 2 MB é recusado", async () => {
    await render(<EcraImportar />);
    await fireEvent.changeText(
      screen.getByLabelText("Texto do extrato"),
      "x".repeat(2 * 1024 * 1024 + 1),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Analisar" }));
    expect(mostrarToast).toHaveBeenCalledWith("O texto é grande demais (máximo 2 MB).");
    expect(linhasDoRascunho()).toBeNull();
  });

  it("cancelar o seletor não faz nada", async () => {
    picker.mockResolvedValue({ canceled: true, assets: null });
    await render(<EcraImportar />);
    await escolherFicheiro();
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(linhasDoRascunho()).toBeNull();
    expect(mockApagados).toEqual([]);
  });

  it("o seletor pede cópia na cache e um só ficheiro", async () => {
    picker.mockResolvedValue({ canceled: true, assets: null });
    await render(<EcraImportar />);
    await escolherFicheiro();
    expect(picker).toHaveBeenCalledWith(
      expect.objectContaining({ copyToCacheDirectory: true, multiple: false }),
    );
  });
});

describe("EcraImportar: falhas", () => {
  it("uma falha a ler avisa, regista só o tipo do erro e apaga a cópia", async () => {
    mockFalhaNaLeitura = true;
    const uri = escolhe("Extrato_Nome_Pessoal.csv", ascii("Data;Descrição;Valor\n"));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível ler este ficheiro CSV."),
    );
    expect(mockApagados).toEqual([uri]);
    expect(registrarErro).toHaveBeenCalledTimes(1);
    const registado = JSON.stringify((registrarErro as jest.Mock).mock.calls[0]);
    // Nem o nome do ficheiro, nem a mensagem do sistema, nem o conteúdo.
    expect(registado).not.toContain("Nome_Pessoal");
    expect(registado).not.toContain("cache");
    expect(registado).toContain("Importação");
    // O botão volta a poder ser usado.
    expect(
      screen.getByRole("button", { name: "Escolher ficheiro" }).props.accessibilityState.busy,
    ).toBeFalsy();
  });

  it("com a conta ainda a carregar, não analisa (tudo pareceria novo)", async () => {
    useDespesasStore.setState({ itens: [], carregado: false, erro: false });
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Os dados da conta ainda estão a carregar. Tente de novo daqui a pouco.",
      ),
    );
    expect(linhasDoRascunho()).toBeNull();
  });
});

describe("EcraImportar: o rascunho e «Limpar»", () => {
  it("as linhas do rascunho partilhado aparecem sem escolher nada", async () => {
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    const { unmount } = await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("3 linhas analisadas");
    await act(async () => unmount());
    await render(<EcraImportar />);
    expect(screen.getByText("3 linhas analisadas")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Escolher ficheiro" })).toBeNull();
  });

  it("«Limpar» pergunta antes: cancelar mantém, confirmar esvazia", async () => {
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("3 linhas analisadas");

    confirmar.mockResolvedValueOnce(false);
    await fireEvent.press(screen.getByRole("button", { name: "Limpar" }));
    expect(confirmar).toHaveBeenCalledWith("Limpar o rascunho da importação e recomeçar?", {
      verbo: "Limpar",
    });
    expect(linhasDoRascunho()).not.toBeNull();

    confirmar.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => expect(linhasDoRascunho()).toBeNull());
    expect(useImportacaoStore.getState().texto).toBe("");
    expect(screen.getByRole("button", { name: "Escolher ficheiro" })).toBeTruthy();
  });

  it("15 linhas de cada vez, com «Ver mais»", async () => {
    escolhe("extrato.csv", ascii(extratoComLinhas(40)));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("40 linhas analisadas");
    expect(screen.getAllByLabelText(/^Linha \d+,/)).toHaveLength(15);
    await fireEvent.press(screen.getByRole("button", { name: /^Ver mais/ }));
    expect(screen.getAllByLabelText(/^Linha \d+,/)).toHaveLength(30);
    await fireEvent.press(screen.getByRole("button", { name: /^Ver mais/ }));
    expect(screen.getAllByLabelText(/^Linha \d+,/)).toHaveLength(40);
    expect(screen.queryByRole("button", { name: /^Ver mais/ })).toBeNull();
  });

  it("um só botão primário no ecrã", async () => {
    await render(<EcraImportar />);
    expect(screen.getAllByRole("button", { name: "Escolher ficheiro" })).toHaveLength(1);
  });
});

describe("EcraImportar: só lê", () => {
  it("escolher, analisar, ver mais e limpar nunca gravam", async () => {
    escolhe("extrato.csv", ascii(extratoComLinhas(40)));
    confirmar.mockResolvedValue(true);
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("40 linhas analisadas");
    await fireEvent.press(screen.getByRole("button", { name: /^Ver mais/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => expect(linhasDoRascunho()).toBeNull());
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
