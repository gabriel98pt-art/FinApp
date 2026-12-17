// A escrita das Definições gerais na app nativa (P9a): Modo discreto, Veículo (módulo e tipo), Moeda
// da conta e Tema (o Módulo TVDE saiu da nativa, ver `CASOS` abaixo). Os casos são
// os de `testes/casosDefinicoesGerais.ts` (conta fictícia, pacote e aviso escritos à mão): o pacote que o
// ecrã grava e o aviso que a pessoa vê têm de ser IGUAIS, byte a byte, aos da web
// (`pages/DefinicoesGeraisParidade.test.tsx`) e aos que os serviços dão sozinhos
// (`services/definicoesGerais.test.ts`). Só o ponto de escrita e o servidor são simulados: o serviço
// de configuração, o limite de espera e a lógica pura partilhada correm a sério.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import {
  CASOS_DEFINICOES_GERAIS,
  contaDoCasoDefinicoes,
  VALORES_NUNCA_OFERECIDOS,
  type CasoDefinicoes,
} from "@partilhado/testes/casosDefinicoesGerais";
import { TIPOS_VEICULO } from "@partilhado/constants/veiculoPadrao";
import { MOEDAS } from "@partilhado/utils/dados/montarDefinicoes";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import {
  alternarModoDiscreto,
  alternarModuloVeiculo,
  mudarMoeda,
  mudarTipoVeiculo,
} from "../registo/registarDefinicoes";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import * as modoDemo from "../sessao/modoDemo";
import EcraDefinicoes from "./EcraDefinicoes";
import { OPCOES_TEMA_CORES, useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

// O modo do aparelho (só o modo demo o lê: a app segue-o).
const mockAparelho = { modo: "light" as "light" | "dark" };
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  default: () => mockAparelho.modo,
}));

const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = { resposta: (): Promise<void> => Promise.resolve(), ligado: true };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {}),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub = "") => {
    mockPacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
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
jest.mock("firebase/database", () => ({ onValue: jest.fn(), ref: () => ({}), update: jest.fn() }));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
const mockRegistarErro = jest.fn(async () => {});
jest.mock("@partilhado/services/erroService", () => ({
  registrarErro: (...a: unknown[]) => mockRegistarErro(...(a as [])),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: 0, quarentena: [] }),
}));
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta, com um `testID` para
// achar o que está dentro de cada uma.
const mockTamanhos: Record<string, string | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; children: unknown; tamanho?: string }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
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
    default: (props: { aberta: boolean; titulo: string; children: unknown; tamanho?: string }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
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
    default: (props: { aberta: boolean; titulo: string; children: unknown }) =>
      props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});

// Guarda o `aoAlternar` mais recente que o ecrã deu a cada interruptor (a linha de verdade desenha).
const mockUltimosToques: Record<string, () => void> = {};
jest.mock("../componentes/LinhaInterruptor", () => {
  const real = jest.requireActual("../componentes/LinhaInterruptor");
  return {
    __esModule: true,
    default: (props: { titulo: string; aoAlternar: () => void }) => {
      mockUltimosToques[props.titulo] = props.aoAlternar;
      return <real.default {...props} />;
    },
  };
});

function carregar(ajuste: Parameters<typeof contaDoCasoDefinicoes>[0] = {}, extra = {}) {
  useCfgStore.setState({
    cfg: { ...contaDoCasoDefinicoes(ajuste), ...extra },
    carregado: true,
    erro: false,
  });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.ligado = true;
});

const folha = (titulo: string) => within(screen.getByTestId(`folha:${titulo}`));
const rotuloMoeda = (v: string) => MOEDAS.find((m) => m.valor === v)?.rotulo ?? v;
const rotuloTipo = (v: string) => TIPOS_VEICULO.find((t) => t.valor === v)?.rotulo ?? v;
const opcoesVeiculo = () => screen.getByRole("button", { name: /^Opções do veículo, / });
const TITULO_FOLHA_VEICULO = "Opções do veículo";

/** A função `aoAlternar` que o ecrã deu ao interruptor NESTE instante; guardá-la e chamá-la depois
 *  de a store mudar é o toque de um redesenho atrasado (a função do ecrã de antes da mudança). */
