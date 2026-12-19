// Planeamento na app nativa. As abas Orçamento e Metas (P7b, leitura) provam-se com a MESMA conta
// fictícia e os mesmos valores escritos à mão de `testes/casosPlaneamento.ts` (lidos também por
// `pages/PlanejamentoParidade.test.tsx` e `utils/planeamento/casosPlaneamento.test.ts`): os textos e
// os nomes acessíveis que o ecrã desenha têm de ser exatamente os desses casos. Mais o que é só da
// nativa: o modo discreto, o aviso de dados, os estados dos fundos e a prova de que nada grava.
// O Calendário (P3) tem os seus testes de leitura no fim; a escrita está em
// `SecaoCalendarioEscrita.test.tsx`.
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { update, set, runTransaction } from "firebase/database";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Fundo } from "@partilhado/types";
import {
  CASOS_DISCRETO,
  CASOS_METAS,
  CASOS_ORCAMENTO,
  CASOS_RESUMO,
  CONTA_PLANEAMENTO as conta,
  cfgPlaneamento,
  type CasoMetas,
  type CasoOrcamento,
} from "@partilhado/testes/casosPlaneamento";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { claro } from "../tema";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraPlaneamento from "./EcraPlaneamento";
import ResumoAnual from "./planeamento/ResumoAnual";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

// Prova de que o ecrã só lê: nenhuma gravação passa pelo ponto de entrada da caixa de saída nem
// pelas escritas diretas do Firebase.
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));
jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  update: jest.fn(),
  set: jest.fn(),
  runTransaction: jest.fn(),
}));

jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({
      aberta,
      titulo,
      children,
    }: {
      aberta: boolean;
      titulo: string;
      children: unknown;
    }) =>
      aberta ? (
        <View testID="folha">
          <Text accessibilityRole="header">{titulo}</Text>
          {children as never}
        </View>
      ) : null,
  };
});
jest.mock("../componentes/EcraSobreposto", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({
      aberta,
      titulo,
      children,
    }: {
      aberta: boolean;
      titulo: string;
      children: unknown;
    }) =>
      aberta ? (
        <View testID="folha">
          <Text accessibilityRole="header">{titulo}</Text>
          {children as never}
        </View>
      ) : null,
  };
});
jest.mock("../componentes/PainelFlutuante", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({
      aberta,
      titulo,
      children,
    }: {
      aberta: boolean;
      titulo: string;
      children: unknown;
    }) =>
      aberta ? (
        <View testID="folha">
          <Text accessibilityRole="header">{titulo}</Text>
          {children as never}
        </View>
      ) : null,
  };
});

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  carregarContaExemplo();
  useFundosStore.setState({ itens: [], carregado: true, erro: false });
});

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });

/** Carrega a conta fictícia e a configuração do caso. */
function carregar(
  caso: { mes: string; cfg: Record<string, unknown> },
  fundos: Fundo[] = [],
  extra: Record<string, unknown> = {},
) {
  useCfgStore.setState({ cfg: { ...cfgPlaneamento, ...caso.cfg, ...extra }, carregado: true });
  useReceitasStore.setState(lista(conta.receitas));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista(conta.fixas));
  useParcelasStore.setState(lista(conta.parcelas));
  useTransferenciasStore.setState(lista([]));
  useVeiculoStore.setState({ dados: conta.veiculo, carregado: true, erro: false });
  useFundosStore.setState(lista(fundos));
  useMesVisivelStore.setState({ mes: caso.mes });
}

async function desenhar(
  aba: "orcamento" | "metas",
  caso: { mes: string; cfg: Record<string, unknown> },
  fundos: Fundo[] = [],
  extra = {},
) {
  carregar(caso, fundos, extra);
  await render(<EcraPlaneamento />);
  if (aba === "metas") await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
}

