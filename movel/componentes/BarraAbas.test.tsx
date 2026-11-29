import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Alert, StyleSheet } from "react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { useToastStore } from "@partilhado/stores/toastStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import { redirecionarLink } from "../navegacao/redirecionarLink";
import { usePedidoRegistoStore, VALIDADE_PEDIDO_MS } from "../navegacao/pedidoRegisto";
import { MSG_FOLHA_ABERTA, MSG_VEICULO_DESLIGADO } from "../navegacao/useAbrirRegistoPorLink";
import { useIdiomaStore } from "../idioma/idioma";
import { alvo, claro } from "../tema";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import { ALTURA_BARRA, BarraAbas, folgaIndicador, margemInferiorBarra } from "./BarraAbas";

// O sistema avisa que a folha saiu de vez; aqui captura-se a prop de cada folha pelo título.
const fechadas: Record<string, (() => void) | undefined> = {};
const fechar: Record<string, (() => void) | undefined> = {};
jest.mock("./BottomSheet", () => {
  const { View, Text, Pressable } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      aoFechar?: () => void;
      aoVoltar?: () => void;
      rotuloVoltar?: string;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      fechar[props.titulo] = props.aoFechar;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.aoVoltar ? (
            <Pressable
              accessibilityLabel={props.rotuloVoltar ?? "Voltar"}
              onPress={props.aoVoltar}
            />
          ) : null}
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

const nomes = [
  "index",
  "receitas",
  "despesas",
  "cartoes",
  "planeamento",
  "analise",
  "veiculo",
  "definicoes",
];

async function montar(atual: string) {
  const navigateToTab = jest.fn();
  const props = {
    state: {
      index: nomes.indexOf(atual),
      routes: nomes.map((name) => ({ key: `k-${name}`, name })),
    },
    descriptors: {},
    emitter: { emit: jest.fn(() => ({ defaultPrevented: false })) },
    navigateToTab,
    insets: { top: 0, bottom: 34, left: 0, right: 0 },
  };
  // @ts-expect-error props mínimas de teste: só o que a barra lê
  await render(<BarraAbas {...props} />);
  return { navigateToTab };
}

describe("BarraAbas", () => {
  afterEach(() => jest.restoreAllMocks());

  beforeEach(() => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: true } });
    usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 });
    useToastStore.setState({ mensagem: "", visivel: false });
  });

  it("tem Início, Receitas, o botão +, Despesas e Mais, por esta ordem", async () => {
    await montar("index");
    const nomesNaBarra = screen.getAllByRole("tab").map((t) => t.props.accessibilityLabel);
    expect(nomesNaBarra).toEqual(["Início", "Receitas", "Despesas", "Mais"]);
    expect(screen.getByLabelText("Registo rápido")).toBeTruthy();
  });

  it("marca só a aba ativa; as abas do Mais acendem o Mais", async () => {
    await montar("receitas");
    expect(screen.getAllByRole("tab", { selected: true })).toHaveLength(1);
    expect(screen.getByLabelText("Receitas")).toHaveProp("accessibilityState", {
      selected: true,
    });
  });

  it("estando numa aba do Mais, o Mais é o selecionado", async () => {
    await montar("cartoes");
    const selecionadas = screen.getAllByRole("tab", { selected: true });
    expect(selecionadas.map((t) => t.props.accessibilityLabel)).toEqual(["Cartões"]);
  });

  it("cada aba mostra o seu nome, numa linha e com teto de escala", async () => {
    await montar("index");
    for (const nome of ["Início", "Receitas", "Despesas", "Mais"]) {
      const texto = screen.getByText(nome);
      expect(texto).toHaveProp("numberOfLines", 1);
      expect(texto).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
      expect(texto).toHaveProp("minimumFontScale", 0.8);
    }
  });

  it("em PT-BR, Definições aparece na barra com o nome curto (Configurações não cabia)", async () => {
    useIdiomaStore.setState({ preferencia: "pt-BR" });
    try {
      await montar("definicoes");
      expect(screen.getByText("Ajustes")).toHaveProp("numberOfLines", 1);
      expect(screen.queryByText("Configurações")).toBeNull();
    } finally {
      useIdiomaStore.setState({ preferencia: "pt-PT" });
    }
    // Em PT-PT fica o nome de sempre.
    await montar("definicoes");
    expect(screen.getByText("Definições")).toBeTruthy();
  });

  it("em Cartões a aba Mais mostra Cartões e o toque abre o menu", async () => {
    await montar("cartoes");
    expect(screen.queryByText("Mais")).toBeNull();
    const aba = screen.getByHintText("Abre as outras abas");
    expect(aba).toHaveProp("accessibilityLabel", "Cartões");
    await fireEvent.press(aba);
    expect(screen.getByRole("header", { name: "Mais" })).toBeTruthy();
  });

  it("Importar conta como Cartões", async () => {
    nomes.push("importar");
    try {
      await montar("importar");
      expect(screen.getByHintText("Abre as outras abas")).toHaveProp(
        "accessibilityLabel",
        "Cartões",
      );
    } finally {
      nomes.length = 8;
    }
  });

  it("com o Veículo desligado e a página aberta, a aba volta a Mais", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
    await montar("veiculo");
    expect(screen.getByHintText("Abre as outras abas")).toHaveProp("accessibilityLabel", "Mais");
  });

  it("alvos de toque de pelo menos 44", async () => {
    await montar("index");
    for (const aba of screen.getAllByRole("tab")) {
      const estilo = StyleSheet.flatten(aba.props.style);
      expect(estilo.flex).toBe(1);
      expect(estilo.minHeight).toBeGreaterThanOrEqual(alvo);
    }
    expect(ALTURA_BARRA).toBeGreaterThanOrEqual(alvo);
  });

  it("tocar noutra aba navega para ela; tocar na ativa não faz nada", async () => {
    const { navigateToTab } = await montar("index");
    await fireEvent.press(screen.getByLabelText("Início"));
    expect(navigateToTab).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText("Despesas"));
    expect(navigateToTab).toHaveBeenCalledWith("k-despesas");
  });

  it("o Mais lista Cartões, Planear, Análise, Veículo e Definições (o TVDE saiu da nativa)", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showTvde: true, showVeiculo: true } });
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    for (const t of ["Cartões", "Planear", "Análise", "Veículo", "Definições"]) {
      expect(screen.getByLabelText(t)).toBeTruthy();
    }
    expect(screen.queryByLabelText("TVDE")).toBeNull();
  });

  it("com o Veículo desligado, o Mais não o mostra", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    expect(screen.queryByLabelText("Veículo")).toBeNull();
  });

  it("escolher uma aba do Mais navega para ela depois de a folha sair", async () => {
    const { navigateToTab } = await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    await fireEvent.press(screen.getByLabelText("Definições"));
    // Só navega depois de a folha sair de vez.
    expect(navigateToTab).not.toHaveBeenCalled();
    await act(async () => fechadas["Mais"]?.());
    expect(navigateToTab).toHaveBeenCalledWith("k-definicoes");
  });

  it("o botão + abre o menu com Despesa, Receita e (módulo Veículo ligado) Veículo", async () => {
    const { navigateToTab } = await montar("index");
    expect(screen.queryByText("Novo lançamento")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    expect(screen.getByText("Novo lançamento")).toBeTruthy();
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Nova receita")).toBeTruthy();
    expect(screen.getByLabelText("Veículo")).toBeTruthy();
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it("com o módulo Veículo desligado o menu só tem Despesa e Receita", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Nova receita")).toBeTruthy();
    expect(screen.queryByLabelText("Veículo")).toBeNull();
  });

  it("escolher Veículo abre a folha do abastecimento só depois de o menu sair", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Veículo"));
    expect(screen.queryByLabelText("Quanto?")).toBeNull();
    await act(async () => fechadas["Novo lançamento"]?.());
    expect(screen.getByLabelText("kWh")).toBeTruthy();
    expect(screen.getByLabelText("Local, Escolher")).toBeTruthy();
  });

  it("escolher Receita abre a folha da receita só depois de o menu sair", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova receita"));
    // O menu ainda está a sair: a folha do registo espera.
    expect(screen.queryByLabelText("Quanto?")).toBeNull();
    await act(async () => fechadas["Novo lançamento"]?.());
    expect(screen.getByText("Nova receita")).toBeTruthy();
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
    expect(screen.getByLabelText("Fonte, Escolher")).toBeTruthy();
  });

  it("escolher Despesa abre a folha da despesa, com Categoria", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
    await act(async () => fechadas["Novo lançamento"]?.());
    expect(screen.getByText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Categoria, Escolher")).toBeTruthy();
  });

  it("a seta de voltar só existe na folha aberta pelo menu e reabre o menu depois de a folha sair", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
    await act(async () => fechadas["Novo lançamento"]?.());
    await fireEvent.press(screen.getByLabelText("Voltar ao menu"));
    // A folha ainda está a sair: o menu espera.
    expect(screen.queryByText("Novo lançamento")).toBeNull();
    await act(async () => fechadas["Nova despesa"]?.());
    expect(screen.getByText("Novo lançamento")).toBeTruthy();
  });

  it("descartar com alterações reabre o menu do + depois de a folha sair", async () => {
    const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
    await act(async () => fechadas["Novo lançamento"]?.());
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Café");
    await fireEvent.press(screen.getByLabelText("Voltar ao menu"));
    // Com alterações pergunta; o menu só reabre ao descartar e depois de a folha sair.
    expect(screen.queryByText("Novo lançamento")).toBeNull();
    const botoes = alerta.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    await act(async () => botoes.find((b) => b.text === "Descartar")?.onPress?.());
    await act(async () => fechadas["Nova despesa"]?.());
    expect(screen.getByText("Novo lançamento")).toBeTruthy();
  });

  it("o link do registo logo a seguir a uma abertura pelo menu abre sem a seta", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
    await act(async () => fechadas["Novo lançamento"]?.());
    expect(screen.getByLabelText("Voltar ao menu")).toBeTruthy();
    await act(async () => fechar["Nova despesa"]?.());
    await act(
      async () =>
        void redirecionarLink({ path: "finapp-dev://registo/despesa?valor=5", initial: false }),
    );
    expect(screen.getByText("Nova despesa")).toBeTruthy();
    expect(screen.queryByLabelText("Voltar ao menu")).toBeNull();
  });

  it("a folha aberta pela edição não tem seta de voltar", async () => {
    useDespesasStore.setState({
      itens: [{ id: "E1", descricao: "Café", valor: 250, data: "2026-07-10", categoria: "Outros" }],
    });
    await montar("index");
    await act(async () => useUiStore.getState().abrirRegistro("despesa", "E1"));
    expect(screen.getByText("Editar lançamento")).toBeTruthy();
    expect(screen.queryByLabelText("Voltar ao menu")).toBeNull();
    await act(async () => useUiStore.getState().fecharRegistro());
  });

  it("fechar o menu sem escolher não abre nenhuma folha de registo", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await act(async () => fechadas["Novo lançamento"]?.());
    expect(screen.queryByLabelText("Quanto?")).toBeNull();
  });

  it("editar um lançamento (pelo uiStore) abre a folha em modo edição, e fechar limpa o pedido", async () => {
    useDespesasStore.setState({
      itens: [
        { id: "d1", descricao: "Café", valor: 1250, data: "2026-07-10", categoria: "Outros" },
      ],
    });
    await montar("index");
    expect(screen.queryByText("Editar lançamento")).toBeNull();
    await act(async () => useUiStore.getState().abrirRegistro("despesa", "d1"));
    expect(screen.getByText("Editar lançamento")).toBeTruthy();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Café");
    expect(screen.getByRole("button", { name: "Guardar alterações" })).toBeTruthy();
    // Fechar o pedido tira a folha e limpa o id (quem fecha a folha chama o mesmo `fecharRegistro`).
    await act(async () => useUiStore.getState().fecharRegistro());
    expect(useUiStore.getState().editandoId).toBeNull();
  });

  it("editar o lançamento de um pagamento de parcela abre «Cartão deste pagamento», não o formulário", async () => {
    useDespesasStore.setState({
      itens: [
        {
          id: "p1",
          descricao: "Sofá",
          valor: 10000,
          data: "2026-07-12",
          categoria: "Casa",
          origem: "parc",
          parcelaId: "pB",
          parcelaMes: "2026-07",
          nota: "3ª de 6",
        },
      ],
    });
    await montar("index");
    await act(async () => useUiStore.getState().abrirRegistro("despesa", "p1"));
    expect(screen.getByRole("header", { name: "Cartão deste pagamento" })).toBeTruthy();
    expect(screen.getByText(/Sofá · 3ª de 6/)).toBeTruthy();
    // O formulário do registo (valor, data, categoria) não abre: só o cartão se muda.
    expect(screen.queryByText("Editar lançamento")).toBeNull();
    expect(screen.queryByLabelText("Descrição")).toBeNull();
    await act(async () => useUiStore.getState().fecharRegistro());
    expect(screen.queryByRole("header", { name: "Cartão deste pagamento" })).toBeNull();
  });

  it("assenta acima do indicador de gestos", () => {
    expect(folgaIndicador(0)).toBe(6);
    expect(folgaIndicador(34)).toBe(14);
    expect(margemInferiorBarra(34)).toBe(20);
  });

  it("tem vidro por omissão e fundo sólido com «Reduzir transparência»", async () => {
    await montar("index");
    expect(screen.getByTestId("fundo-desfocado")).toBeTruthy();
    expect(screen.queryByTestId("fundo-solido")).toBeNull();
  });

  it("com transparência reduzida o fundo da barra fica sólido", async () => {
    useThemeStore.setState({ theme: "light" });
    jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(true);
    await montar("index");
    await act(async () => {});
    expect(screen.queryByTestId("fundo-desfocado")).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId("fundo-solido").props.style)).toMatchObject({
      backgroundColor: claro.vidroSolido,
    });
  });

  describe("link do registo (P4g)", () => {
    /** O que o expo-router faz com cada URL que abre a app, ponta a ponta. */
    const chegaLink = (url: string, inicial = false) =>
      act(async () => void redirecionarLink({ path: url, initial: inicial }));

    it("abre a folha da despesa já preenchida, sem passar pelo menu e sem gravar nada", async () => {
      await montar("index");
      await chegaLink("finapp-dev://registo/despesa?valor=12,50&descricao=Teste");
      expect(screen.getByText("Nova despesa")).toBeTruthy();
      expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("12,50");
      expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Teste");
      expect(screen.queryByText("Novo lançamento")).toBeNull();
      // Atendido uma só vez.
      expect(usePedidoRegistoStore.getState().pedido).toBeNull();
    });

    it("abre a receita, e valores inválidos deixam os campos vazios", async () => {
      await montar("index");
      await chegaLink("finapp-dev://registo/receita?valor=abc&descricao=%00");
      expect(screen.getByText("Nova receita")).toBeTruthy();
      expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
      expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("");
    });

    it("tipo desconhecido não abre nada nem avisa", async () => {
      await montar("index");
      await chegaLink("finapp-dev://registo/transferencia?valor=10");
      expect(screen.queryByLabelText("Quanto?")).toBeNull();
      expect(useToastStore.getState().visivel).toBe(false);
    });

    it("com o Veículo ligado o abastecimento abre com o valor", async () => {
      await montar("index");
      await chegaLink("finapp-dev://registo/carga?valor=20");
      expect(screen.getByLabelText("kWh")).toBeTruthy();
      expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("20,00");
    });

    it("com o Veículo desligado, carga e despesaVeiculo avisam e não abrem", async () => {
      useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
      await montar("index");
      await chegaLink("finapp-dev://registo/carga?valor=20");
      expect(screen.queryByLabelText("Quanto?")).toBeNull();
      expect(useToastStore.getState().mensagem).toBe(MSG_VEICULO_DESLIGADO);
      useToastStore.setState({ mensagem: "", visivel: false });
      await chegaLink("finapp-dev://registo/despesaVeiculo");
      expect(screen.queryByLabelText("Quanto?")).toBeNull();
      expect(useToastStore.getState().mensagem).toBe(MSG_VEICULO_DESLIGADO);
    });

    it("com a folha já aberta não empilha outra: avisa e mantém o que está", async () => {
      await montar("index");
      await chegaLink("finapp-dev://registo/despesa?descricao=Primeira");
      await chegaLink("finapp-dev://registo/receita?descricao=Segunda");
      expect(screen.getAllByLabelText("Quanto?")).toHaveLength(1);
      expect(screen.getByText("Nova despesa")).toBeTruthy();
      expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Primeira");
      expect(useToastStore.getState().mensagem).toBe(MSG_FOLHA_ABERTA);
    });

    it("com o menu do «+» ou o «Mais» aberto também não abre por cima", async () => {
      await montar("index");
      await fireEvent.press(screen.getByLabelText("Registo rápido"));
      await chegaLink("finapp-dev://registo/despesa");
      expect(screen.queryByLabelText("Quanto?")).toBeNull();
      expect(useToastStore.getState().mensagem).toBe(MSG_FOLHA_ABERTA);
    });

    it("um pedido que já esperava (arranque a frio, ou o login) abre quando a barra aparece", async () => {
      await chegaLink("finapp-dev://registo/despesa?valor=3&descricao=Frio", true);
      expect(usePedidoRegistoStore.getState().pedido).not.toBeNull();
      await montar("index");
      expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("3,00");
      expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Frio");
    });

    it("um pedido velho (esquecido no ecrã de login) já não abre", async () => {
      usePedidoRegistoStore
        .getState()
        .guardar({ tipo: "despesa" }, Date.now() - VALIDADE_PEDIDO_MS - 1);
      await montar("index");
      expect(screen.queryByLabelText("Quanto?")).toBeNull();
      expect(usePedidoRegistoStore.getState().pedido).toBeNull();
    });

    it("depois de um link, a folha aberta pelo «+» volta a vir vazia", async () => {
      await montar("index");
      await chegaLink("finapp-dev://registo/despesa?valor=12,50&descricao=Teste");
      await act(async () => fechar["Nova despesa"]?.());
      await fireEvent.press(screen.getByLabelText("Registo rápido"));
      await fireEvent.press(screen.getByLabelText("Nova despesa"));
      await act(async () => fechadas["Novo lançamento"]?.());
      expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
      expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("");
    });
  });
});