function aoAlternarDe(titulo: string): () => void {
  const aoAlternar = mockUltimosToques[titulo];
  if (!aoAlternar) throw new Error(`Sem interruptor «${titulo}».`);
  return aoAlternar;
}

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoDefinicoes) {
  carregar(c.ajuste);
  await render(<EcraDefinicoes />);
  const op = c.operacao;
  // Um valor que o Seletor nunca oferece: o ecrã não o consegue pedir (vai-se direto ao registo).
  if (c.forcado) return;

  switch (op.tipo) {
    case "discreto":
      await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
      return;
    case "moduloVeiculo":
      // O interruptor está nas Definições, sem folha.
      await fireEvent.press(screen.getByRole("switch", { name: "Veículo" }));
      return;
    case "tipoVeiculo":
      await fireEvent.press(opcoesVeiculo());
      await fireEvent.press(
        folha(TITULO_FOLHA_VEICULO).getByRole("radio", { name: rotuloTipo(op.valor) }),
      );
      return;
    case "moeda":
      await fireEvent.press(screen.getByRole("button", { name: /^Moeda da conta, / }));
      await fireEvent.press(
        folha("Moeda da conta").getByRole("button", { name: rotuloMoeda(op.valor) }),
      );
      return;
    case "tema":
      // A linha «Claro ou escuro» saiu no T3: o modo vem do tema escolhido.
      throw new Error("O modo claro ou escuro já não se escolhe nas Definições.");
  }
}

/** Chama o registo com um valor que o ecrã não consegue pedir. */
function pedirForcado(c: CasoDefinicoes) {
  const op = c.operacao;
  if (op.tipo === "moeda") return mudarMoeda("A", op.valor);
  if (op.tipo === "tipoVeiculo") return mudarTipoVeiculo("A", op.valor);
  throw new Error(`Caso forçado sem registo: ${c.nome}`);
}

// O TVDE saiu da nativa (tem app própria); os casos dele ficam só para a web. O mesmo vale para o
// «Claro ou escuro» (`tema`): cada tema é claro ou escuro e a linha saiu das Definições (lote T3).
// O mesmo para o «Início da semana»: saiu das Definições com a vista por semana (lote S).
const CASOS = CASOS_DEFINICOES_GERAIS.filter(
  (c) =>
    c.operacao.tipo !== "tvde" && c.operacao.tipo !== "tema" && c.operacao.tipo !== "inicioSemana",
);

describe("EcraDefinicoes: a escrita dá os pacotes e os avisos da web, byte a byte, em cada caso", () => {
  it.each(CASOS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      const r = await pedirForcado(c);
      expect(r).toEqual({ estado: "invalido", erro: c.esperado.recusado });
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    if ("semPacote" in c.esperado) {
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      expect(mostrarToast).not.toHaveBeenCalled();
      return;
    }
    const { pacote, aviso } = c.esperado;
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(pacote)]);
    // UM valor absoluto. Como na web, `atualizarConfig` não faz ponto de desfazer: as preferências
    // não entram no histórico.
    expect(Object.keys(mockPacotes[0])).toHaveLength(1);
    expect(mockSnapshot).not.toHaveBeenCalled();
    if (aviso === null) expect(mostrarToast).not.toHaveBeenCalled();
    else await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(aviso));
  });
});