/** O que o ecrã diz dos KPIs: com `recolher`, o primeiro vem à frente e os restantes no verso ao tocar. */
async function conferirKpis(kpis: { rotulo: string; valor: string; sub?: string }[]) {
  // Sem total («Definir») a nativa mostra um convite com botão, sem o valor nem as linhas de traços.
  if (kpis[0]?.valor === "Definir") {
    expect(screen.getByText(kpis[0].rotulo)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Definir total" })).toBeTruthy();
    if (kpis[0].sub) expect(screen.getByText(kpis[0].sub)).toBeTruthy();
    kpis.slice(1).forEach((k) => expect(screen.queryByText(k.rotulo)).toBeNull());
    return;
  }
  const [primeiro, ...restantes] = kpis;
  expect(screen.getByText(primeiro.rotulo)).toBeTruthy();
  expect(screen.getByLabelText(primeiro.valor)).toBeTruthy();
  if (primeiro.sub) expect(screen.getByText(primeiro.sub)).toBeTruthy();
  if (restantes.length > 0) {
    await fireEvent.press(screen.getByRole("button", { name: "Ver detalhes" }));
    for (const k of restantes) {
      expect(screen.getByLabelText(`${k.rotulo}: ${k.valor}`)).toBeTruthy();
      if (k.sub) expect(screen.getByText(k.sub)).toBeTruthy();
    }
  }
}

// v1.2.0: o teto conta pago + a pagar e o total inclui as categorias sem teto. A parcela «Curso»
// (100 €) está marcada como paga em julho sem lançamento, forma antiga que não entra em «Pago»:
// Lazer fica em 80 € e, com os 30 € sem teto, o mês soma 510 €. Os casos partilhados (lidos também
// pelas contas puras, na regra antiga) não mudam; aqui ficam os valores novos, calculados à mão,
// os mesmos do teste de paridade da web.
const KPIS_NOVOS: Record<string, Record<string, string>> = {
  "total abaixo do gasto: restam negativo e mais de 100% usado": {
    Restam: "−€ 110,00",
    "% usado": "127%",
  },
  "sem tetos, com total: nada gasto e o valor por dia a arredondar para cima": {
    Restam: "€ 490,00",
    "% usado": "51%",
  },
};
const kpisNovos = <T extends { rotulo: string; valor: string }>(nome: string, kpis: T[]) =>
  kpis.map((k) => ({ ...k, valor: KPIS_NOVOS[nome]?.[k.rotulo] ?? k.valor }));
const lazerNovo = (s: string) =>
  s
    .replace("€ 180,00 / € 50,00", "€ 80,00 / € 50,00")
    .replace("360%", "160%")
    .replace("−€ 180,00", "−€ 110,00")
    .replace("145%", "127%");

describe("EcraPlaneamento", () => {
  it("tem as três abas da web e abre no Orçamento, como a web", async () => {
    await render(<EcraPlaneamento />);
    expect(screen.getAllByRole("tab").map((t) => t.props.accessibilityLabel)).toEqual([
      "Orçamento",
      "Metas",
      "Calendário",
    ]);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Orçamento",
    );
    expect(screen.getByText("Orçamento por categoria")).toBeTruthy();
    expect(screen.queryByText("Próximos 7 dias")).toBeNull();
  });

  it("Orçamento e Metas já não dizem «Em breve»; o Calendário continua à mão", async () => {
    await render(<EcraPlaneamento />);
    expect(screen.queryByText("Em breve")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Metas"));
    expect(screen.queryByText("Em breve")).toBeNull();
    expect(screen.getByText("Últimos 12 meses")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Calendário"));
    expect(screen.getByText("Próximos 7 dias")).toBeTruthy();
  });

  it("abre no Calendário quando o Início o pede; um pedido novo repete a aba", async () => {
    const { rerender } = await render(<EcraPlaneamento abaInicial="calendario" pedidoDeAba="1" />);
    expect(screen.getByText("Próximos 7 dias")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Metas"));
    await rerender(<EcraPlaneamento abaInicial="calendario" pedidoDeAba="1" />);
    expect(screen.queryByText("Próximos 7 dias")).toBeNull();
    await rerender(<EcraPlaneamento abaInicial="calendario" pedidoDeAba="2" />);
    expect(screen.getByText("Próximos 7 dias")).toBeTruthy();
  });
});

describe("Orçamento (nativa): os textos desenhados são os da conta fixa", () => {
  for (const caso of CASOS_ORCAMENTO as CasoOrcamento[]) {
    it(caso.nome, async () => {
      await desenhar("orcamento", caso);
      await conferirKpis(kpisNovos(caso.nome, caso.kpis));

      if (caso.aviso) {
        expect(screen.getByText(caso.aviso)).toBeTruthy();
        expect(screen.getByRole("alert")).toBeTruthy();
      } else {
        expect(screen.queryByText(/Passou do total/)).toBeNull();
      }

      const linhas = screen.queryAllByTestId("linha-orcamento");
      expect(linhas).toHaveLength(caso.linhas.length);
      caso.linhas.forEach((esperada, i) => {
        const linha = linhas[i];
        const dentro = within(linha);
        expect(linha).toHaveProp("accessibilityLabel", lazerNovo(esperada.leitura));
        expect(dentro.getByText(esperada.categoria)).toBeTruthy();
        expect(dentro.getByText(lazerNovo(esperada.valores))).toBeTruthy();
        // A % só se desenha ao lado de um selo (a leitura diz-a sempre).
        if (esperada.selo) {
          expect(dentro.getByText(lazerNovo(esperada.pct))).toBeTruthy();
          expect(dentro.getByText(esperada.selo)).toBeTruthy();
        } else {
          expect(dentro.queryByText(lazerNovo(esperada.pct))).toBeNull();
          expect(dentro.queryByText("Estourou")).toBeNull();
          expect(dentro.queryByText("Perto do limite")).toBeNull();
        }
        // A barra: tanto quanto a percentagem (no máximo toda); vermelha se estourou, senão a cor da categoria.
        expect(dentro.getByTestId("barra-orcamento")).toHaveStyle({
          width: `${esperada.larguraBarra}%`,
          backgroundColor: esperada.estourou
            ? claro.vermelho
            : corDaCategoriaVisual(useCfgStore.getState().cfg, esperada.categoria),
        });
      });
      if (caso.vazio) expect(screen.getByText(caso.vazio)).toBeTruthy();
      else expect(screen.queryByText("Sem tetos. Toque em + para definir")).toBeNull();
    });
  }

  // Desde a P7c: o «+», cada linha e o KPI do total abrem as folhas (a escrita tem os seus testes em
  // `EcraOrcamentoEscrita.test.tsx`); ver só o ecrã continua a não gravar nada.
  it("o «+» abre a folha «Definir teto»", async () => {
    await desenhar("orcamento", CASOS_ORCAMENTO[1]);
    await fireEvent.press(screen.getByLabelText("Definir teto"));
    expect(
      within(screen.getByTestId("folha")).getByRole("header", { name: "Definir teto" }),
    ).toBeTruthy();
  });

  it("sem total o quadro é um convite com o botão «Definir total» (sem traços) e abre a folha do total", async () => {
    await desenhar("orcamento", CASOS_ORCAMENTO[0]);
    expect(screen.queryByText("Restam")).toBeNull();
    expect(screen.queryByText("% usado")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Definir total" }));
    expect(within(screen.getByTestId("folha")).getByText("Total planeado por mês")).toBeTruthy();
  });

  it("tocar numa linha abre a folha «Teto · categoria»", async () => {
    await desenhar("orcamento", CASOS_ORCAMENTO[1]);
    await fireEvent.press(screen.getAllByTestId("linha-orcamento")[0]);
    expect(within(screen.getByTestId("folha")).getByText(/^Teto · /)).toBeTruthy();
  });

  it("se despesas ou parcelas não sincronizaram, avisa", async () => {
    carregar(CASOS_ORCAMENTO[1]);
    useParcelasStore.setState({ erro: true });
    await render(<EcraPlaneamento />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
  });
});

describe("Orçamento e Metas com letra muito grande (P13b)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  const nomeDe = () => {
    const caso = CASOS_ORCAMENTO.find(
      (c) => (c as CasoOrcamento).linhas.length > 0,
    ) as CasoOrcamento;
    return { caso, categoria: caso.linhas[0].categoria };
  };

  it("com letra normal o nome e o gasto ficam lado a lado, o nome numa só linha", async () => {
    const { caso, categoria } = nomeDe();
    await desenhar("orcamento", caso);
    const linha = within(screen.getAllByTestId("linha-orcamento")[0]);
    const nome = linha.getByText(categoria);
    expect(nome.props.numberOfLines).toBe(1);
    // Text do nome > View do nome > contentor do nome e do gasto.
    expect(nome.parent?.parent).toHaveStyle({ flexDirection: "row", alignItems: "center" });
  });

  it("com letra muito grande o gasto passa para baixo do nome, que se lê inteiro", async () => {
    const { caso, categoria } = nomeDe();
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await desenhar("orcamento", caso);
    const linha = within(screen.getAllByTestId("linha-orcamento")[0]);
    const nome = linha.getByText(categoria);
    expect(nome.props.numberOfLines).toBeUndefined();
    expect(nome.parent?.parent).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
    expect(linha.getByText(lazerNovo(caso.linhas[0].valores))).toBeTruthy();
  });

  it("a segunda linha do Orçamento (percentagem e selo) passa a coluna com letra grande e fica em linha com a normal", async () => {
    const { caso } = nomeDe();
    await desenhar("orcamento", caso);
    const pct = () =>
      within(screen.getAllByTestId("linha-orcamento")[0]).getByText(lazerNovo(caso.linhas[0].pct));
    expect(pct().parent).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    await definirEscalaDeLetra(ESCALA_GRANDE);
    expect(pct().parent).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
  });

  it("nas Metas, o valor e o alvo do fundo quebram de linha em vez de se cortarem", async () => {
    const caso = CASOS_METAS.find((c) => (c as CasoMetas).fundos.length > 0) as CasoMetas;
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await desenhar("metas", caso, caso.fundos);
    const alvo = within(screen.getAllByTestId("fundo")[0]).getByText(caso.fundosLinhas[0].alvo);
    expect(alvo.parent).toHaveStyle({ flexDirection: "row", flexWrap: "wrap" });
  });

  it("nas Metas, o nome do fundo deixa de levar uma só linha e o cartão passa a coluna", async () => {
    const caso = CASOS_METAS.find((c) => (c as CasoMetas).fundos.length > 0) as CasoMetas;
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await desenhar("metas", caso, caso.fundos);
    const nome =
      screen.getAllByTestId("fundo")[0] &&
      within(screen.getAllByTestId("fundo")[0]).getByText(caso.fundos[0].nome);
    expect(nome?.props.numberOfLines).toBeUndefined();
    expect(screen.getByText(caso.cartao.titulo).parent).toHaveStyle({ flexDirection: "column" });
  });
});

describe("Metas (nativa): os textos desenhados são os da conta fixa", () => {
  for (const caso of CASOS_METAS as CasoMetas[]) {
    it(caso.nome, async () => {
      await desenhar("metas", caso, caso.fundos);
      await conferirKpis(caso.kpis);

      // O cartão da meta.
      const c = caso.cartao;
      expect(screen.getByText(c.titulo)).toBeTruthy();
      // O mês em minúscula: sem capitalize, que escrevia «Meta De Novembro».
      expect(screen.getByText(c.titulo)).not.toHaveStyle({ textTransform: "capitalize" });
      expect(c.titulo).toMatch(/^Meta de [a-zç]+ \d{4}$/);
      expect(screen.getByText(c.selo)).toBeTruthy();
      expect(screen.getByLabelText(c.selo)).toBeTruthy();
      expect(screen.queryByTestId("icone-atingido") !== null).toBe(c.icone === "atingido");
      expect(screen.queryByTestId("icone-nao-atingido") !== null).toBe(c.icone === "nao-atingido");
      // O saldo aparece em grande; a linha «Saldo», que o repetia, saiu.
      expect(screen.getAllByText(c.saldo).length).toBeGreaterThan(0);
      expect(screen.queryByText("Saldo")).toBeNull();
      expect(screen.getByText(c.sub)).toBeTruthy();
      expect(screen.getAllByText(c.receitas).length).toBeGreaterThan(0);
      expect(screen.getAllByText(c.despesas).length).toBeGreaterThan(0);
      const cor = c.ok ? claro.verde : claro.vermelho;
      expect(screen.getByTestId("saldo-meta")).toHaveStyle({ color: cor });
      expect(screen.getByTestId("saldo-meta")).toHaveTextContent(c.saldo);
      expect(screen.getAllByTestId("barra-progresso")[0]).toHaveStyle({
        width: `${caso.numeros.pct}%`,
        backgroundColor: caso.numeros.atingiu ? claro.verde : claro.acentoGrafico,
      });

      // Os fundos.
      expect(screen.getByText(caso.fundosTitulo)).toBeTruthy();
      const cartoes = screen.queryAllByTestId("fundo");
      expect(cartoes).toHaveLength(caso.fundosLinhas.length);
      caso.fundosLinhas.forEach((esperado, i) => {
        const dentro = within(cartoes[i]);
        expect(dentro.getByText(esperado.nome)).toBeTruthy();
        expect(dentro.getByText(esperado.atual)).toBeTruthy();
        expect(dentro.getByText(esperado.alvo)).toBeTruthy();
        // A percentagem do fundo é só a barra (a pílula com a % saiu da nativa).
        expect(dentro.queryByText(esperado.pct)).toBeNull();
        expect(dentro.getByTestId("barra-progresso")).toHaveStyle({
          width: `${esperado.pctNumero}%`,
          backgroundColor: claro.acentoGrafico,
        });
        if (esperado.emFalta) expect(dentro.getByText(esperado.emFalta)).toBeTruthy();
        else expect(dentro.queryByText(/^Em falta/)).toBeNull();
        expect(dentro.queryByText("Meta atingida") !== null).toBe(esperado.atingido);
        if (esperado.projecao) expect(dentro.getByText(esperado.projecao)).toBeTruthy();
        else expect(dentro.queryByText(/até ao prazo$/)).toBeNull();
      });
      if (caso.fundosVazio) expect(screen.getByText("Ainda não há fundos")).toBeTruthy();
      else expect(screen.queryByText("Ainda não há fundos")).toBeNull();
      // Desde a P7d os fundos têm botões: «Registar fundo» e, em cada fundo, «Contribuir» e
      // «Apagar fundo». O que eles gravam prova-se em `EcraFundosEscrita.test.tsx`.
      const nFundos = screen.queryAllByTestId("fundo").length;
      expect(screen.getAllByRole("button", { name: "Registar fundo" })).toHaveLength(1);
      expect(screen.queryAllByRole("button", { name: "Contribuir" })).toHaveLength(nFundos);
      expect(screen.queryAllByRole("button", { name: "Apagar fundo" })).toHaveLength(nFundos);
      expect(screen.queryByText("Toque em + para registar.") !== null).toBe(!!caso.fundosVazio);

      // O resumo de 12 meses.
      expect(screen.getByText("Últimos 12 meses")).toBeTruthy();
      const celulas = screen.getAllByTestId("celula-resumo");
      expect(
        celulas.map((x) =>
          [within(x).getAllByText(/./)[0], within(x).getAllByText(/./)[1]].map(
            (t) => t.props.children,
          ),
        ),
      ).toEqual(caso.resumo.celulas);
      for (const linha of caso.resumo.rodape) expect(screen.getByText(linha)).toBeTruthy();
    });
  }

  it("a carregar: o esqueleto, sem «Ainda não há fundos»", async () => {
    carregar(CASOS_METAS[0]);
    useFundosStore.setState({ itens: [], carregado: false, erro: false });
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
    expect(screen.getByLabelText("A carregar fundos…")).toBeTruthy();
    expect(screen.queryByText("Ainda não há fundos")).toBeNull();
  });

  it("fundos com erro de sincronização e sem nada: avisa em vez de dizer que não há fundos", async () => {
    carregar(CASOS_METAS[0]);
    useFundosStore.setState({ itens: [], carregado: true, erro: true });
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByText("Ainda não há fundos")).toBeNull();
  });

  it("fundos com erro mas com lista: mostra a lista e o aviso", async () => {
    carregar(CASOS_METAS[6], CASOS_METAS[6].fundos);
    useFundosStore.setState({ erro: true });
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getAllByTestId("fundo")).toHaveLength(6);
  });

  it("receitas, despesas, fixas ou veículo com erro: o aviso «Alguns dados não sincronizaram»", async () => {
    carregar(CASOS_METAS[0]);
    useDespesasFixasStore.setState({ erro: true });
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
  });
});

describe("Resumo dos meses (nativa): as células e o rodapé são os da conta fixa", () => {
  for (const caso of CASOS_RESUMO) {
    it(caso.nome, async () => {
      carregar({ mes: "2026-07", cfg: {} });
      await render(<ResumoAnual meses={caso.meses} ate={caso.ate} titulo="Resumo" />);
      const celulas = screen.getAllByTestId("celula-resumo");
      expect(
        celulas.map((x) =>
          within(x)
            .getAllByText(/./)
            .map((t) => t.props.children),
        ),
      ).toEqual(caso.celulas);
      for (const linha of caso.rodape) expect(screen.getByText(linha)).toBeTruthy();
      // O saldo do rodapé é vermelho só quando é negativo.
      const saldo = within(screen.getByText(caso.rodape[2])).getByText(/€/);
      expect(saldo).toHaveStyle({ color: caso.saldoNegativo ? claro.vermelho : claro.verde });
    });
  }

  it("os meses que ainda não chegaram ficam esbatidos e dizem-no ao leitor de ecrã", async () => {
    carregar({ mes: "2026-07", cfg: {} });
    await render(<ResumoAnual meses={6} ate="2026-09" />);
    const celulas = screen.getAllByTestId("celula-resumo");
    expect(celulas[4]).toHaveProp("accessibilityLabel", "Ago: ainda não chegou");
    expect(celulas[4]).toHaveStyle({ opacity: 0.45 });
    expect(celulas[1]).toHaveProp("accessibilityLabel", "Mai: +1.500,00");
  });
});

describe("Modo discreto (nativa): euros ocultos; percentagens, barras e selos à vista", () => {
  for (const original of CASOS_DISCRETO) {
    const d = {
      ...original,
      visiveis: original.visiveis.map(lazerNovo),
      ausentes: original.ausentes.map(lazerNovo),
      leituras: original.leituras.map(lazerNovo),
    };
    it(d.nome, async () => {
      const caso = [...CASOS_ORCAMENTO, ...CASOS_METAS].find((c) => c.nome === d.base)!;
      await desenhar(caso.aba, caso, "fundos" in caso ? caso.fundos : [], { modoDiscreto: true });
      // Cada lista tem de dar [] (o que falta ou o que sobra), para o erro dizer o texto.
      const n = (t: string) => screen.queryAllByText(t).length;
      const detalhes = screen.queryAllByRole("button", { name: "Ver detalhes" });
      if (detalhes.length > 0) {
        expect(d.ausentes.filter((t) => n(t) > 0)).toEqual([]);
        expect(d.ocultos.filter((t) => n(t) === 0)).toEqual([]);
        const visiveisFrente = d.visiveis.filter((t) => n(t) > 0);
        const leiturasFrente = d.leituras.filter((l) => screen.queryAllByLabelText(l).length > 0);
        await fireEvent.press(detalhes[0]);
        expect(d.ausentes.filter((t) => n(t) > 0)).toEqual([]);
        expect(d.visiveis.filter((t) => n(t) === 0 && !visiveisFrente.includes(t))).toEqual([]);
        expect(
          d.leituras.filter(
            (l) => screen.queryAllByLabelText(l).length === 0 && !leiturasFrente.includes(l),
          ),
        ).toEqual([]);
      } else {
        expect(d.visiveis.filter((t) => n(t) === 0)).toEqual([]);
        expect(d.ausentes.filter((t) => n(t) > 0)).toEqual([]);
        expect(d.ocultos.filter((t) => n(t) === 0)).toEqual([]);
        expect(d.leituras.filter((l) => screen.queryAllByLabelText(l).length === 0)).toEqual([]);
      }
    });
  }
});

describe("Só leitura", () => {
  it("abrir as duas abas e o resumo não grava nada", async () => {
    await desenhar("orcamento", CASOS_ORCAMENTO[1]);
    await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Calendário" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Orçamento" }));
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(runTransaction).not.toHaveBeenCalled();
  });
});

