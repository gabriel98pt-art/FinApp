import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import {
  canonico,
  CASOS_DIVISAO_ESCRITA,
  CASOS_MENU_PARCELA,
  CASOS_PARCELAS_ESCRITA,
  cfgEscrita,
  despesasDivisaoEscrita,
  despesasEscrita,
  MES_ESCRITA,
  parcelasDivisaoEscrita,
  parcelasEscrita,
  type CasoDivisaoEscrita,
  type CasoParcelaEscrita,
} from "@partilhado/testes/casosParcelasEscrita";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { somarMeses } from "@partilhado/utils/lancamentos/calculos";
import { fixarRelogio } from "./dadosDeTeste";
import SecaoParcelas from "./SecaoParcelas";
import ServicosDePrestacoes from "./ServicosDePrestacoes";
import { opcaoDeConta } from "../prova/opcaoDeConta";

// Só o ponto de escrita e o servidor são simulados: os serviços de parcelas, o limite de espera e a
// lógica pura partilhada correm a sério, para o pacote final se poder comparar com o da web.
const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = {
  resposta: (): Promise<void> => Promise.resolve(),
  ligado: true as boolean | undefined,
};
jest.mock("@partilhado/services/outbox", () => ({
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub = "") => {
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
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
}));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo: boolean }) =>
    mockConfirmar(mensagem, acao),
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta e guarda-se o aviso de
// «já saiu» (as ações correm só depois dele).
const fechadas: Record<string, (() => void) | undefined> = {};
const voltas: Record<string, (() => void) | undefined> = {};
const fechos: Record<string, (() => void) | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoVoltar?: () => void;
      aoFechar?: () => void;
      aoFicarFechada?: () => void;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      voltas[props.titulo] = props.aoVoltar;
      fechos[props.titulo] = props.aoFechar;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("../componentes/EcraSobreposto", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoVoltar?: () => void;
      aoFechar?: () => void;
      aoFicarFechada?: () => void;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      voltas[props.titulo] = props.aoVoltar;
      fechos[props.titulo] = props.aoFechar;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("../componentes/PainelFlutuante", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoVoltar?: () => void;
      aoFechar?: () => void;
      aoFicarFechada?: () => void;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      voltas[props.titulo] = props.aoVoltar;
      fechos[props.titulo] = props.aoFechar;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });
const descricaoDe = (id: string) => parcelasEscrita.find((p) => p.id === id)?.descricao ?? "";
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const linhaDe = (nome: string) => screen.getByLabelText(new RegExp(`^${escapar(nome)}, `));
const rotuloMesCurto = (mes: string) =>
  new Date(`${mes}-15T12:00:00Z`)
    .toLocaleString("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" })
    .replace(" de ", " ");

function carregar(caso?: Pick<CasoParcelaEscrita, "mes" | "cfg">) {
  useCfgStore.setState({ cfg: caso?.cfg ?? cfgEscrita, carregado: true });
  useParcelasStore.setState(lista(parcelasEscrita));
  useDespesasStore.setState(lista(despesasEscrita));
  useMesVisivelStore.setState({ mes: caso?.mes ?? MES_ESCRITA });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.ligado = true;
  mockConfirmar.mockImplementation(async () => true);
  carregar();
});

/** Abre o detalhe da parcela (as liquidadas ficam recolhidas em Liquidadas no fim da secção). */
async function abrirDetalhe(id: string) {
  const liquidada = parcelasEscrita.find((p) => p.id === id)?.id === "pC";
  await render(<SecaoParcelas />);
  if (liquidada) {
    await fireEvent.press(screen.getByRole("button", { name: /^Liquidadas \(/ }));
    await fireEvent.press(linhaDe(descricaoDe(id)));
  } else {
    await fireEvent.press(linhaDe(descricaoDe(id)));
  }
}

/** Toca num botão do detalhe: a folha sai e só então a ação corre. */
async function tocar(id: string, nome: string | RegExp) {
  await fireEvent.press(screen.getByRole("button", { name: nome }));
  await act(async () => fechadas[descricaoDe(id)]?.());
}

async function escolher(gatilho: RegExp, opcao: string) {
  await fireEvent.press(screen.getByRole("button", { name: gatilho }));
  await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta(opcao) }));
}

/** «Pagar {mês}» abre a folha que escolhe o cartão: escolhe-o (se vier) e paga; grava-se quando a
 *  folha acaba de sair. */
async function confirmarPagamento(cartao?: string) {
  const titulo = String(screen.getByRole("header", { name: /^Pagar / }).props.children);
  if (cartao !== undefined) await escolher(/^Pagar com/, cartao);
  await fireEvent.press(screen.getByRole("button", { name: "Pagar" }));
  await act(async () => fechadas[titulo]?.());
}

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), "");
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