describe("o ecrã", () => {
  it("tem as secções Geral, Registo, Veículo, Aparência e Dados, sem linhas «Em breve»", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    for (const t of ["Geral", "Registo", "Veículo", "Aparência", "Dados"]) {
      expect(screen.getByRole("header", { name: t })).toBeTruthy();
    }
    expect(screen.queryByText(/Em breve/i)).toBeNull();
    expect(screen.queryByRole("switch", { name: "Módulo TVDE" })).toBeNull();
    expect(screen.getByRole("switch", { name: "Modo discreto" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Veículo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Opções do veículo, Elétrico" })).toBeTruthy();
    // O modo vem do tema: a linha «Claro ou escuro» saiu (T3) e o Tema diz o nome e o modo.
    expect(screen.queryByText("Claro ou escuro")).toBeNull();
    expect(screen.getByRole("button", { name: "Tema, Terracota · Claro" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Moeda da conta, Euro (€)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Caixa de saída, Tudo enviado" })).toBeTruthy();
  });

  // A vista por semana saiu (lote S); `cfg.diaInicioSemana` fica nos dados para o calendário.
  it("já não tem a linha «Início da semana»", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    expect(screen.queryByText("Início da semana")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Início da semana/ })).toBeNull();
  });

  it("no modo demo a app segue o aparelho: o tema é o Anel claro ou o Anel laranja, mesmo com outro guardado", async () => {
    const demo = jest.spyOn(modoDemo, "demoLigado").mockReturnValue(true);
    carregar();
    useTemaEscolhidoStore.setState({ tema: "ameixa" });
    mockAparelho.modo = "light";
    const { unmount } = await render(<EcraDefinicoes />);
    expect(screen.getByRole("button", { name: "Tema, Anel claro · Claro" })).toBeTruthy();
    await unmount();
    mockAparelho.modo = "dark";
    await render(<EcraDefinicoes />);
    expect(screen.getByRole("button", { name: "Tema, Anel laranja · Escuro" })).toBeTruthy();
    demo.mockRestore();
  });

  it("os interruptores dizem o estado e têm alvo de pelo menos 44", async () => {
    carregar({ modoDiscreto: true });
    await render(<EcraDefinicoes />);
    const discreto = screen.getByRole("switch", { name: "Modo discreto" });
    expect(discreto.props.accessibilityState).toMatchObject({ checked: true });
    expect(discreto).toHaveStyle({ minHeight: 56 });
  });

  it("mostra o valor que a conta tem (dólar, híbrido)", async () => {
    carregar({ currency: "USD", tipoVeiculo: "hibrido" });
    await render(<EcraDefinicoes />);
    expect(screen.getByRole("button", { name: "Moeda da conta, Dólar ($)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Opções do veículo, Híbrido" })).toBeTruthy();
  });

  it("o interruptor grava o contrário do que a CONFIGURAÇÃO tem agora, não do que o ecrã mostrava", async () => {
    carregar({ modoDiscreto: false });
    await render(<EcraDefinicoes />);
    // Outro aparelho ligou-o entretanto e a store já o sabe.
    await act(async () => {
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, modoDiscreto: true } });
    });
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/modoDiscreto": false }]));
  });

  // Os interruptores NÃO podem gravar o que o ecrã viu: gravam o contrário do que a store tem no
  // instante do toque. O toque de um redesenho atrasado (a função de antes da mudança) é o que
  // distingue o ecrã da store: com a mutação «o interruptor lê o valor do ecrã» este falha.
  it.each([["Modo discreto", "modoDiscreto", "cfg/modoDiscreto", false]] as const)(
    "%s: um toque com o redesenho atrasado grava o contrário da STORE, não do ecrã",
    async (nome, campo, chave, inicial) => {
      carregar({ [campo]: inicial });
      await render(<EcraDefinicoes />);
      const aoTocarAntigo = aoAlternarDe(nome);
      // Outro aparelho mudou-o entretanto; o ecrã redesenha-se com o valor novo...
      await act(async () => {
        useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, [campo]: !inicial } });
      });
      expect(screen.getByRole("switch", { name: nome }).props.accessibilityState).toMatchObject({
        checked: !inicial,
      });
      // ...mas o toque que chega é o da função de ANTES (ainda com o valor velho).
      await act(async () => aoTocarAntigo());
      await waitFor(() => expect(mockPacotes).toEqual([{ [chave]: inicial }]));
    },
  );

  it("Veículo: um toque com o redesenho atrasado grava o contrário da STORE", async () => {
    carregar({ showVeiculo: true });
    await render(<EcraDefinicoes />);
    const aoTocarAntigo = aoAlternarDe("Veículo");
    await act(async () => {
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, showVeiculo: false } });
    });
    await act(async () => aoTocarAntigo());
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/showVeiculo": true }]));
  });

  it("as Opções do veículo só aparecem com o Veículo ligado", async () => {
    carregar({ showVeiculo: false });
    await render(<EcraDefinicoes />);
    expect(screen.getByRole("switch", { name: "Veículo" }).props.accessibilityState).toMatchObject({
      checked: false,
    });
    expect(screen.queryByRole("button", { name: /^Opções do veículo/ })).toBeNull();
    await act(async () => {
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, showVeiculo: true } });
    });
    expect(screen.getByRole("button", { name: /^Opções do veículo, / })).toBeTruthy();
  });

  it("a folha das opções mostra a motorização com visto e fica desligada se o módulo desligar", async () => {
    carregar({ showVeiculo: true, tipoVeiculo: "combustao" });
    await render(<EcraDefinicoes />);
    await fireEvent.press(opcoesVeiculo());
    const f = folha(TITULO_FOLHA_VEICULO);
    expect(f.getByRole("radio", { name: "Combustão" }).props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(f.getByRole("radio", { name: "Elétrico" }).props.accessibilityState).toMatchObject({
      checked: false,
    });
    await act(async () => {
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, showVeiculo: false } });
    });
    expect(
      folha(TITULO_FOLHA_VEICULO).getByRole("radio", { name: "Elétrico" }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });

  it("a folha das opções rola com letra muito grande (senão a motorização ficava fora de alcance)", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(opcoesVeiculo());
    expect(mockTamanhos[TITULO_FOLHA_VEICULO]).toBe("conteudo");
    await definirEscalaDeLetra(ESCALA_GRANDE);
    expect(mockTamanhos[TITULO_FOLHA_VEICULO]).toBe("grande");
    await definirEscalaDeLetra(ESCALA_NORMAL);
  });

  it("a linha Tema escolhe um dos 12 temas, só no aparelho, e diz o nome e o modo do atual", async () => {
    carregar();
    useTemaEscolhidoStore.setState({ tema: "anel-laranja" });
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Tema, Anel laranja · Escuro" }));
    for (const nome of OPCOES_TEMA_CORES.map((o) => o.rotulo)) {
      expect(folha("Tema").getByRole("radio", { name: nome })).toBeTruthy();
    }
    await fireEvent.press(folha("Tema").getByRole("radio", { name: "Noite azul" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("noite-azul");
    // A folha fica aberta (a app atrás é a pré-visualização) e a linha passa a dizer o novo tema.
    expect(screen.getByTestId("folha:Tema")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tema, Noite azul · Escuro" })).toBeTruthy();
    // O modo é o do tema: para o Céu passa a Claro.
    await fireEvent.press(folha("Tema").getByRole("radio", { name: "Céu" }));
    expect(screen.getByRole("button", { name: "Tema, Céu · Claro" })).toBeTruthy();
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("as Cores do aplicativo só aparecem nos dois Terracota", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    expect(screen.getByRole("button", { name: "Cores do aplicativo" })).toBeTruthy();
    await act(async () => useTemaEscolhidoStore.setState({ tema: "terracota-escura" }));
    expect(screen.getByRole("button", { name: "Cores do aplicativo" })).toBeTruthy();
    await act(async () => useTemaEscolhidoStore.setState({ tema: "papel-e-tinta" }));
    expect(screen.queryByRole("button", { name: "Cores do aplicativo" })).toBeNull();
  });

  it("o tema é só do aparelho: escolher um não grava nada na conta", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: /^Tema, / }));
    await fireEvent.press(folha("Tema").getByRole("radio", { name: "Grafite" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("grafite");
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("a Caixa de saída continua a abrir a rota «caixa»", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Caixa de saída, Tudo enviado" }));
    expect(jest.requireMock("../navegacao/irPara").irPara).toHaveBeenCalledWith("caixa");
  });
});

describe("os interruptores do registo leem a store NO INSTANTE da chamada, sem ecrã", () => {
  it.each([
    ["Modo discreto", alternarModoDiscreto, "modoDiscreto", "cfg/modoDiscreto"],
    ["Módulo Veículo", alternarModuloVeiculo, "showVeiculo", "cfg/showVeiculo"],
  ] as const)(
    "%s grava o contrário do que a store tem, cada vez",
    async (_nome, alternar, campo, chave) => {
      carregar();
      const atual = (): boolean => useCfgStore.getState().cfg[campo];
      const antes = atual();
      await alternar("A");
      expect(mockPacotes.at(-1)).toEqual({ [chave]: !antes });
      // A store muda por outro lado (outro aparelho): a chamada seguinte já parte do valor novo.
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, [campo]: antes } });
      await alternar("A");
      expect(mockPacotes.at(-1)).toEqual({ [chave]: !antes });
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, [campo]: !antes } });
      await alternar("A");
      expect(mockPacotes.at(-1)).toEqual({ [chave]: antes });
      expect(mockPacotes).toHaveLength(3);
    },
  );
});

