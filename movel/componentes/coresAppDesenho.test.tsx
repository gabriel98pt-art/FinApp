// O que o ecrã DESENHA com as cores do aplicativo (P9c): não basta o tema ter a cor, tem de chegar
// ao `style` dos componentes. Com `cfg.coresApp` na store: o valor de um KpiCard positivo e
// negativo, o «+» da barra e a página aberta no leque do «Mais», e os botões. Sem `coresApp` voltam ao padrão;
// o outro tema (o claro) fica intocado; e o botão primário NÃO muda, porque `--btn-bg` não é um dos
// 5 acentos (na web também não).
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { claro, escuro } from "../tema";
import { comOpacidade } from "./base";
import { BarraAbas } from "./BarraAbas";
import Botao from "./Botao";
import KpiCard from "./KpiCard";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

jest.mock("./BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; children: unknown }) =>
      props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});

// As cores de cada tema (uma boa em cada, do `casosCoresApp.ts`).
const CORES = {
  dark: { blu: "#f97316", grn: "#14b8a6", red: "#f87171", ylw: "#facc15", pur: "#94a3b8" },
  light: { blu: "#92400e", grn: "#0f766e", red: "#9f1239", ylw: "#334155", pur: "#0f172a" },
};

const estilo = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

async function comTema(theme: "dark" | "light", coresApp?: unknown) {
  await act(async () => {
    useTemaEscolhidoStore.setState({ tema: theme === "dark" ? "terracota-escura" : "terracota" });
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, showTvde: false, showVeiculo: true, coresApp } as never,
    });
  });
}

afterEach(async () => {
  await act(async () => {
    useTemaEscolhidoStore.setState({ tema: "terracota" });
    useCfgStore.setState({ cfg: CONFIG_PADRAO });
  });
});

describe("KpiCard", () => {
  const kpis = () => (
    <>
      <KpiCard rotulo="Receitas" valor="€ 10,00" tom="verde" />
      <KpiCard rotulo="Despesas" valor="€ 20,00" tom="vermelho" />
      <KpiCard rotulo="Aviso" valor="€ 30,00" tom="amarelo" />
      <KpiCard rotulo="Resultado" valor="€ 40,00" tom="acento" />
    </>
  );

  it("no escuro, o positivo, o negativo, o alerta e o destaque de texto levam as cores da conta", async () => {
    await comTema("dark", { dark: CORES.dark });
    await render(kpis());
    expect(estilo(screen.getByText("€ 10,00"))).toMatchObject({ color: "#14b8a6" });
    expect(estilo(screen.getByText("€ 20,00"))).toMatchObject({ color: "#f87171" });
    expect(estilo(screen.getByText("€ 30,00"))).toMatchObject({ color: "#facc15" });
    // No escuro o destaque de texto é o próprio destaque.
    expect(estilo(screen.getByText("€ 40,00"))).toMatchObject({ color: "#f97316" });
  });

  it("no claro, o destaque de texto deriva do destaque (65 % sobre preto)", async () => {
    await comTema("light", { light: CORES.light });
    await render(kpis());
    expect(estilo(screen.getByText("€ 10,00"))).toMatchObject({ color: "#0f766e" });
    expect(estilo(screen.getByText("€ 20,00"))).toMatchObject({ color: "#9f1239" });
    expect(estilo(screen.getByText("€ 40,00"))).toMatchObject({ color: "#5f2a09" });
  });

  it("cores só do escuro deixam o claro intocado", async () => {
    await comTema("light", { dark: CORES.dark });
    await render(kpis());
    expect(estilo(screen.getByText("€ 10,00"))).toMatchObject({ color: claro.verde });
    expect(estilo(screen.getByText("€ 20,00"))).toMatchObject({ color: claro.vermelho });
    expect(estilo(screen.getByText("€ 40,00"))).toMatchObject({ color: claro.destaqueTexto });
  });

  it("sem `coresApp` voltam ao padrão (apagar as cores repõe-nas)", async () => {
    await comTema("dark", { dark: CORES.dark });
    await render(kpis());
    expect(estilo(screen.getByText("€ 10,00"))).toMatchObject({ color: "#14b8a6" });
    await comTema("dark", undefined);
    expect(estilo(screen.getByText("€ 10,00"))).toMatchObject({ color: escuro.verde });
    expect(estilo(screen.getByText("€ 20,00"))).toMatchObject({ color: escuro.vermelho });
    expect(estilo(screen.getByText("€ 40,00"))).toMatchObject({ color: escuro.destaqueTexto });
  });

  it("um valor inválido na conta mostra o padrão e não rebenta", async () => {
    await comTema("dark", { dark: { grn: "#12", red: 5, blu: ["#fff"], ylw: null } });
    await render(kpis());
    expect(estilo(screen.getByText("€ 10,00"))).toMatchObject({ color: escuro.verde });
    expect(estilo(screen.getByText("€ 20,00"))).toMatchObject({ color: escuro.vermelho });
    expect(estilo(screen.getByText("€ 40,00"))).toMatchObject({ color: escuro.destaqueTexto });
  });
});