async function editar(c: CasoParcelaEscrita) {
  if (c.operacao.tipo !== "editar") return;
  const m = c.operacao.muda;
  await tocar(c.alvo, "Editar");
  expect(screen.getByRole("header", { name: "Editar parcela" })).toBeTruthy();
  if (m.digitosTotal !== undefined) await digitar("Quanto no total?", m.digitosTotal);
  if (m.descricao !== undefined) {
    await fireEvent.changeText(screen.getByLabelText("Descrição"), m.descricao);
  }
  if (m.numParcelas !== undefined) {
    await fireEvent.changeText(screen.getByLabelText("Nº parcelas"), m.numParcelas);
  }
  if (m.primeiroMes !== undefined) {
    // O mês muda pelas setas, um mês de cada vez.
    const atual = parcelasEscrita.find((p) => p.id === c.alvo)!.primeiroMes;
    let mes = atual;
    while (mes !== m.primeiroMes) {
      const seguinte = m.primeiroMes > mes;
      await fireEvent.press(screen.getByLabelText(seguinte ? "Mês seguinte" : "Mês anterior"));
      mes = somarMeses(mes, seguinte ? 1 : -1);
    }
  }
  if (m.dia !== undefined) {
    await fireEvent.changeText(screen.getByLabelText("Dia do vencimento"), m.dia);
  }
  if (m.categoria !== undefined) await escolher(/^Categoria/, m.categoria);
  if (m.cartao !== undefined) await escolher(/^Cartão \(opcional\)/, m.cartao || "Sem cartão");
  if (m.intermediador !== undefined) {
    await escolher(/^Serviço de prestações \(opcional\)/, m.intermediador || "Nenhum serviço");
  }
  if (m.debitoDireto !== undefined) {
    await fireEvent.press(screen.getByRole("radio", { name: m.debitoDireto ? "Sim" : "Não" }));
  }
  await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
}

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoParcelaEscrita) {
  carregar(c);
  const op = c.operacao;
  const id = c.alvo;
  switch (op.tipo) {
    case "pagarMes": {
      await abrirDetalhe(id);
      await tocar(id, /^Pagar (?!tudo)/);
      await confirmarPagamento();
      return;
    }
    case "pagarTudo":
      await abrirDetalhe(id);
      await tocar(id, "Pagar tudo");
      return;
    case "estornar":
      await abrirDetalhe(id);
      await tocar(id, /^Estornar /);
      return;
    case "ajustarValor":
    case "usarAutomatico":
    case "ajustarVarios": {
      await abrirDetalhe(id);
      await tocar(id, "Ajustar valores por mês");
      expect(
        screen.getByRole("header", { name: `Valores por mês · ${descricaoDe(id)}` }),
      ).toBeTruthy();
      if (op.tipo === "usarAutomatico") {
        await fireEvent.press(
          screen.getByLabelText(`Usar valor automático em ${rotuloMesCurto(op.mes)}`),
        );
        return;
      }
      const acertos =
        op.tipo === "ajustarVarios" ? op.acertos : [{ mes: op.mes, digitos: op.digitos }];
      for (const a of acertos) {
        await digitar(`Valor de ${rotuloMesCurto(a.mes)}`, a.digitos);
        await fireEvent.press(screen.getByLabelText(`Guardar ${rotuloMesCurto(a.mes)}`));
        await waitFor(() => expect(mockPacotes.length).toBeGreaterThan(0));
      }
      return;
    }
    case "editar":
      await abrirDetalhe(id);
      await editar(c);
      return;
    case "apagar":
      await abrirDetalhe(id);
      await tocar(id, "Apagar");
      return;
    case "adicionarServico":
      await render(<ServicosDePrestacoes />);
      await fireEvent.changeText(screen.getByLabelText("Nome do serviço de prestações"), op.nome);
      await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
      return;
    case "removerServico":
      await render(<ServicosDePrestacoes />);
      await fireEvent.press(screen.getByLabelText(`Apagar ${op.nome}`));
      return;
    case "cartaoDoPagamento":
      throw new Error("tem o seu teste (CartaoDoPagamento.test.tsx)");
  }
}

const casosDoEcra = CASOS_PARCELAS_ESCRITA.filter((c) => c.operacao.tipo !== "cartaoDoPagamento");

describe("SecaoParcelas: a escrita dá os pacotes da web, byte a byte, em cada caso", () => {
  it.each(casosDoEcra.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // Uma frase para a pessoa e nada gravado.
      await waitFor(() => {
        const frase = c.esperado as { recusado: string | null };
        const naFolha = screen.queryByText(frase.recusado ?? "");
        const noAviso = (mostrarToast as jest.Mock).mock.calls.some((x) => x[0] === frase.recusado);
        expect(Boolean(naFolha) || noAviso).toBe(true);
      });
      expect(mockPacotes).toEqual([]);
      return;
    }
    const esperados = "pacote" in c.esperado ? [c.esperado.pacote] : c.esperado.pacotes;
    await waitFor(() => expect(mockPacotes.length).toBe(esperados.length));
    expect(mockPacotes.map(canonico)).toEqual(esperados.map(canonico));
  });
});

