// As Cores do aplicativo na app nativa (P9c): a folha «Editar cores» das Definições. Os casos são os
// de `testes/casosCoresApp.ts` (conta fictícia, pacote escrito à mão): o pacote que o ecrã grava, o
// aviso (nenhum) e o ponto de desfazer têm de ser IGUAIS, byte a byte, aos da web
// (`components/PainelCoresAppParidade.test.tsx`) e aos que os serviços dão sozinhos
// (`services/coresApp.test.ts`). Só o ponto de escrita e o servidor são simulados: os serviços de
// configuração, o limite de espera e a lógica pura partilhada correm a sério.
import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { ROTULO_TOKEN, CORES_GRELHA } from "@partilhado/utils/dados/montarDefinicoes";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import {
  CASOS_ESCRITA_CORES_APP,
  type CasoEscritaCoresApp,
} from "@partilhado/testes/casosCoresApp";
import type { TokenCorApp } from "@partilhado/types";
import { escolherCorApp } from "../registo/registarPersonalizacao";
import { claro, escuro } from "../tema";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import EcraDefinicoes from "./EcraDefinicoes";
import { BOTAO_DE_COR } from "../componentes/nomesAcessiveisDeTeste";
import { nomeDaCor } from "../componentes/nomesAcessiveis";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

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
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: 0, quarentena: [] }),
}));
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
// O sino traz o hook das notificações, que não interessa aqui: só o mapa de ícones por tipo.
jest.mock("../componentes/SinoNotificacoes", () => ({
  ...jest.requireActual("../componentes/SinoNotificacoes"),
  __esModule: true,
  default: () => null,
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta, com um `testID`.
const mockTamanhos: Record<string, string | undefined> = {};
const mockFechar: Record<string, (() => void) | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      tamanho?: string;
      aoFechar?: () => void;
    }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      mockFechar[props.titulo] = props.aoFechar;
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
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      tamanho?: string;
      aoFechar?: () => void;
    }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      mockFechar[props.titulo] = props.aoFechar;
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
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      tamanho?: string;
      aoFechar?: () => void;
    }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      mockFechar[props.titulo] = props.aoFechar;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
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

function carregar(coresApp?: unknown, modo: "dark" | "light" = "dark") {
  useTemaEscolhidoStore.setState({ tema: modo === "dark" ? "terracota-escura" : "terracota" });
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, showVeiculo: true, coresApp } as never,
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
afterEach(async () => {
  await act(async () => {
    useTemaEscolhidoStore.setState({ tema: "terracota" });
    useCfgStore.setState({ cfg: CONFIG_PADRAO });
  });
});

const folha = (titulo: string) => within(screen.getByTestId(`folha:${titulo}`));
const rotulo = (token: string) => ROTULO_TOKEN[token as TokenCorApp];
const abrirFolha = async () => {
  await fireEvent.press(screen.getByRole("button", { name: "Cores do aplicativo" }));
  return folha("Editar cores");
};
const estilo = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoEscritaCoresApp) {
  carregar(c.ajuste, c.modo === "light" ? "light" : "dark");
  await render(<EcraDefinicoes />);
  // Um valor que o painel nunca oferece: o ecrã não o consegue pedir (vai-se direto ao registo).
  if (c.forcado) return;
  const f = await abrirFolha();
  await fireEvent.press(f.getByRole("button", { name: `Cor de ${rotulo(c.token)}` }));
  await fireEvent.press(
    folha(`Cor de ${rotulo(c.token)}`).getByRole("button", {
      name: c.cor ? `Cor ${nomeDaCor(c.cor)}` : "Cor automática",
    }),
  );
}

// O Terracota claro de T1 (fundos mais escuros) reprova o verde-azulado escuro que a web aceita: este caso
// da web fica fora daqui e tem o seu teste próprio logo a seguir.
const CASO_QUE_O_NOVO_CLARO_REPROVA = "Claro, Positivo: verde-azulado escuro";

