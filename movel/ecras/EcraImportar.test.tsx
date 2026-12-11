import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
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
import { CASOS_PDF } from "@partilhado/testes/casosPdf";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { useFicheiroRecebidoStore } from "../navegacao/ficheiroRecebido";
import { ErroLeitorPdf } from "../pdf/erroLeitor";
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
    async base64() {
      mockLeituras.push(`${this.uri}#base64`);
      if (mockFalhaNaLeitura) throw new Error("falha em /cache/Extrato_Nome_Pessoal.pdf");
      return Buffer.from(mockFicheiros.get(this.uri)?.bytes ?? []).toString("base64");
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
// O leitor de PDF (WebView) é simulado: devolve as páginas que o teste quiser.
const mockLer = jest.fn();
const mockCancelar = jest.fn();
jest.mock("../pdf/useLeitorPdf", () => ({
  useLeitorPdf: () => ({ vista: null, ler: mockLer, cancelar: mockCancelar }),
}));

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
  // A segunda via de leitura (fetch) também falha: sem isto o fetch do ambiente devolvia vazio.
  global.fetch = jest.fn().mockRejectedValue(new Error("Network request failed"));
  mockLer.mockReset();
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
/** Os grupos Duplicatas e Prontos começam fechados (só Atenção está aberto): abre os que houver. */
const abrirTodosOsGrupos = async () => {
  for (const grupo of ["Atenção", "Duplicatas", "Prontos"]) {
    const botao = screen.queryByRole("button", { name: new RegExp(`^${grupo}, `) });
    if (botao && botao.props.accessibilityState.expanded === false) await fireEvent.press(botao);
  }
};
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
    await abrirTodosOsGrupos();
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
    await screen.findByText("3 linhas analisadas");
    await abrirTodosOsGrupos();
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
    await abrirTodosOsGrupos();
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
      mockLer.mockResolvedValue([]);
      await render(<EcraImportar />);
      await escolherFicheiro();
      if (c.vaiAoLeitor) {
        // Um PDF válido e dentro do limite vai à WebView, em base64; nenhum aviso de tipo ou tamanho.
        await waitFor(() => expect(mockLer).toHaveBeenCalledTimes(1));
        expect(mockLer.mock.calls[0][0]).toBe(Buffer.from(c.ficheiro.inicio).toString("base64"));
        await waitFor(() => expect(mockApagados).toEqual([uri]));
      } else {
        // A nativa diz mais do que a web numa folha de cálculo (zip `PK`): ver `lerFicheiro.ts`.
        const esperada =
          c.nome === "uma folha de cálculo"
            ? "Este ficheiro é uma folha de cálculo. Exporte o extrato em CSV ou PDF."
            : c.mensagem;
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(esperada));
        expect(mockLer).not.toHaveBeenCalled();
        // Nunca se lê o ficheiro inteiro (o tamanho vê-se antes) e a cópia apaga-se.
        expect(mockLeituras).toEqual([]);
        expect(mockApagados).toEqual([uri]);
      }
      expect(linhasDoRascunho()).toBeNull();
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

  it("o rascunho limpo de fora (restaurar a conta) faz a revisão recomeçar também", async () => {
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("3 linhas analisadas");
    const filtros = () =>
      within(screen.getByLabelText("Filtrar linhas por estado")).getAllByRole("button");
    const aberto = filtros().find((f) => !f.props.accessibilityState.disabled);
    await fireEvent.press(aberto!);
    expect(filtros().some((f) => f.props.accessibilityState.selected)).toBe(true);

    // Como `contaSubstituida` em `registo/backup.ts`: as linhas saem e o texto fica.
    const linhas = linhasDoRascunho()!;
    await act(async () => useImportacaoStore.getState().setLinhas(null));
    expect(screen.getByRole("button", { name: "Escolher ficheiro" })).toBeTruthy();
    // As mesmas linhas de volta (sem passar por «Analisar»): o filtro escolhido já não está.
    await act(async () => useImportacaoStore.getState().setLinhas(linhas));
    expect(filtros().some((f) => f.props.accessibilityState.selected)).toBe(false);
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

describe("EcraImportar: OFX", () => {
  it("um OFX inventado chega à mesma revisão do CSV (conta e cartão)", async () => {
    escolhe(
      "extrato.ofx",
      ascii(
        "OFXHEADER:100\n\n<OFX><STMTTRN><DTPOSTED>20261103<TRNAMT>-45.90<FITID>1<NAME>Mercado Exemplo</STMTTRN></OFX>",
      ),
      { mime: "application/octet-stream" },
    );
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() => expect(linhasDoRascunho()).not.toBeNull());
    expect(
      linhasDoRascunho()?.map(({ data, descricao, valor }) => ({ data, descricao, valor })),
    ).toEqual([{ data: "2026-11-03", descricao: "Mercado Exemplo", valor: -4590 }]);
  });

  it("um OFX sem movimentos avisa em português e não cria rascunho", async () => {
    escolhe("vazio.ofx", ascii("<OFX></OFX>"), { mime: "application/octet-stream" });
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "O extrato OFX não tem nenhum movimento que a app consiga ler.",
      ),
    );
    expect(linhasDoRascunho()).toBeNull();
  });
});