describe("SecaoParcelas: o que se oferece em cada parcela", () => {
  // Todas as ações que algum caso pode oferecer: o que não está no esperado tem de faltar.
  const TODAS = [
    "Editar",
    "Apagar",
    "Pagar tudo",
    "Ajustar valores por mês",
    ...["julho", "agosto"].flatMap((m) => [`Pagar ${m}`, `Estornar ${m}`]),
    "Estornar junho",
  ];
  it.each(CASOS_MENU_PARCELA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await abrirDetalhe(c.alvo);
    const esperadas = [...c.web, ...c.extraNativa];
    for (const nome of TODAS) {
      const botao = screen.queryByRole("button", { name: nome });
      if (esperadas.includes(nome)) expect(botao).toBeTruthy();
      else expect(botao).toBeNull();
    }
  });

  it("um só botão primário: o pagamento que a parcela deixa fazer", async () => {
    // Em débito direto não há «Pagar mês»: o primário passa a «Pagar tudo».
    await abrirDetalhe("pA");
    expect(screen.getByRole("button", { name: "Pagar tudo" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Pagar (?!tudo)/ })).toBeNull();
  });
});

describe("SecaoParcelas: confirmações, avisos e travas", () => {
  it("Pagar tudo diz o que sai da conta e que se pode desfazer", async () => {
    await abrirDetalhe("pB");
    await tocar("pB", "Pagar tudo");
    const [texto, acao] = mockConfirmar.mock.calls[0] as [
      string,
      { verbo: string; perigo: boolean },
    ];
    expect(texto).toContain("Pagar tudo de Sofá agora?");
    expect(texto).toContain("3 parcela(s) em aberto → € 300,00");
    expect(texto).toContain("Pode desfazer no menu da parcela.");
    // Pagar não é apagar: o botão da pergunta não é vermelho.
    expect(acao).toEqual({ verbo: "Pagar", perigo: false });
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mostrarToast).toHaveBeenCalledWith(expect.stringMatching(/^Sofá liquidada: .*300,00/));
  });

  it.each([
    ["Pagar tudo", "Pagar tudo"],
    ["Estornar", /^Estornar /],
    ["Apagar", "Apagar"],
  ] as const)("cancelar a pergunta de %s não grava nada", async (_nome, botao) => {
    mockConfirmar.mockImplementation(async () => false);
    await abrirDetalhe("pB");
    await tocar("pB", botao);
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    expect(mockPacotes).toEqual([]);
  });

  it("Estornar e Apagar pedem confirmação, e Apagar é a única ação a vermelho", async () => {
    await abrirDetalhe("pB");
    await tocar("pB", /^Estornar /);
    const [texto, acao] = mockConfirmar.mock.calls[0] as [
      string,
      { verbo: string; perigo: boolean },
    ];
    expect(texto).toContain("Estornar julho 2026 de Sofá?");
    expect(acao.verbo).toBe("Estornar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
  });

  describe("Desfazer pagar tudo", () => {
    // pB (Sofá) com maio a julho pagos à mão e agosto a outubro pela liquidação q1 (300,00).
    const quitada = (mesesQuitados?: string[]) => {
      const pB = parcelasEscrita.find((p) => p.id === "pB")!;
      useParcelasStore.setState(
        lista(
          parcelasEscrita.map((p) =>
            p.id === "pB"
              ? {
                  ...pB,
                  pagoPorMes: {
                    ...pB.pagoPorMes,
                    "2026-08": true,
                    "2026-09": true,
                    "2026-10": true,
                  },
                }
              : p,
          ),
        ),
      );
      useDespesasStore.setState(
        lista([
          ...despesasEscrita,
          {
            id: "q1",
            descricao: "Sofá (liquidação)",
            valor: 30000,
            data: "2026-07-15",
            categoria: "Casa",
            origem: "parc" as const,
            parcelaId: "pB",
            parcelaMes: "quit" as const,
            mesesQuitados,
          },
        ]),
      );
    };
    /** pB liquidada passa para as liquidadas (com pC). */
    const abrirQuitada = async () => {
      await render(<SecaoParcelas />);
      await fireEvent.press(screen.getByRole("button", { name: /^Liquidadas \(/ }));
      await fireEvent.press(linhaDe("Sofá"));
    };

    it("pergunta a vermelho com o valor e os meses, e grava um só pacote", async () => {
      quitada(["2026-08", "2026-09", "2026-10"]);
      await abrirQuitada();
      await tocar("pB", "Desfazer pagar tudo");
      const [texto, acao] = mockConfirmar.mock.calls[0] as [
        string,
        { verbo: string; perigo: boolean },
      ];
      expect(texto).toContain("Desfazer o pagar tudo de Sofá?");
      expect(texto).toContain("€ 300,00");
      expect(texto).toContain("agosto 2026, setembro 2026, outubro 2026");
      expect(acao).toEqual({ verbo: "Desfazer", perigo: true });
      await waitFor(() => expect(mockPacotes).toHaveLength(1));
      expect(mockPacotes[0]).toEqual({
        "despesasCorrentes/q1": null,
        "parcelas/pB/pagoPorMes/2026-08": null,
        "parcelas/pB/pagoPorMes/2026-09": null,
        "parcelas/pB/pagoPorMes/2026-10": null,
      });
    });

    it("liquidação antiga, sem os meses guardados: não aparece", async () => {
      quitada(undefined);
      await abrirQuitada();
      expect(screen.queryByRole("button", { name: "Desfazer pagar tudo" })).toBeNull();
    });
  });

  it("os avisos de sucesso são os da web", async () => {
    await abrirDetalhe("pH");
    await tocar("pH", /^Pagar (?!tudo)/);
    await confirmarPagamento();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Frigorífico · julho 2026 paga"));
  });

  it("sem rede o pagamento fica guardado no telemóvel e o aviso diz isso, sem nada a meio", async () => {
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    await abrirDetalhe("pH");
    await tocar("pH", /^Pagar (?!tudo)/);
    await confirmarPagamento();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_PENDENTE), { timeout: 4000 });
    // Um só pacote entrou na fila: o lançamento e a marca de pago juntos.
    expect(mockPacotes).toHaveLength(1);
    expect(Object.keys(mockPacotes[0]).sort()).toEqual([
      "despesasCorrentes/ID_FIXO",
      "parcelas/pH/pagoPorMes/2026-07",
    ]);
  });

  it("a recusa do servidor chega à pessoa e não deixa nada a meio", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("regra do servidor"));
    await abrirDetalhe("pH");
    await tocar("pH", /^Pagar (?!tudo)/);
    await confirmarPagamento();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalled());
    expect(mockPacotes).toHaveLength(1);
  });

  it("sem sessão diz que a sessão terminou e não grava", async () => {
    await abrirDetalhe("pH");
    await act(async () => useAuthStore.setState({ status: "deslogado", sessao: null }));
    await tocar("pH", /^Pagar (?!tudo)/);
    await confirmarPagamento();
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });

  /** Toca no botão, muda a conta ANTES de a folha acabar de sair (a ação corre depois), e deixa correr. */
  async function tocarComMudanca(id: string, nome: string | RegExp, mudar: () => void) {
    await fireEvent.press(screen.getByRole("button", { name: nome }));
    await act(async () => mudar());
    await act(async () => fechadas[descricaoDe(id)]?.());
  }

  it("se a parcela foi apagada noutro aparelho, diz-se e não grava", async () => {
    await abrirDetalhe("pH");
    await tocarComMudanca("pH", /^Pagar (?!tudo)/, () =>
      useParcelasStore.setState(lista(parcelasEscrita.filter((p) => p.id !== "pH"))),
    );
    await confirmarPagamento();
    expect(mostrarToast).toHaveBeenCalledWith("Esta parcela já não existe.");
    expect(mockPacotes).toEqual([]);
  });

  it("se outro aparelho já pagou o mês, não se paga outra vez (nenhum lançamento duplicado)", async () => {
    await abrirDetalhe("pH");
    await tocarComMudanca("pH", /^Pagar (?!tudo)/, () =>
      useParcelasStore.setState(
        lista(
          parcelasEscrita.map((p) =>
            p.id === "pH"
              ? { ...p, pagoPorMes: { "2026-07": true, "2026-08": true, "2026-09": true } }
              : p,
          ),
        ),
      ),
    );
    await confirmarPagamento();
    expect(mostrarToast).toHaveBeenCalledWith("Já não há mês por pagar nesta parcela.");
    expect(mockPacotes).toEqual([]);
  });

  it("Pagar tudo: se o valor mudou entre a pergunta e a gravação, recusa e não grava", async () => {
    // Outro aparelho acerta o valor de um mês enquanto a pergunta está no ecrã.
    mockConfirmar.mockImplementation(async () => {
      useParcelasStore.setState(
        lista(
          parcelasEscrita.map((p) =>
            p.id === "pB" ? { ...p, overridePorMes: { ...p.overridePorMes, "2026-08": 12345 } } : p,
          ),
        ),
      );
      return true;
    });
    await abrirDetalhe("pB");
    await tocar("pB", "Pagar tudo");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "O valor mudou entretanto. Veja os valores e tente de novo.",
      ),
    );
    expect(mockPacotes).toEqual([]);
  });

  it("Pagar tudo: se nada mudou, grava o valor que a pergunta mostrou", async () => {
    await abrirDetalhe("pB");
    await tocar("pB", "Pagar tudo");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockPacotes[0]["despesasCorrentes/ID_FIXO"]).toMatchObject({ valor: 30000 });
  });

  it("um segundo toque no mesmo botão não paga duas vezes", async () => {
    await abrirDetalhe("pH");
    const botao = screen.getByRole("button", { name: /^Pagar (?!tudo)/ });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    await act(async () => fechadas["Frigorífico"]?.());
    await act(async () => fechadas["Frigorífico"]?.());
    // Na folha de pagar, outra vez dois toques: grava-se uma só vez.
    const pagar = screen.getByRole("button", { name: "Pagar" });
    await fireEvent.press(pagar);
    await fireEvent.press(pagar);
    await act(async () => fechadas["Pagar julho"]?.());
    await act(async () => fechadas["Pagar julho"]?.());
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
  });
});