describe("EcraDefinicoes: a escrita das Cores do aplicativo dá os pacotes da web, byte a byte", () => {
  it.each(
    CASOS_ESCRITA_CORES_APP.filter((c) => c.nome !== CASO_QUE_O_NOVO_CLARO_REPROVA).map(
      (c) => [c.nome, c] as const,
    ),
  )("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      const r = await escolherCorApp("A", c.modo, c.token, c.cor);
      expect(r).toEqual({ estado: "invalido", erro: c.esperado.recusado });
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM valor absoluto de uma folha: nunca a `coresApp` inteira nem a `cfg`.
    expect(Object.keys(mockPacotes[0])).toHaveLength(1);
    // UM ponto de desfazer (o serviço, como na web); a web não avisa o sucesso, e a nativa também não.
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(mostrarToast).not.toHaveBeenCalled();
  });
});

describe("o verde-azulado escuro no Terracota claro novo", () => {
  it("fica desligado (contraste insuficiente) e o registo recusa-o", async () => {
    carregar(undefined, "light");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    await fireEvent.press(f.getByRole("button", { name: "Cor de Positivo" }));
    const reprovada = folha("Cor de Positivo").getByRole("button", {
      name: "Cor verde petróleo, contraste insuficiente",
    });
    expect(reprovada.props.accessibilityState).toMatchObject({ disabled: true });
    expect(await escolherCorApp("A", "light", "grn", "#0f766e")).toMatchObject({
      estado: "invalido",
    });
    expect(mockPacotes).toEqual([]);
  });
});

