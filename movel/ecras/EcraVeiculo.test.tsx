// Veículo na app nativa (P8a, só leitura). A prova principal é a mesma conta fictícia e os mesmos
// valores escritos à mão de `testes/casosVeiculo.ts` (lidos também por `pages/VeiculoParidade.test.tsx`
// e por `utils/tvde-e-veiculo/casosVeiculo.test.ts`): os textos e os nomes acessíveis que o ecrã
// desenha têm de ser exatamente os desses casos. Mais o que é só da nativa: o modo discreto, o
// redirecionamento com o Veículo desligado, a aba pedida pelo extrato, o esqueleto e a prova de que
// nada grava.
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { update, set, runTransaction } from "firebase/database";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_DISCRETO,
  CASOS_VEICULO,
  CONTA_VEICULO,
  CONTA_VEICULO_VAZIA,
  cfgVeiculo,
  type CasoVeiculo,
  type LinhaEsperada,
} from "@partilhado/testes/casosVeiculo";
import { fixarRelogio } from "./dadosDeTeste";
import EcraVeiculo from "./EcraVeiculo";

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
// O `Redirect` do expo-router não corre no jest: um texto com o destino basta.
jest.mock("expo-router", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn() },
    Redirect: ({ href }: { href: string }) => <Text testID="redirecionar">{href}</Text>,
  };
});

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  useThemeStore.setState({ theme: "light" });
});

const ABAS: Record<CasoVeiculo["aba"], string> = {
  resumo: "Resumo",
  cargas: "Abastecimentos",
  despesas: "Despesas",
  fixas: "Fixas",
  km: "Km",
};

/** Carrega a conta do caso e a configuração. */
function carregar(
  caso: Pick<CasoVeiculo, "mes" | "conta" | "cfg" | "erro">,
  extra: Record<string, unknown> = {},
) {
  useCfgStore.setState({ cfg: { ...cfgVeiculo, ...caso.cfg, ...extra }, carregado: true });
  useVeiculoStore.setState({
    dados: caso.conta === "vazia" ? CONTA_VEICULO_VAZIA : CONTA_VEICULO,
    carregado: true,
    erro: caso.erro ?? false,
  });
  useMesVisivelStore.setState({ mes: caso.mes });
}

/** Abre o ecrã como a pessoa: a aba, a vista Semana e as setas da semana. */
async function desenhar(caso: CasoVeiculo, extra: Record<string, unknown> = {}) {
  carregar(caso, extra);
  await render(<EcraVeiculo />);
  if (caso.aba !== "resumo")
    await fireEvent.press(screen.getByRole("tab", { name: ABAS[caso.aba] }));
  if (caso.visao === "semana") {
    await fireEvent.press(screen.getByRole("radio", { name: "Semana" }));
    const recuos = caso.semanasParaTras ?? 0;
    for (let i = 0; i < Math.abs(recuos); i++) {
      await fireEvent.press(
        screen.getByLabelText(recuos > 0 ? "Semana anterior" : "Próxima semana"),
      );
    }
  }
}

/** O que o leitor de ecrã diz de uma linha: título, linha de baixo, valor e, nas fixas, o estado. */
function rotuloEsperado(l: LinhaEsperada): string {
  const selo = l.selo === undefined ? null : l.selo === "Pago" ? "pago" : "a pagar";
  return [l.nome, l.detalhe, l.valor, selo].filter(Boolean).join(", ");
}

/** Os nomes acessíveis de TODAS as linhas da lista (`ListaVeiculo`), pela ordem em que estão no
 *  ecrã. Não filtra pelo que se espera: uma linha a mais (a fixa que já terminou, a que ainda não
 *  começou) tem de aparecer aqui para o teste a apanhar. Sem lista (estado vazio), nenhuma. */
function rotulosDasLinhas(): string[] {
  type No = {
    props?: { accessibilityLabel?: string; testID?: string };
    children?: unknown[] | null;
  };
  const achados: string[] = [];
  const linhas = (no: unknown) => {
    const n = no as No | string | null;
    if (!n || typeof n !== "object") return;
    const rotulo = n.props?.accessibilityLabel;
    // Uma linha é um bloco com nome acessível: o que está por dentro já faz parte dela.
    if (rotulo !== undefined) return void achados.push(rotulo);
    n.children?.forEach(linhas);
  };
  const procurar = (no: unknown): void => {
    const n = no as No | string | null;
    if (!n || typeof n !== "object") return;
    if (n.props?.testID === "lista-veiculo") return n.children?.forEach(linhas);
    n.children?.forEach(procurar);
  };
  procurar(screen.toJSON());
  return achados;
}

/** Os quatro quadros: o de destaque (número grande) e as três linhas. `discreto` diz «valor
 *  oculto» nos euros e deixa os km. */