// ---- PDF (P6b): o leitor da WebView é simulado e devolve as páginas escritas à mão ------------
const PDF_BYTES = ascii("%PDF-1.7\n1 0 obj\n");
const escolhePdf = (nome = "Extrato_Nome_Pessoal.pdf") =>
  escolhe(nome, PDF_BYTES, { mime: "application/pdf" });

describe("EcraImportar: PDF fictício dá as linhas escritas à mão", () => {
  for (const c of CASOS_PDF) {
    it(c.nome, async () => {
      const uri = escolhePdf();
      mockLer.mockResolvedValue(c.paginas);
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
      // O leitor recebeu o PDF inteiro em base64; a cópia da cache apaga-se sempre.
      expect(mockLer.mock.calls[0][0]).toBe(Buffer.from(PDF_BYTES).toString("base64"));
      expect(mockApagados).toEqual([uri]);
    });
  }

  it("o resultado do PDF vai para a mesma lista e o mesmo rascunho do CSV (ver mais, limpar)", async () => {
    escolhePdf();
    mockLer.mockResolvedValue(CASOS_PDF[1].paginas);
    confirmar.mockResolvedValue(true);
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("2 linhas analisadas");
    expect(screen.getByText(/^01\/07 · /)).toBeTruthy();
    expect(useImportacaoStore.getState().linhas).toHaveLength(2);
    await fireEvent.press(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => expect(linhasDoRascunho()).toBeNull());
  });

  it("modo discreto também esconde os valores de um PDF", async () => {
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, modoDiscreto: true } });
    escolhePdf();
    mockLer.mockResolvedValue(CASOS_PDF[1].paginas);
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("2 linhas analisadas");
    expect(screen.getAllByText(/••••/)).toHaveLength(2);
  });
});