async function abrirCalendario() {
  await render(<EcraPlaneamento />);
  await fireEvent.press(screen.getByRole("tab", { name: "Calendário" }));
}

describe("Calendário", () => {
  it("a grelha tem os dias do mês (e os vizinhos), com hoje assinalado", async () => {
    await abrirCalendario();
    // Julho de 2026 começa a uma quarta; com a semana a começar à segunda há 5 semanas de 7 dias.
    expect(screen.getAllByLabelText(/^Dia \d+/)).toHaveLength(35);
    expect(screen.getAllByLabelText(/de outro mês/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/^Dia 15, hoje/)).toBeTruthy();
  });

  it("tocar num dia abre o que lá há; o evento toca-se (abre o menu), sem botão de apagar à vista", async () => {
    await abrirCalendario();
    expect(screen.queryByTestId("folha")).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Dia 17/));
    const folha = within(screen.getByTestId("folha"));
    expect(folha.getByText("17/07")).toBeTruthy();
    expect(folha.getByRole("button", { name: "Dentista, € 60,00" })).toBeTruthy();
    expect(screen.queryByLabelText("Apagar evento")).toBeNull();
  });

  it("um dia cinzento do mês vizinho também abre o seu detalhe, como a web", async () => {
    await abrirCalendario();
    await fireEvent.press(screen.getAllByLabelText(/^Dia 2, de outro mês/)[0]);
    expect(within(screen.getByTestId("folha")).getByText("02/08")).toBeTruthy();
  });

  it("um dia sem nada diz que não há eventos", async () => {
    await abrirCalendario();
    await fireEvent.press(screen.getByLabelText(/^Dia 1$/));
    expect(screen.getByText("Nenhum evento neste dia")).toBeTruthy();
  });

  it("mudar de mês fecha o detalhe do dia", async () => {
    await abrirCalendario();
    await fireEvent.press(screen.getByLabelText(/^Dia 17/));
    expect(screen.getByTestId("folha")).toBeTruthy();
    await act(async () => useMesVisivelStore.setState({ mes: "2026-08" }));
    expect(screen.queryByTestId("folha")).toBeNull();
  });

  it("lista os próximos 7 dias com a data e o valor", async () => {
    await abrirCalendario();
    expect(screen.getByLabelText(/^Dentista, 17\/07/)).toBeTruthy();
  });

  it("com letra muito grande o valor de cada item passa para baixo do título (P13b)", async () => {
    const itemDe = () => screen.getByLabelText(/^Dentista, 17\/07/);
    await abrirCalendario();
    expect(itemDe()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await abrirCalendario();
    expect(itemDe()).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
    await definirEscalaDeLetra(ESCALA_NORMAL);
  });

  it("sem eventos nenhuns convida a registar", async () => {
    useEventosStore.setState({ itens: [] });
    await abrirCalendario();
    expect(screen.getByText("Ainda não há eventos")).toBeTruthy();
  });

  it("com a sincronização caída avisa que o calendário pode estar incompleto", async () => {
    useEventosStore.setState({ erro: true });
    await abrirCalendario();
    expect(screen.getByText(/O calendário pode estar incompleto/)).toBeTruthy();
    expect(screen.queryByText("Ainda não há eventos")).toBeNull();
  });
});
