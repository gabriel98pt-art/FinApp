import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { AccessibilityInfo, Alert, StyleSheet } from "react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useToastStore } from "@partilhado/stores/toastStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import { redirecionarLink } from "../navegacao/redirecionarLink";
import { usePedidoRegistoStore, VALIDADE_PEDIDO_MS } from "../navegacao/pedidoRegisto";
import { MSG_FOLHA_ABERTA, MSG_VEICULO_DESLIGADO } from "../navegacao/useAbrirRegistoPorLink";
import { alvo, claro } from "../tema";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import { ALTURA_BARRA, BarraAbas, folgaIndicador, margemInferiorBarra } from "./BarraAbas";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

// A folha do registo e a do cartão são nativas; aqui captura-se o `aoFechar` de cada uma pelo título.
// (Os leques do «+» e do «Mais» não são folhas: abrem e fecham sem esperar pelo sistema.)
const fechar: Record<string, (() => void) | undefined> = {};
jest.mock("./BottomSheet", () => {
  const { View, Text, Pressable } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFechar?: () => void;
      aoVoltar?: () => void;
      rotuloVoltar?: string;
    }) => {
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

const nomes = ["index", "receitas", "despesas", "cartoes", "planeamento", "analise", "veiculo"];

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
    expect(selecionadas.map((t) => t.props.accessibilityLabel)).toEqual(["Mais"]);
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

  it("em Cartões a aba continua a ser Mais, com o ícone de sempre, e o toque abre o leque", async () => {
    await montar("cartoes");
    const aba = screen.getByHintText("Abre as outras abas");
    expect(aba).toHaveProp("accessibilityLabel", "Mais");
    expect(within(aba).getByText("Mais")).toBeTruthy();
    const icone = aba.children[0];
    expect(typeof icone === "string" ? icone : icone.props.className).toContain("lucide-ellipsis");
    // Nem o nome nem o ícone da página aberta vão para a barra.
    expect(within(aba).queryByText("Cartões")).toBeNull();
    expect(aba).toHaveProp("accessibilityState", { selected: true, expanded: false });
    await fireEvent.press(aba);
    expect(screen.getByLabelText("Fechar menu")).toBeTruthy();
    expect(screen.getByLabelText("Análise")).toBeTruthy();
    // Sem folha: nenhum título de folha.
    expect(screen.queryByRole("header")).toBeNull();
  });

  it("Importar conta como Cartões: o Mais acende e o Cartões vem selecionado no leque", async () => {
    nomes.push("importar");
    try {
      await montar("importar");
      const aba = screen.getByHintText("Abre as outras abas");
      expect(aba).toHaveProp("accessibilityLabel", "Mais");
      expect(aba).toHaveProp("accessibilityState", { selected: true, expanded: false });
      await fireEvent.press(aba);
      expect(screen.getByRole("button", { name: "Cartões" })).toHaveProp("accessibilityState", {
        selected: true,
      });
      expect(screen.getByRole("button", { name: "Análise" })).toHaveProp("accessibilityState", {
        selected: false,
      });
    } finally {
      nomes.length = 7;
    }
  });

  it("com o Veículo desligado e a página aberta, o Mais não acende", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
    await montar("veiculo");
    const aba = screen.getByHintText("Abre as outras abas");
    expect(aba).toHaveProp("accessibilityLabel", "Mais");
    expect(aba).toHaveProp("accessibilityState", { selected: false, expanded: false });
    expect(screen.queryAllByRole("tab", { selected: true })).toHaveLength(0);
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

  it("o Mais lista Cartões, Planear, Análise e Veículo, sem Definições (abre pelo avatar) nem TVDE", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showTvde: true, showVeiculo: true } });
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    for (const t of ["Cartões", "Planear", "Análise", "Veículo"]) {
      expect(screen.getByLabelText(t)).toBeTruthy();
    }
    expect(screen.queryByLabelText("Definições")).toBeNull();
    expect(screen.queryByLabelText("TVDE")).toBeNull();
  });

  it("com o Veículo desligado, o Mais não o mostra", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    expect(screen.queryByLabelText("Veículo")).toBeNull();
  });

  it("escolher uma aba do Mais navega para ela na hora e fecha o leque", async () => {
    const { navigateToTab } = await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    await fireEvent.press(screen.getByLabelText("Análise"));
    expect(navigateToTab).toHaveBeenCalledTimes(1);
    expect(navigateToTab).toHaveBeenCalledWith("k-analise");
    // Fechado: o leque sai da vista do leitor de ecrã (fica montado só o tempo de recolher).
    expect(screen.queryByLabelText("Cartões")).toBeNull();
  });

  it("no leque do Mais a página aberta vem selecionada", async () => {
    await montar("analise");
    await fireEvent.press(screen.getByHintText("Abre as outras abas"));
    expect(screen.getByRole("button", { name: "Análise" })).toHaveProp("accessibilityState", {
      selected: true,
    });
    expect(screen.getByRole("button", { name: "Cartões" })).toHaveProp("accessibilityState", {
      selected: false,
    });
  });

  it("o toque fora dos botões fecha o leque do Mais sem navegar", async () => {
    const { navigateToTab } = await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    expect(screen.getByLabelText("Cartões")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Fechar menu"));
    expect(screen.queryByLabelText("Cartões")).toBeNull();
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it("abrir o Mais fecha o leque do «+» e o contrário, e tocar numa aba fecha os dois", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    // Com o leque aberto o resto da barra fica fora da vista do leitor, mas o toque chega.
    const mais = screen.getByLabelText("Mais", { includeHiddenElements: true });
    await fireEvent.press(mais);
    expect(screen.queryByLabelText("Nova despesa")).toBeNull();
    expect(screen.getByLabelText("Análise")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Registo rápido", { includeHiddenElements: true }));
    expect(screen.queryByLabelText("Análise")).toBeNull();
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Receitas", { includeHiddenElements: true }));
    expect(screen.queryByLabelText("Nova despesa")).toBeNull();
  });

  it("o botão + abre o leque com Despesa, Receita e (módulo Veículo ligado) Veículo", async () => {
    const { navigateToTab } = await montar("index");
    expect(screen.queryByLabelText("Nova despesa")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    // Sem folha: nenhum título de folha nem o antigo «Novo lançamento».
    expect(screen.queryByText("Novo lançamento")).toBeNull();
    expect(screen.queryByRole("header")).toBeNull();
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Nova receita")).toBeTruthy();
    expect(screen.getByLabelText("Veículo")).toBeTruthy();
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it("o «+» roda para «×» e anuncia expandido com o leque aberto; tocar nele fecha", async () => {
    await montar("index");
    const mais = screen.getByLabelText("Registo rápido");
    expect(mais).toHaveProp("accessibilityState", { expanded: false });
    expect(StyleSheet.flatten(screen.getByTestId("icone-mais").props.style).transform).toEqual([
      { rotate: "0deg" },
    ]);
    await fireEvent.press(mais);
    const aberto = screen.getByLabelText("Registo rápido", { includeHiddenElements: true });
    expect(aberto).toHaveProp("accessibilityState", { expanded: true });
    // Com o leque aberto o resto da barra está fora da vista do leitor, mas continua desenhado.
    const icone = screen.getByTestId("icone-mais", { includeHiddenElements: true });
    expect(StyleSheet.flatten(icone.props.style).transform).toEqual([{ rotate: "45deg" }]);
    await fireEvent.press(aberto);
    expect(screen.queryByLabelText("Nova despesa")).toBeNull();
    expect(screen.getByLabelText("Registo rápido")).toHaveProp("accessibilityState", {
      expanded: false,
    });
  });

  it("o leque aberto é modal para o leitor de ecrã e o gesto de escapar fecha-o", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    const leque = screen.getByTestId("leque-arco");
    expect(leque).toHaveProp("accessibilityViewIsModal", true);
    await act(async () => leque.props.onAccessibilityEscape());
    expect(screen.queryByLabelText("Nova despesa")).toBeNull();
  });

  it("com o módulo Veículo desligado o leque só tem Despesa e Receita", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Nova receita")).toBeTruthy();
    expect(screen.queryByLabelText("Veículo")).toBeNull();
  });

  it("escolher Veículo abre logo a folha do abastecimento, sem esperar", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Veículo"));
    expect(screen.getByLabelText("kWh")).toBeTruthy();
    expect(screen.getByLabelText("Local, Escolher")).toBeTruthy();
  });

  it("escolher Receita abre logo a folha da receita, e o leque recolhe", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova receita"));
    expect(screen.getByText("Nova receita")).toBeTruthy();
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
    expect(screen.getByLabelText("Fonte, Escolher")).toBeTruthy();
  });

  it("escolher Despesa abre a folha da despesa, com Categoria", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
    expect(screen.getByText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Categoria, Escolher")).toBeTruthy();
  });

  it("a seta de voltar só existe na folha aberta pelo leque e traz o leque de volta na hora", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
    await fireEvent.press(screen.getByLabelText("Voltar ao menu"));
    // O leque não é uma folha: não espera que a do registo saia.
    expect(screen.queryByLabelText("Quanto?")).toBeNull();
    expect(screen.getByLabelText("Nova receita")).toBeTruthy();
    expect(screen.getByLabelText("Registo rápido", { includeHiddenElements: true })).toHaveProp(
      "accessibilityState",
      { expanded: true },
    );
  });

  it("descartar com alterações reabre o leque do + (só ao descartar)", async () => {
    const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Café");
    await fireEvent.press(screen.getByLabelText("Voltar ao menu"));
    // Com alterações pergunta; o leque só reaparece ao descartar.
    expect(screen.queryByLabelText("Nova receita")).toBeNull();
    const botoes = alerta.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    await act(async () => botoes.find((b) => b.text === "Descartar")?.onPress?.());
    expect(screen.getByLabelText("Nova receita")).toBeTruthy();
  });

  it("o link do registo logo a seguir a uma abertura pelo menu abre sem a seta", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Nova despesa"));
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

  it("fechar o leque sem escolher (toque no véu) não abre nenhuma folha de registo", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    await fireEvent.press(screen.getByLabelText("Fechar menu"));
    expect(screen.queryByLabelText("Nova despesa")).toBeNull();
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

  it("o véu do leque desfoca o que está atrás; com transparência reduzida fica só a cor do véu", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Mais"));
    expect(screen.getByTestId("veu-desfocado")).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId("veu-cor").props.style).backgroundColor).toBe(
      claro.veu,
    );
  });

  it("com transparência reduzida o véu do leque não desfoca", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(true);
    await montar("index");
    await act(async () => {});
    await fireEvent.press(screen.getByLabelText("Registo rápido"));
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    expect(screen.queryByTestId("veu-desfocado")).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId("veu-cor").props.style).backgroundColor).toBe(
      claro.veu,
    );
  });

  it("com transparência reduzida o fundo da barra fica sólido", async () => {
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
      expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
      expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("");
    });
  });
});