describe("EcraImportar: leitura do PDF em curso", () => {
  /** Uma leitura que só termina quando o teste quiser, a avisar o progresso que o teste mandar. */
  function leituraManual() {
    let progresso: (p: { pagina: number; total: number }) => void = () => {};
    let fim: (paginas: unknown) => void = () => {};
    let falha: (e: Error) => void = () => {};
    mockLer.mockImplementation(
      (_base64: string, aoProgresso: typeof progresso) =>
        new Promise((resolver, recusar) => {
          progresso = aoProgresso;
          fim = resolver;
          falha = recusar;
        }),
    );
    return {
      progresso: (p: { pagina: number; total: number }) => act(() => progresso(p)),
      fim: (paginas: unknown) => act(async () => fim(paginas)),
      falha: (e: Error) => act(async () => falha(e)),
    };
  }

  it("mostra «A ler o PDF…», depois a página, com «Cancelar» e o primário desativado", async () => {
    escolhePdf();
    const leitura = leituraManual();
    await render(<EcraImportar />);
    await escolherFicheiro();
    expect(await screen.findByText("A ler o PDF…")).toBeTruthy();
    // O primário continua a ser «Escolher ficheiro», mas desativado; a caixa de colar sai.
    const escolher = screen.getByRole("button", { name: "Escolher ficheiro" });
    expect(escolher.props.accessibilityState.disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
    expect(screen.queryByLabelText("Texto do extrato")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Escolher ficheiro" })).toHaveLength(1);

    await leitura.progresso({ pagina: 3, total: 13 });
    expect(screen.getByText("A ler o PDF · página 3 de 13")).toBeTruthy();

    await leitura.fim(CASOS_PDF[3].paginas);
    await screen.findByText("2 linhas analisadas");
    expect(screen.queryByText(/A ler o PDF/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
  });

  it("«Cancelar» cancela o leitor e a recusa «cancelado» não avisa nem regista", async () => {
    escolhePdf();
    const leitura = leituraManual();
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("A ler o PDF…");
    await fireEvent.press(screen.getByRole("button", { name: "Cancelar" }));
    expect(mockCancelar).toHaveBeenCalledTimes(1);
    await leitura.falha(new ErroLeitorPdf("cancelado"));
    await waitFor(() => expect(screen.queryByText(/A ler o PDF/)).toBeNull());
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
    expect(linhasDoRascunho()).toBeNull();
    // O ecrã volta ao início, pronto para outro ficheiro.
    expect(
      screen.getByRole("button", { name: "Escolher ficheiro" }).props.accessibilityState.disabled,
    ).toBeFalsy();
  });

  it("sair do ecrã (ativo falso) cancela a leitura", async () => {
    escolhePdf();
    leituraManual();
    const { rerender } = await render(<EcraImportar ativo />);
    await escolherFicheiro();
    await screen.findByText("A ler o PDF…");
    expect(mockCancelar).not.toHaveBeenCalled();
    await rerender(<EcraImportar ativo={false} />);
    expect(mockCancelar).toHaveBeenCalled();
  });

  it("com a conta ainda a carregar, nem arranca o leitor", async () => {
    useDespesasStore.setState({ itens: [], carregado: false, erro: false });
    escolhePdf();
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Os dados da conta ainda estão a carregar. Tente de novo daqui a pouco.",
      ),
    );
    expect(mockLer).not.toHaveBeenCalled();
    // Verifica-se ANTES do seletor: nem se abre, nem se lê o ficheiro.
    expect(picker).not.toHaveBeenCalled();
    expect(mockLeituras).toEqual([]);
  });
});

describe("EcraImportar: falhas do PDF", () => {
  const CASOS_ERRO: [string, ErroLeitorPdf, string][] = [
    [
      "ficheiro mau",
      new ErroLeitorPdf("invalido", "InvalidPDFException: texto do extrato"),
      "Não foi possível processar este PDF.",
    ],
    [
      "leitor que não arranca",
      new ErroLeitorPdf("arranque"),
      "O leitor de PDF não arrancou. Feche e volte a abrir a app.",
    ],
    ["61 páginas", new ErroLeitorPdf("paginas"), "O PDF tem páginas demais (máximo 60)."],
    ["tempo esgotado", new ErroLeitorPdf("tempo"), "O PDF demorou demais a ler. Tente de novo."],
    ["processo morto", new ErroLeitorPdf("processo"), "Este PDF é pesado demais para o telemóvel."],
    ["itens a mais", new ErroLeitorPdf("itens"), "Este PDF é pesado demais para o telemóvel."],
  ];

  for (const [nome, erro, mensagem] of CASOS_ERRO) {
    it(`${nome}: «${mensagem}», regista só o nome do erro e apaga a cópia`, async () => {
      const uri = escolhePdf();
      mockLer.mockRejectedValue(erro);
      await render(<EcraImportar />);
      await escolherFicheiro();
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(mensagem));
      expect(mockApagados).toEqual([uri]);
      expect(linhasDoRascunho()).toBeNull();
      expect(registrarErro).toHaveBeenCalledTimes(1);
      const registado = JSON.stringify((registrarErro as jest.Mock).mock.calls[0]);
      expect(registado).toContain(`Importação (pdf): ErroLeitorPdf_${erro.codigo}`);
      // Nunca o texto do PDF, o nome do ficheiro nem o texto da página.
      expect(registado).not.toContain("texto do extrato");
      expect(registado).not.toContain("InvalidPDF");
      expect(registado).not.toContain("Nome_Pessoal");
      // O ecrã volta ao início.
      expect(screen.queryByText(/A ler o PDF/)).toBeNull();
    });
  }

  it("um PDF com «%PDF-» e lixo dá a frase da web", async () => {
    escolhe("lixo.pdf", ascii("%PDF-\u0001\u0002\u0003 lixo"), { mime: "application/pdf" });
    mockLer.mockRejectedValue(new ErroLeitorPdf("invalido"));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível processar este PDF."),
    );
  });

  it("um erro que não é do leitor regista só o nome e diz a frase genérica", async () => {
    escolhePdf();
    mockLer.mockRejectedValue(new TypeError("conteúdo do extrato: IBAN PT50"));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível processar este PDF."),
    );
    const registado = JSON.stringify((registrarErro as jest.Mock).mock.calls[0]);
    expect(registado).toContain("Importação (pdf): TypeError");
    expect(registado).not.toContain("IBAN");
  });

  it("falhar a ler o ficheiro PDF dá a frase do PDF (não a do CSV)", async () => {
    escolhePdf();
    mockFalhaNaLeitura = true;
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível processar este PDF."),
    );
    expect(mockLer).not.toHaveBeenCalled();
    const registado = JSON.stringify((registrarErro as jest.Mock).mock.calls[0]);
    expect(registado).not.toContain("Nome_Pessoal");
  });
});