describe("a folha «Editar cores»", () => {
  it("está em Aparência, antes da cor do botão flutuante, e abre sem escrever nada", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    const botoes = screen.getAllByRole("button").map((b) => b.props.accessibilityLabel);
    expect(botoes.indexOf("Cores do aplicativo")).toBeGreaterThan(-1);
    expect(botoes.indexOf("Cores do aplicativo")).toBeLessThan(
      botoes.indexOf("Cor do botão flutuante"),
    );
    await abrirFolha();
    expect(mockPacotes).toEqual([]);
  });

  it("traz a amostra, a nota do tema e as cinco linhas com o nome de cada token", async () => {
    carregar(undefined, "dark");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    for (const t of ["Selecionado", "+ € 120,00", "− € 80,00", "Atenção"])
      expect(f.getByText(t, { hidden: true })).toBeTruthy();
    expect(
      f.getByText(
        "Vale para o tema escuro. Para acertar o outro, troque de tema e abra este painel de novo.",
      ),
    ).toBeTruthy();
    for (const nome of ["Destaque", "Positivo", "Negativo", "Alerta", "Roxo"]) {
      expect(f.getByText(nome)).toBeTruthy();
      expect(f.getByRole("button", { name: `Cor de ${nome}` })).toBeTruthy();
    }
    expect(f.queryByText("personalizada")).toBeNull();
  });

  it("a nota diz «claro» no tema claro", async () => {
    carregar(undefined, "light");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    expect(f.getByText(/^Vale para o tema claro\./)).toBeTruthy();
  });

  it("«personalizada» só aparece nos tokens com cor DESTE tema", async () => {
    carregar({ dark: { blu: "#f97316", red: "#f87171" }, light: { grn: "#0f766e" } }, "dark");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    expect(f.getAllByText("personalizada")).toHaveLength(2);
  });

  it("um valor inválido na conta não conta como personalizado e não rebenta", async () => {
    carregar({ dark: { blu: "#12", grn: 5, red: ["#fff"], ylw: null, pur: "roxo" } }, "dark");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    expect(f.queryByText("personalizada")).toBeNull();
    // A amostra mostra o padrão.
    expect(estilo(f.getByText("Selecionado", { hidden: true }))).toMatchObject({
      backgroundColor: escuro.destaque,
    });
  });

  it("a amostra e a nota seguem o tema e as cores da conta, logo que a store muda", async () => {
    carregar(undefined, "dark");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    expect(estilo(f.getByText("Selecionado", { hidden: true }))).toMatchObject({
      backgroundColor: escuro.destaque,
      color: escuro.sobreDestaque,
    });
    // O eco local do SDK: a store já tem a escolha, sem esperar pelo servidor.
    await act(async () =>
      useCfgStore.setState({
        cfg: {
          ...CONFIG_PADRAO,
          coresApp: { dark: { blu: "#f97316", grn: "#14b8a6", red: "#f87171", ylw: "#facc15" } },
        } as never,
      }),
    );
    expect(estilo(f.getByText("Selecionado", { hidden: true }))).toMatchObject({
      backgroundColor: "#f97316",
      // `--on-blu` não muda com o acento.
      color: escuro.sobreDestaque,
    });
    expect(estilo(f.getByText("+ € 120,00", { hidden: true }))).toMatchObject({ color: "#14b8a6" });
    expect(estilo(f.getByText("− € 80,00", { hidden: true }))).toMatchObject({ color: "#f87171" });
    expect(estilo(f.getByText("Atenção", { hidden: true }))).toMatchObject({ color: "#facc15" });
    expect(f.getAllByText("personalizada")).toHaveLength(4);
  });

  it("no claro a amostra não muda com cores do escuro", async () => {
    carregar({ dark: { blu: "#f97316" } }, "light");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    expect(estilo(f.getByText("Selecionado", { hidden: true }))).toMatchObject({
      backgroundColor: claro.destaque,
    });
    expect(f.queryByText("personalizada")).toBeNull();
  });

  it("o seletor mostra a cor ativa marcada e a grelha das categorias, sem verde", async () => {
    carregar({ dark: { blu: "#f97316" } }, "dark");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    await fireEvent.press(f.getByRole("button", { name: "Cor de Destaque" }));
    const s = folha("Cor de Destaque");
    expect(s.getByRole("button", { name: "Cor laranja" }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    const nomes = s
      .getAllByRole("button", { name: BOTAO_DE_COR })
      // Sem a nota («, contraste insuficiente»): só o nome da cor.
      .map((b) => b.props.accessibilityLabel.split(",")[0]);
    expect(nomes).toEqual(CORES_GRELHA.map((c) => `Cor ${nomeDaCor(c)}`));
    expect(nomes).not.toContain("Cor verde");
    expect(s.getByRole("button", { name: "Cor automática" })).toBeTruthy();
  });

  it("as cores que reprovam o contraste estão desligadas e dizem «contraste insuficiente»", async () => {
    carregar(undefined, "dark");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    await fireEvent.press(f.getByRole("button", { name: "Cor de Negativo" }));
    const s = folha("Cor de Negativo");
    const reprovada = s.getByRole("button", { name: "Cor vermelho, contraste insuficiente" });
    expect(reprovada.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(reprovada);
    expect(mockPacotes).toEqual([]);
    const todas = s.getAllByRole("button", { name: BOTAO_DE_COR });
    expect(todas.filter((b) => b.props.accessibilityState.disabled !== true)).toHaveLength(10);
  });

  it("no claro a grelha desliga outras cores (6 passam)", async () => {
    carregar(undefined, "light");
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    await fireEvent.press(f.getByRole("button", { name: "Cor de Destaque" }));
    const todas = folha("Cor de Destaque").getAllByRole("button", { name: BOTAO_DE_COR });
    expect(todas.filter((b) => b.props.accessibilityState.disabled !== true)).toHaveLength(6);
    expect(
      folha("Cor de Destaque").getByRole("button", {
        name: "Cor laranja, contraste insuficiente",
      }),
    ).toBeTruthy();
  });

  it("fechar a folha fecha também a grelha de cores", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    const f = await abrirFolha();
    await fireEvent.press(f.getByRole("button", { name: "Cor de Destaque" }));
    expect(screen.getByTestId("folha:Cor de Destaque")).toBeTruthy();
    await act(async () => mockFechar["Editar cores"]?.());
    expect(screen.queryByTestId("folha:Cor de Destaque")).toBeNull();
  });

  it("com letra muito grande a folha passa a rolar", async () => {
    carregar();
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<EcraDefinicoes />);
    await abrirFolha();
    expect(mockTamanhos["Editar cores"]).toBe("grande");
    await definirEscalaDeLetra(ESCALA_NORMAL);
  });

  it("a configuração por carregar recusa a escolha, sem escrever", async () => {
    carregar();
    useCfgStore.setState({ carregado: false });
    const r = await escolherCorApp("A", "dark", "blu", "#f97316");
    expect(r.estado).toBe("invalido");
    expect(mockPacotes).toEqual([]);
  });
});