describe("BarraAbas", () => {
  const nomes = ["index", "receitas", "despesas", "cartoes", "planeamento", "analise"];
  async function montar(atual: string) {
    const props = {
      state: {
        index: nomes.indexOf(atual),
        routes: nomes.map((name) => ({ key: `k-${name}`, name })),
      },
      descriptors: {},
      emitter: { emit: jest.fn(() => ({ defaultPrevented: false })) },
      navigateToTab: jest.fn(),
      insets: { top: 0, bottom: 34, left: 0, right: 0 },
    };
    // @ts-expect-error props mínimas de teste: só o que a barra lê
    await render(<BarraAbas {...props} />);
  }

  it("o «+» veste o destaque da conta", async () => {
    await comTema("dark", { dark: CORES.dark });
    await montar("index");
    expect(estilo(screen.getByRole("button", { name: "Registo rápido" }))).toMatchObject({
      backgroundColor: "#f97316",
    });
  });

  it("sem `coresApp` o «+» volta ao padrão", async () => {
    await comTema("dark", undefined);
    await montar("index");
    expect(estilo(screen.getByRole("button", { name: "Registo rápido" }))).toMatchObject({
      backgroundColor: escuro.destaque,
    });
  });

  it("o «+» do claro não muda com cores do escuro", async () => {
    await comTema("light", { dark: CORES.dark });
    await montar("index");
    expect(estilo(screen.getByRole("button", { name: "Registo rápido" }))).toMatchObject({
      backgroundColor: claro.destaque,
    });
  });

  it("a página aberta no leque do «Mais» é a cápsula com o destaque da conta", async () => {
    await comTema("light", { light: CORES.light });
    await montar("cartoes");
    await fireEvent.press(screen.getByHintText("Abre as outras abas"));
    const ativa = screen.getByRole("button", { name: "Cartões" });
    expect(ativa.props.accessibilityState).toMatchObject({ selected: true });
    expect(estilo(ativa)).toMatchObject({ backgroundColor: "#92400e" });
    expect(estilo(within(ativa).getByText("Cartões"))).toMatchObject({
      color: claro.sobreDestaque,
    });
    // As outras ficam em vidro, com o texto normal.
    expect(estilo(screen.getByRole("button", { name: "Análise" }))).toMatchObject({
      backgroundColor: claro.vidroSolido,
    });
    expect(estilo(screen.getByText("Análise"))).toMatchObject({ color: claro.texto });
  });
});

describe("Botao", () => {
  const botoes = () => (
    <>
      <Botao variante="primario">Primário</Botao>
      <Botao variante="secundario">Secundário</Botao>
      <Botao variante="fantasma">Fantasma</Botao>
      <Botao variante="perigo">Perigo</Botao>
    </>
  );
  const fundo = (nome: string) =>
    estilo(screen.getByRole("button", { name: nome })).backgroundColor;

  it("o primário NÃO muda com as cores da conta (o `--btn-bg` não é um acento)", async () => {
    await comTema("dark", { dark: CORES.dark });
    await render(botoes());
    expect(fundo("Primário")).toBe(escuro.botao);
    expect(estilo(screen.getByText("Primário"))).toMatchObject({ color: escuro.sobreBotao });
  });

  it("o secundário, o fantasma e o perigo levam as cores da conta", async () => {
    await comTema("dark", { dark: CORES.dark });
    await render(botoes());
    expect(fundo("Secundário")).toBe(comOpacidade("#f97316", 0.14));
    expect(estilo(screen.getByText("Secundário"))).toMatchObject({ color: "#f97316" });
    expect(estilo(screen.getByText("Fantasma"))).toMatchObject({ color: "#f97316" });
    expect(fundo("Perigo")).toBe(comOpacidade("#f87171", 0.12));
    expect(estilo(screen.getByText("Perigo"))).toMatchObject({ color: "#f87171" });
  });

  it("sem `coresApp`, o secundário e o perigo voltam ao padrão", async () => {
    await comTema("dark", { dark: CORES.dark });
    await render(botoes());
    await comTema("dark", undefined);
    expect(fundo("Secundário")).toBe(comOpacidade(escuro.destaque, 0.14));
    expect(fundo("Perigo")).toBe(comOpacidade(escuro.vermelho, 0.12));
  });

  it("uma cor com maiúsculas ou três algarismos também serve ao fundo com opacidade", async () => {
    await comTema("dark", { dark: { blu: "#ABC" } });
    await render(botoes());
    expect(fundo("Secundário")).toBe("rgba(170, 187, 204, 0.14)");
  });
});