describe("recusas", () => {
  it("configuração por carregar: não grava e diz porquê", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await act(async () => useCfgStore.setState({ carregado: false }));
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        expect.stringMatching(/Alguns valores não sincronizaram/),
      ),
    );
    expect(mockPacotes).toEqual([]);
  });

  it.each([
    ["Modo discreto", () => alternarModoDiscreto("A")],
    ["Módulo Veículo", () => alternarModuloVeiculo("A")],
    ["Moeda", () => mudarMoeda("A", "BRL")],
    ["Tipo de veículo", () => mudarTipoVeiculo("A", "hibrido")],
  ])("%s com a configuração com erro de sincronização: não grava", async (_nome, pedir) => {
    carregar();
    useCfgStore.setState({ erro: true });
    const r = await pedir();
    expect(r).toMatchObject({ estado: "invalido" });
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("sem sessão: avisa e não grava", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await act(async () => useAuthStore.setState({ sessao: null }));
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });

  it("se o servidor recusar dentro do limite, a frase vai para o toast e deixa repetir", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("Nome de teste recusado."));
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Nome de teste recusado."));
    expect(mockRegistarErro).toHaveBeenCalled();
    mockEscrita.resposta = () => Promise.resolve();
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    await waitFor(() => expect(mockPacotes.length).toBe(2));
  });

  it.each(VALORES_NUNCA_OFERECIDOS.moeda.map((v) => [v] as const))(
    "moeda %j: recusada, nada grava",
    async (v) => {
      carregar();
      expect(await mudarMoeda("A", v)).toEqual({ estado: "invalido", erro: "Valor inválido." });
      expect(mockPacotes).toEqual([]);
    },
  );
  it.each(VALORES_NUNCA_OFERECIDOS.tipoVeiculo.map((v) => [v] as const))(
    "tipo de veículo %j: recusado, nada grava",
    async (v) => {
      carregar();
      expect(await mudarTipoVeiculo("A", v)).toEqual({
        estado: "invalido",
        erro: "Valor inválido.",
      });
      expect(mockPacotes).toEqual([]);
    },
  );
});