function conferirKpis(kpis: CasoVeiculo["kpis"], discreto = false) {
  kpis.forEach((k, i) => {
    const ehKm = k.rotulo === "Km no mês";
    if (i === 0) {
      expect(screen.getByText(k.rotulo)).toBeTruthy();
      expect(screen.getByLabelText(discreto ? "Valor oculto" : k.valor)).toBeTruthy();
    } else {
      const nome = `${k.rotulo}: ${discreto && !ehKm ? "valor oculto" : k.valor}`;
      const linha = screen.getByLabelText(nome);
      expect(within(linha).getByText(k.valor)).toBeTruthy();
      // O intervalo da semana vem por baixo do rótulo (no modo discreto esconde-se com o valor).
      if (k.sub && !discreto) expect(within(linha).getByText(k.sub)).toBeTruthy();
    }
  });
}

function conferirCaso(caso: CasoVeiculo, discreto = false) {
  conferirKpis(caso.kpis, discreto);

  // As linhas: cada uma com o título, a linha de baixo, o valor e o selo, e na ordem do caso.
  const esperados = caso.linhas.map((l) => rotuloEsperado(l));
  if (discreto) {
    // O leitor de ecrã nunca diz um valor em euros: só «valor oculto».
    const lidos = rotulosDasLinhas();
    expect(lidos).toEqual(esperados.map((e) => e.replace(/••••/g, "valor oculto")));
    for (const l of lidos) expect(l).not.toContain("€");
  } else {
    expect(rotulosDasLinhas()).toEqual(esperados);
  }
  for (const l of caso.linhas) {
    const linha = screen.getByLabelText(
      discreto ? rotuloEsperado(l).replace(/••••/g, "valor oculto") : rotuloEsperado(l),
    );
    expect(within(linha).getByText(l.nome)).toBeTruthy();
    expect(within(linha).getByText(l.detalhe)).toBeTruthy();
    if (l.valor !== undefined) expect(within(linha).getByText(l.valor)).toBeTruthy();
    if (l.selo !== undefined) expect(within(linha).getByText(l.selo)).toBeTruthy();
  }

  if (caso.vazio) {
    // Só lê: as frases da web que mandam usar as abas ou «o botão acima» não aparecem.
    const vazio = caso.vazioNativa ?? caso.vazio;
    expect(screen.getByText(vazio.mensagem)).toBeTruthy();
    if (vazio.sub) expect(screen.getByText(vazio.sub)).toBeTruthy();
    expect(screen.queryByText(/abas acima|botão acima/)).toBeNull();
  } else {
    expect(screen.queryByText(/^Nenhum/)).toBeNull();
  }
  if (caso.nota) expect(screen.getByText(caso.nota)).toBeTruthy();
  if (caso.semana) {
    // O seletor e (fora do modo discreto) o quadro de Abastecimentos dizem o mesmo intervalo.
    expect(screen.getAllByText(caso.semana).length).toBe(discreto ? 1 : 2);
  }
  if (caso.locais) {
    const pilulas = within(screen.getByTestId("locais-veiculo"));
    for (const local of caso.locais) expect(pilulas.getByText(local)).toBeTruthy();
    expect(screen.getByRole("header", { name: "Locais de abastecimento" })).toBeTruthy();
  } else {
    expect(screen.queryByTestId("locais-veiculo")).toBeNull();
  }
  expect(screen.queryByRole("alert") !== null).toBe(caso.erro === true);
}

describe("EcraVeiculo: a conta fictícia dá os textos escritos à mão (os mesmos da web)", () => {
  it.each(CASOS_VEICULO.map((c) => [c.nome, c] as const))("%s", async (_nome, caso) => {
    await desenhar(caso);
    conferirCaso(caso);
  });

  it("modo discreto: euros e preços escondidos, km, kWh, litros e datas à vista", async () => {
    for (const caso of CASOS_DISCRETO) {
      await desenhar(caso, { modoDiscreto: true });
      conferirCaso(caso, true);
    }
  });
});