describe("EcraImportar: o PDF só lê", () => {
  it("escolher, ler, analisar, cancelar e limpar nunca gravam", async () => {
    escolhePdf();
    mockLer.mockResolvedValue(CASOS_PDF[0].paginas);
    confirmar.mockResolvedValue(true);
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("3 linhas analisadas");
    await fireEvent.press(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => expect(linhasDoRascunho()).toBeNull());
    mockLer.mockRejectedValue(new ErroLeitorPdf("tempo"));
    await escolherFicheiro();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalled());
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe("EcraImportar: o ficheiro recebido de fora (Partilhar › FinApp)", () => {
  beforeEach(() => useFicheiroRecebidoStore.setState({ ficheiro: null, recebidoEm: 0 }));

  /** Põe a cópia na Inbox e o ficheiro à espera, como faz `redirecionarLink`. */
  async function recebe(nome: string, bytes: Uint8Array, tamanho = bytes.length) {
    const uri = `file:///var/app/Documents/Inbox/${nome}`;
    mockFicheiros.set(uri, { bytes, tamanho });
    await act(async () =>
      useFicheiroRecebidoStore
        .getState()
        .guardar({ uri, name: nome, pasta: "Documents/Inbox" }, Date.now()),
    );
    return uri;
  }
  const nadaGravado = () => {
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  };

  it("um CSV à espera enche a revisão pelo mesmo caminho do seletor e apaga a cópia", async () => {
    const uri = await recebe("extrato maio.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await screen.findByText("3 linhas analisadas");
    expect(picker).not.toHaveBeenCalled();
    expect(mockApagados).toEqual([uri]);
    expect(useFicheiroRecebidoStore.getState().ficheiro).toBeNull();
    nadaGravado();
  });

  it("os carregamentos da Meu TVDE (JSON) também", async () => {
    const json = JSON.stringify({
      formato: "meu-tvde-carregamentos",
      versao: 1,
      exportadoEm: "2026-07-14T10:00:00Z",
      moeda: "EUR",
      carregamentos: [
        { id: "R1", data: "2026-07-10", local: "Posto Exemplo", kwh: 30, custoCentimos: 1200 },
      ],
    });
    await recebe("carregamentos.json", ascii(json));
    await render(<EcraImportar />);
    await waitFor(() => expect(linhasDoRascunho()).toHaveLength(1));
    nadaGravado();
  });

  it("se a leitura falha, regista a etapa, o tipo e a pasta (nunca o nome nem o caminho)", async () => {
    mockFalhaNaLeitura = true;
    const uri = `file:///var/app/tmp/com.x.finapp-Inbox/account-statement_Banco.csv`;
    mockFicheiros.set(uri, { bytes: ascii("x"), tamanho: 1 });
    await act(async () =>
      useFicheiroRecebidoStore
        .getState()
        .guardar({ uri, name: "account-statement_Banco.csv", pasta: "tmp/Inbox" }, Date.now()),
    );
    await render(<EcraImportar />);
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível ler este ficheiro CSV."),
    );
    const registado = JSON.stringify((registrarErro as jest.Mock).mock.calls[0]);
    expect(registado).toContain("Importação (ficheiro, tmp/Inbox):");
    // A etapa, o tamanho e a razão saneada (o caminho do erro do sistema fica de fora).
    expect(registado).toContain("[bytes, 1 B");
    expect(registado).not.toContain("/cache");
    expect(registado).not.toContain("Banco");
    expect(registado).not.toContain("com.x.finapp");
  });

  it("com a conta ainda a carregar espera, sem aviso, e lê quando ela chega", async () => {
    useDespesasStore.setState({ carregado: false });
    await recebe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    expect(linhasDoRascunho()).toBeNull();
    expect(mostrarToast).not.toHaveBeenCalled();
    await act(async () => useDespesasStore.setState({ carregado: true }));
    await screen.findByText("3 linhas analisadas");
  });

  it("com rascunho pergunta: Cancelar não lhe toca e apaga a cópia; Substituir lê", async () => {
    escolhe("extrato.csv", ascii(CASO_ANALISE.texto));
    await render(<EcraImportar />);
    await escolherFicheiro();
    await screen.findByText("3 linhas analisadas");
    const antes = linhasDoRascunho();
    mockApagados.length = 0;

    confirmar.mockResolvedValueOnce(false);
    const uri = await recebe("outro.csv", ascii(extratoComLinhas(1)));
    await waitFor(() => expect(mockApagados).toEqual([uri]));
    expect(confirmar).toHaveBeenCalledWith(
      "Substituir o rascunho da importação pelo ficheiro recebido?",
      { verbo: "Substituir" },
    );
    expect(linhasDoRascunho()).toBe(antes);
    expect(mockLeituras).not.toContain(uri);

    confirmar.mockResolvedValueOnce(true);
    await recebe("outro.csv", ascii(extratoComLinhas(1)));
    await screen.findByText("1 linha analisada");
    nadaGravado();
  });

  it("um JSON acima de 2 MB só avisa: nada lido, nada gravado, cópia apagada", async () => {
    const uri = await recebe("grande.json", ascii("{}"), 2 * 1024 * 1024 + 1);
    await render(<EcraImportar />);
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("O ficheiro é grande demais (máximo 2 MB)."),
    );
    expect(linhasDoRascunho()).toBeNull();
    expect(mockLeituras).toEqual([]);
    expect(mockApagados).toEqual([uri]);
    nadaGravado();
  });
});