describe("um pedido de cada vez por controlo", () => {
  it("um segundo toque no mesmo interruptor não pede outra vez, e ele fica desligado", async () => {
    const acabar: (() => void)[] = [];
    mockEscrita.resposta = () => new Promise<void>((r) => acabar.push(r));
    carregar();
    await render(<EcraDefinicoes />);
    const discreto = screen.getByRole("switch", { name: "Modo discreto" });
    await fireEvent.press(discreto);
    await fireEvent.press(discreto);
    await fireEvent.press(discreto);
    expect(mockPacotes).toEqual([{ "cfg/modoDiscreto": true }]);
    expect(
      screen.getByRole("switch", { name: "Modo discreto" }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    await act(async () => acabar.forEach((f) => f()));
    await waitFor(() =>
      expect(
        screen.getByRole("switch", { name: "Modo discreto" }).props.accessibilityState,
      ).toMatchObject({ disabled: false }),
    );
  });

  it("os outros controlos continuam livres enquanto um pedido corre", async () => {
    const acabar: (() => void)[] = [];
    mockEscrita.resposta = () => new Promise<void>((r) => acabar.push(r));
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    await fireEvent.press(screen.getByRole("button", { name: /^Moeda da conta, / }));
    await fireEvent.press(folha("Moeda da conta").getByRole("button", { name: "Real (R$)" }));
    expect(mockPacotes).toEqual([{ "cfg/modoDiscreto": true }, { "cfg/currency": "BRL" }]);
    await act(async () => acabar.forEach((f) => f()));
  });

  it("o seletor da moeda fica desligado enquanto o pedido corre", async () => {
    const acabar: (() => void)[] = [];
    mockEscrita.resposta = () => new Promise<void>((r) => acabar.push(r));
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: /^Moeda da conta, / }));
    await fireEvent.press(folha("Moeda da conta").getByRole("button", { name: "Real (R$)" }));
    expect(mockPacotes).toEqual([{ "cfg/currency": "BRL" }]);
    expect(
      screen.getByRole("button", { name: /^Moeda da conta, / }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    await act(async () => acabar.forEach((f) => f()));
  });
});

describe("sem rede: a gravação passa os 2 s e diz que ficou guardado", () => {
  it("o Modo discreto não tem aviso de sucesso, mas o «guardado no telemóvel» aparece", async () => {
    // O limite de espera é real (2 s): uma escrita que nunca responde passa-o.
    mockEscrita.resposta = () => new Promise<void>(() => {});
    mockEscrita.ligado = false;
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_PENDENTE), {
      timeout: 4000,
    });
    expect(mockPacotes).toEqual([{ "cfg/modoDiscreto": true }]);
    expect((mostrarToast as jest.Mock).mock.calls).toEqual([[MSG_PENDENTE]]);
  });
});