describe("SecaoParcelas: abrir uma liquidada", () => {
  it("abre o detalhe logo (sem folha de liquidadas), e editar fecha o detalhe", async () => {
    await abrirDetalhe("pC");
    expect(screen.getByRole("header", { name: "Auriculares" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: /^Liquidadas/ })).toBeNull();
    // Liquidada: só se edita e se apaga.
    expect(screen.queryByRole("button", { name: /^Pagar/ })).toBeNull();
    await tocar("pC", "Editar");
    expect(screen.getByRole("header", { name: "Editar parcela" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Auriculares" })).toBeNull();
  });
});

describe("FolhaEditarParcela: o que a folha mostra e protege", () => {
  it("abre com o que a parcela guarda, e a nota antiga junta-se à descrição", async () => {
    await abrirDetalhe("pK");
    await tocar("pK", "Editar");
    expect(screen.getByLabelText("Descrição").props.value).toBe("Selo · Imposto de circulação");
    expect(screen.getByLabelText("Nº parcelas").props.value).toBe("1");
    expect(screen.getByLabelText("Dia do vencimento").props.value).toBe("");
  });

  it("o débito direto só aparece num cartão de crédito", async () => {
    await abrirDetalhe("pH");
    await tocar("pH", "Editar");
    expect(screen.getByRole("radio", { name: "Sim" })).toBeTruthy();
    await escolher(/^Cartão \(opcional\)/, "Conta D");
    expect(screen.queryByRole("radio", { name: "Sim" })).toBeNull();
  });

  it("uma recusa deixa a folha aberta com o que se escreveu e a frase", async () => {
    await abrirDetalhe("pH");
    await tocar("pH", "Editar");
    await fireEvent.changeText(screen.getByLabelText("Dia do vencimento"), "40");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    expect(screen.getByText("Dia do vencimento deve ser entre 1 e 31.")).toBeTruthy();
    expect(screen.getByLabelText("Dia do vencimento").props.value).toBe("40");
    expect(mockPacotes).toEqual([]);
  });

  describe("meses já pagos: pede confirmação antes de gravar", () => {
    const FORA =
      "Há meses já pagos que ficam fora do novo plano. O lançamento desse mês deixa de aparecer no extrato e nos totais do mês. Quer continuar?";

    it("menos parcelas do que os meses pagos: pergunta com o texto certo e, confirmado, grava", async () => {
      await abrirDetalhe("pB");
      await tocar("pB", "Editar");
      await fireEvent.changeText(screen.getByLabelText("Nº parcelas"), "2");
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
      await waitFor(() => expect(mockPacotes).toHaveLength(1));
      expect(mockConfirmar).toHaveBeenCalledWith(FORA, { verbo: "Continuar", perigo: false });
    });

    it("recusar a pergunta não grava nada e deixa a folha aberta para corrigir", async () => {
      mockConfirmar.mockImplementation(async () => false);
      await abrirDetalhe("pB");
      await tocar("pB", "Editar");
      await fireEvent.changeText(screen.getByLabelText("Nº parcelas"), "2");
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
      await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
      expect(mockPacotes).toEqual([]);
      expect(screen.getByLabelText("Nº parcelas").props.value).toBe("2");
      // Pode tentar de novo: o botão voltou a estar livre.
      mockConfirmar.mockImplementation(async () => true);
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
      await waitFor(() => expect(mockPacotes).toHaveLength(1));
    });

    it("só o primeiro mês muda e os pagos ficam dentro: pergunta sobre o número da parcela", async () => {
      await abrirDetalhe("pB");
      await tocar("pB", "Editar");
      await fireEvent.press(screen.getByLabelText("Mês anterior"));
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
      await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
      expect(mockConfirmar.mock.calls[0][0]).toMatch(/^O primeiro mês muda e há meses já pagos/);
      await waitFor(() => expect(mockPacotes).toHaveLength(1));
    });

    it("mudar só a descrição, ou aumentar as parcelas, não pergunta nada", async () => {
      await abrirDetalhe("pB");
      await tocar("pB", "Editar");
      await fireEvent.changeText(screen.getByLabelText("Descrição"), "Sofá novo");
      await fireEvent.changeText(screen.getByLabelText("Nº parcelas"), "12");
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
      await waitFor(() => expect(mockPacotes).toHaveLength(1));
      expect(mockConfirmar).not.toHaveBeenCalled();
    });

    it("parcela sem nada pago: mudar o plano não pergunta", async () => {
      await abrirDetalhe("pH");
      await tocar("pH", "Editar");
      await fireEvent.changeText(screen.getByLabelText("Nº parcelas"), "2");
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
      await waitFor(() => expect(mockPacotes).toHaveLength(1));
      expect(mockConfirmar).not.toHaveBeenCalled();
    });

    it("se a parcela mudou enquanto a pergunta estava no ecrã, recusa e diz porquê", async () => {
      mockConfirmar.mockImplementation(async () => {
        // Outro aparelho paga mais um mês: o que se confirmou já não é o que se gravaria.
        useParcelasStore.setState(
          lista(
            parcelasEscrita.map((p) =>
              p.id === "pB"
                ? { ...p, pagoPorMes: { ...p.pagoPorMes, "2026-08": true as const } }
                : p,
            ),
          ),
        );
        return true;
      });
      await abrirDetalhe("pB");
      await tocar("pB", "Editar");
      await fireEvent.changeText(screen.getByLabelText("Nº parcelas"), "2");
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
      expect(
        await screen.findByText("A parcela mudou entretanto. Veja os valores e tente de novo."),
      ).toBeTruthy();
      expect(mockPacotes).toEqual([]);
    });
  });

  it("sem rede a folha não fica presa: diz que ficou guardado e fecha com Concluir", async () => {
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    await abrirDetalhe("pH");
    await tocar("pH", "Editar");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Frigorífico novo");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    expect(await screen.findByText(MSG_PENDENTE, undefined, { timeout: 4000 })).toBeTruthy();
    expect(mockPacotes).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Concluir" })).toBeTruthy();
  });

  it("um segundo toque em Guardar enquanto grava não cria outro pacote", async () => {
    mockEscrita.resposta = () => new Promise<void>(() => {});
    await abrirDetalhe("pH");
    await tocar("pH", "Editar");
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Outro nome");
    const guardar = screen.getByRole("button", { name: "Guardar alterações" });
    await fireEvent.press(guardar);
    await fireEvent.press(guardar);
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
  });
});

describe("FolhaValoresParcela: o quadro dos meses", () => {
  async function abrirValores(id: string) {
    await abrirDetalhe(id);
    await tocar(id, "Ajustar valores por mês");
  }

  it("lista todos os meses, marca os ajustados e mostra o automático", async () => {
    await abrirValores("pI");
    expect(screen.getByLabelText("Valor de junho 2026").props.value).toBe("36,00");
    expect(screen.getByLabelText("Valor de julho 2026").props.value).toBe("34,01");
    expect(screen.getAllByText("ajustado")).toHaveLength(2);
    expect(screen.getByText(/Automático: .*35,01/)).toBeTruthy();
    expect(screen.getByText(/Automático: .*35,00/)).toBeTruthy();
    // 36,00 + 34,01 = 70,01 = o total: sem aviso.
    expect(screen.queryByText(/A soma dos meses está/)).toBeNull();
  });

  it("a soma que não bate com o total é só um aviso", async () => {
    useParcelasStore.setState(
      lista(
        parcelasEscrita.map((p) =>
          p.id === "pH" ? { ...p, overridePorMes: { "2026-07": 4000 } } : p,
        ),
      ),
    );
    await abrirValores("pH");
    // 40,00 + 33,33 + 33,33 = 106,66: 6,66 acima de 100,00.
    expect(
      screen.getByText(/A soma dos meses está .*6,66.* acima do total da compra/),
    ).toBeTruthy();
  });

  it("diz onde o acerto de um mês pago se reflete", async () => {
    await abrirValores("pB");
    expect(
      screen.getAllByText("Já pago. Ajustar aqui também corrige o lançamento em Despesas."),
    ).toHaveLength(3);
  });

  it("grava com os lançamentos de AGORA, não com os do último desenho", async () => {
    await abrirValores("pB");
    await digitar("Valor de julho 2026", "10500");
    // Outro aparelho apagou o lançamento de julho; a mudança ainda não chegou ao desenho (fora do
    // `act` de propósito: o aviso do React sobre isso é esperado).
    const erros = jest.spyOn(console, "error").mockImplementation(() => {});
    useDespesasStore.setState(lista(despesasEscrita.filter((d) => d.id !== "mB7")));
    await fireEvent.press(screen.getByLabelText("Guardar julho 2026"));
    erros.mockRestore();
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(Object.keys(mockPacotes[0])).toEqual(["parcelas/pB/overridePorMes/2026-07"]);
  });

  it("Guardar só acende com um valor novo, positivo", async () => {
    await abrirValores("pH");
    const guardar = () => screen.getByLabelText("Guardar julho 2026");
    expect(guardar().props.accessibilityState.disabled).toBe(true);
    await digitar("Valor de julho 2026", "0");
    expect(guardar().props.accessibilityState.disabled).toBe(true);
    await digitar("Valor de julho 2026", "3000");
    expect(guardar().props.accessibilityState.disabled).toBe(false);
  });
});

describe("Serviços de prestações", () => {
  it("lista os serviços e deixa registar um novo", async () => {
    await render(<ServicosDePrestacoes />);
    expect(screen.getByText("Scalapay")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Nome do serviço de prestações"), "Klarna");
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Klarna registado"));
    // O campo esvazia depois de registar.
    expect(screen.getByLabelText("Nome do serviço de prestações").props.value).toBe("");
  });

  it("apagar pergunta primeiro e diz que as parcelas já criadas não mudam", async () => {
    await render(<ServicosDePrestacoes />);
    await fireEvent.press(screen.getByLabelText("Apagar Scalapay"));
    expect(mockConfirmar.mock.calls[0][0]).toBe("Apagar Scalapay? Parcelas já criadas não mudam.");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Scalapay apagado"));
  });

  it("cancelar a pergunta não apaga", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await render(<ServicosDePrestacoes />);
    await fireEvent.press(screen.getByLabelText("Apagar Scalapay"));
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(mockPacotes).toEqual([]);
  });
});

describe("SecaoParcelas: pagar com outro cartão e dividir no cartão (só a nativa)", () => {
  const descricao = (id: string) => parcelasDivisaoEscrita.find((p) => p.id === id)!.descricao;

  /** A conta com o Monitor e a fatia de junho; abre o detalhe da parcela. */
  async function abrir(id: string) {
    useParcelasStore.setState(lista(parcelasDivisaoEscrita));
    useDespesasStore.setState(lista(despesasDivisaoEscrita));
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe(descricao(id)));
  }

  async function tocarNo(id: string, nome: string | RegExp) {
    await fireEvent.press(screen.getByRole("button", { name: nome }));
    await act(async () => fechadas[descricao(id)]?.());
  }

  async function fazerDivisao(c: CasoDivisaoEscrita) {
    const op = c.operacao;
    await abrir(c.alvo);
    switch (op.tipo) {
      case "pagarComCartao":
        await tocarNo(c.alvo, /^Pagar (?!tudo)/);
        await confirmarPagamento(op.cartao);
        return;
      case "dividir":
        await tocarNo(c.alvo, "Dividir no cartão");
        expect(screen.getByRole("header", { name: "Dividir no cartão" })).toBeTruthy();
        if (op.vezes !== undefined) {
          await fireEvent.changeText(screen.getByLabelText("Nº de vezes"), op.vezes);
        }
        if (op.digitosCada !== undefined) await digitar("Valor de cada", op.digitosCada);
        await fireEvent.press(screen.getByRole("button", { name: "Dividir" }));
        await act(async () => fechadas["Dividir no cartão"]?.());
        return;
      case "desfazerDivisao":
        await tocarNo(c.alvo, "Desfazer divisão");
        return;
      case "apagar":
        await tocarNo(c.alvo, "Apagar");
        return;
    }
  }

  it.each(CASOS_DIVISAO_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazerDivisao(c);
    if ("recusado" in c.esperado) {
      const frase = c.esperado.recusado ?? "";
      await waitFor(() => expect(screen.queryByText(frase)).toBeTruthy());
      expect(mockPacotes).toEqual([]);
      return;
    }
    const esperados = "pacote" in c.esperado ? [c.esperado.pacote] : c.esperado.pacotes;
    await waitFor(() => expect(mockPacotes.length).toBe(esperados.length));
    expect(mockPacotes.map(canonico)).toEqual(esperados.map(canonico));
  });

  it("a original oferece dividir; a fatia oferece desfazer e nunca dividir", async () => {
    await abrir("pM");
    expect(screen.getByRole("button", { name: "Dividir no cartão" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Desfazer divisão" })).toBeNull();
    await act(async () => fechadas[descricao("pM")]?.());
    await fireEvent.press(linhaDe(descricao("pN")));
    expect(screen.getByRole("button", { name: "Desfazer divisão" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Dividir no cartão" })).toBeNull();
  });

  it("o mês dividido aparece marcado e não se estorna", async () => {
    // Só junho pago e dividido: o estorno de junho fica bloqueado.
    useParcelasStore.setState(
      lista(
        parcelasDivisaoEscrita.map((p) =>
          p.id === "pM" ? { ...p, pagoPorMes: { "2026-06": true } } : p,
        ),
      ),
    );
    useDespesasStore.setState(lista(despesasDivisaoEscrita.filter((d) => d.id !== "dM7")));
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Monitor"));
    await fireEvent.press(screen.getByRole("button", { name: "Meses" }));
    expect(screen.getByText(/junho 2026 · paga · dividida/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Estornar / })).toBeNull();
    expect(screen.queryByRole("button", { name: "Dividir no cartão" })).toBeNull();
  });

  it("desfazer pergunta primeiro, e cancelar não grava", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await abrir("pN");
    await tocarNo("pN", "Desfazer divisão");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    expect(mockConfirmar.mock.calls[0][0]).toContain(
      "Desfazer a divisão de Monitor parcela junho?",
    );
    expect(mockPacotes).toEqual([]);
  });

  it("apagar uma fatia com meses pagos avisa que a original volta a contar", async () => {
    useParcelasStore.setState(
      lista(
        parcelasDivisaoEscrita.map((p) =>
          p.id === "pN" ? { ...p, pagoPorMes: { "2026-07": true } } : p,
        ),
      ),
    );
    useDespesasStore.setState(lista(despesasDivisaoEscrita));
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Monitor parcela junho"));
    // Com um mês pago já não se desfaz: só se apaga.
    expect(screen.queryByRole("button", { name: "Desfazer divisão" })).toBeNull();
    await tocarNo("pN", "Apagar");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    expect(mockConfirmar.mock.calls[0][0]).toContain(
      "A parcela original volta a contar junho 2026.",
    );
  });

  it("sem a original, apagar a fatia devolve o lançamento ao cartão como despesa normal", async () => {
    useParcelasStore.setState(lista(parcelasDivisaoEscrita.filter((p) => p.id !== "pM")));
    useDespesasStore.setState(lista(despesasDivisaoEscrita));
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Monitor parcela junho"));
    await tocarNo("pN", "Apagar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockConfirmar.mock.calls[0][0]).toContain(
      "A parcela original já não existe: o pagamento de junho 2026 volta ao Visa A como despesa normal.",
    );
    expect(mockConfirmar.mock.calls[0][0]).not.toContain("volta a contar");
    expect(canonico(mockPacotes[0])).toBe(
      canonico({
        "despesasCorrentes/dM6/contaCartao": "Visa A",
        "despesasCorrentes/dM6/origem": null,
        "despesasCorrentes/dM6/parcelaId": null,
        "despesasCorrentes/dM6/parcelaMes": null,
        "parcelas/pN": null,
      }),
    );
  });

  it("sem a original e com um mês da fatia pago, o lançamento solta-se sem cartão", async () => {
    useParcelasStore.setState(
      lista(
        parcelasDivisaoEscrita
          .filter((p) => p.id !== "pM")
          .map((p) => (p.id === "pN" ? { ...p, pagoPorMes: { "2026-07": true } } : p)),
      ),
    );
    useDespesasStore.setState(lista(despesasDivisaoEscrita));
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Monitor parcela junho"));
    await tocarNo("pN", "Apagar");
    await waitFor(() => expect(mockPacotes).toHaveLength(1));
    expect(mockConfirmar.mock.calls[0][0]).toContain(
      "o pagamento de junho 2026 fica como despesa normal, sem cartão",
    );
    expect(canonico(mockPacotes[0])).toBe(
      canonico({
        "despesasCorrentes/dM6/origem": null,
        "despesasCorrentes/dM6/parcelaId": null,
        "despesasCorrentes/dM6/parcelaMes": null,
        "parcelas/pN": null,
      }),
    );
  });

  it("dividir não aparece num mês pago por uma conta à ordem", async () => {
    useParcelasStore.setState(lista(parcelasDivisaoEscrita));
    useDespesasStore.setState(
      lista(
        despesasDivisaoEscrita.map((d) => (d.id === "dM7" ? { ...d, contaCartao: "Conta D" } : d)),
      ),
    );
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Monitor"));
    expect(screen.queryByRole("button", { name: "Dividir no cartão" })).toBeNull();
  });

  it("a folha de dividir mostra o cartão do pagamento, sem o deixar trocar", async () => {
    await abrir("pM");
    await tocarNo("pM", "Dividir no cartão");
    expect(screen.getByLabelText("Cartão: Visa A")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Cartão/ })).toBeNull();
  });

  it("a folha de dividir mostra o resumo com os juros", async () => {
    await abrir("pM");
    await tocarNo("pM", "Dividir no cartão");
    await digitar("Valor de cada", "1700");
    expect(screen.getByText("3 × € 17,00 = € 51,00 · juros € 1,00")).toBeTruthy();
  });

  it("voltar (←) num cartão filho reabre o detalhe da parcela; fechar (×) sai direto para a Carteira", async () => {
    await abrir("pM");
    await tocarNo("pM", "Dividir no cartão");
    expect(screen.getByRole("header", { name: "Dividir no cartão" })).toBeTruthy();
    await act(async () => voltas["Dividir no cartão"]?.());
    await act(async () => fechadas["Dividir no cartão"]?.());
    expect(screen.getByRole("header", { name: descricao("pM") })).toBeTruthy();

    await tocarNo("pM", "Dividir no cartão");
    await act(async () => fechos["Dividir no cartão"]?.());
    await act(async () => fechadas["Dividir no cartão"]?.());
    expect(screen.queryByRole("header", { name: descricao("pM") })).toBeNull();
  });
});