describe("EcraVeiculo: estrutura", () => {
  const julho = CASOS_VEICULO[0];

  it("tem o título e as 5 abas da web, pela mesma ordem, e abre no Resumo", async () => {
    carregar(julho);
    await render(<EcraVeiculo />);
    expect(screen.getByRole("header", { name: "Veículo" })).toBeTruthy();
    expect(screen.getAllByRole("tab").map((t) => t.props.accessibilityLabel)).toEqual([
      "Resumo",
      "Abastecimentos",
      "Despesas",
      "Fixas",
      "Km",
    ]);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Resumo");
  });

  it("abre já na aba pedida pelo extrato, e um pedido novo volta a pô-la mesmo que a pessoa a tenha trocado", async () => {
    carregar(julho);
    const { rerender } = await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Abastecimentos",
    );
    await fireEvent.press(screen.getByRole("tab", { name: "Km" }));
    // O mesmo pedido outra vez não mexe na escolha da pessoa.
    await rerender(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Km");
    await rerender(<EcraVeiculo abaInicial="despesas" pedidoDeAba="2" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Despesas",
    );
  });

  it("não tem nenhum botão que escreva: nem «+», nem marcar paga, nem locais, nem Editar", async () => {
    for (const aba of ["resumo", "cargas", "despesas", "fixas", "km"] as const) {
      carregar({ mes: "2026-07" });
      await render(<EcraVeiculo abaInicial={aba} pedidoDeAba={aba} />);
      const botoes = screen.queryAllByRole("button").map((b) => b.props.accessibilityLabel);
      // Só as setas da semana, quando há (aqui estamos na vista Mês: nenhum).
      expect(botoes).toEqual([]);
      expect(screen.queryByText(/Registar|Editar|Apagar|Renomear/)).toBeNull();
    }
  });

  it("tocar numa linha ou no selo não faz nada", async () => {
    carregar({ mes: "2026-07" });
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    const linha = screen.getByLabelText(/^Lavagem, /);
    await fireEvent.press(linha);
    await fireEvent.press(within(linha).getByText("A pagar"));
    expect(screen.queryByText("Editar")).toBeNull();
    expect(gravarPatch).not.toHaveBeenCalled();
  });

  it("nada grava: nem pela caixa de saída nem pelo Firebase, em nenhuma aba", async () => {
    for (const aba of ["resumo", "cargas", "despesas", "fixas", "km"] as const) {
      carregar({ mes: "2026-07" });
      await render(<EcraVeiculo abaInicial={aba} pedidoDeAba={aba} />);
    }
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(runTransaction).not.toHaveBeenCalled();
  });

  it("as setas andam entre semanas e desligam na primeira", async () => {
    carregar({ mes: "2026-07" });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("radio", { name: "Semana" }));
    expect(screen.getAllByText("13/07 – 19/07").length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByLabelText("Semana anterior"));
    expect(screen.getAllByText("06/07 – 12/07").length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByLabelText("Semana anterior"));
    await fireEvent.press(screen.getByLabelText("Semana anterior"));
    expect(screen.getByLabelText("Semana anterior")).toBeDisabled();
  });

  it("trocar o mês do cabeçalho reposiciona a semana (a última, num mês que já passou)", async () => {
    carregar({ mes: "2026-07" });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByRole("radio", { name: "Semana" }));
    await fireEvent.press(screen.getByLabelText("Semana anterior"));
    await act(async () => useMesVisivelStore.setState({ mes: "2026-06" }));
    // Hoje (15/07) já está depois de junho: abre na última semana do mês.
    expect(screen.getAllByText("29/06 – 05/07").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Próxima semana")).toBeDisabled();
  });

  it("a recarga da frota fica na lista mas fora do total da semana e do mês", async () => {
    carregar({ mes: "2026-07", cfg: { diaInicioSemana: 0 } });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    expect(screen.getByLabelText(/^Hub Frota, /)).toBeTruthy();
    expect(screen.getByLabelText("Abastecimentos: € 93,33")).toBeTruthy();
  });
});

describe("EcraVeiculo: carregar, erro e Veículo desligado", () => {
  it("antes de a conta carregar mostra o esqueleto e não diz «vazio»", async () => {
    useCfgStore.setState({ cfg: cfgVeiculo, carregado: true });
    useVeiculoStore.setState({ dados: CONTA_VEICULO_VAZIA, carregado: false, erro: false });
    useMesVisivelStore.setState({ mes: "2026-07" });
    await render(<EcraVeiculo />);
    expect(screen.getAllByTestId("esqueleto-linha").length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Nenhum registo/)).toBeNull();
  });

  it("com erro de sincronização aparece o aviso e os dados que lá estavam continuam", async () => {
    const caso = CASOS_VEICULO.find((c) => c.erro)!;
    await desenhar(caso);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByLabelText(/^Revisão, /)).toBeTruthy();
  });

  it("com o Veículo desligado nas definições vai para o Início, como a web", async () => {
    carregar({ mes: "2026-07" }, { showVeiculo: false });
    await render(<EcraVeiculo />);
    expect(screen.getByTestId("redirecionar")).toHaveTextContent("/");
    expect(screen.queryByRole("header", { name: "Veículo" })).toBeNull();
  });

  it("enquanto a configuração carrega não redireciona", async () => {
    carregar({ mes: "2026-07" }, { showVeiculo: false });
    useCfgStore.setState({ carregado: false });
    await render(<EcraVeiculo />);
    expect(screen.queryByTestId("redirecionar")).toBeNull();
    expect(screen.getByRole("header", { name: "Veículo" })).toBeTruthy();
  });
});
