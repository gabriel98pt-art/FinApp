// Veículo na app nativa (P8a, leitura; P8c, escrita: a escrita tem os seus testes em
// `EcraVeiculoEscrita.test.tsx`). A prova principal é a mesma conta fictícia e os mesmos
// valores escritos à mão de `testes/casosVeiculo.ts` (lidos também por `pages/VeiculoParidade.test.tsx`
// e por `utils/tvde-e-veiculo/casosVeiculo.test.ts`): os textos e os nomes acessíveis que o ecrã
// desenha têm de ser exatamente os desses casos. Mais o que é só da nativa: o modo discreto, o
// redirecionamento com o Veículo desligado, a aba pedida pelo extrato, o esqueleto e a prova de que
// só os "+" e o selo mexem (os locais e as fixas, P8d, têm os seus testes em
// `EcraVeiculoFixasLocais.test.tsx`).
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { update, set, runTransaction } from "firebase/database";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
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
import { useTemaEscolhidoStore } from "../temaEscolhido";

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
    useFocusEffect: (efeito: () => void | (() => void)) =>
      jest.requireActual("react").useEffect(efeito, [efeito]),
    Redirect: ({ href }: { href: string }) => <Text testID="redirecionar">{href}</Text>,
  };
});

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  useTemaEscolhidoStore.setState({ tema: "anel-claro" });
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
  // As linhas do quadro estão atrás de «Detalhe».
  await fireEvent.press(screen.getByLabelText("Ver detalhe"));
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

/** A fixa que paga sozinha (débito automático): o selo só se lê, não é botão. */
const ehAutomatica = (l: LinhaEsperada) =>
  CONTA_VEICULO.despesasFixas.some((f) => f.descricao === l.nome && f.autoDebit === true);

/** O que o leitor de ecrã diz de uma linha: título, linha de baixo e valor. O selo das fixas fica
 *  fora: é um botão à parte (`nomeDoSeloEsperado`) ou, em débito automático, um texto ao lado. */
function rotuloEsperado(l: LinhaEsperada): string {
  return [l.nome, l.detalhe, l.valor].filter(Boolean).join(", ");
}

/** O nome do botão do selo de uma fixa que não é automática (o da web), ou nada. */
const nomeDoSeloEsperado = (l: LinhaEsperada) =>
  l.selo === undefined || ehAutomatica(l)
    ? undefined
    : `${l.nome}: ${l.selo === "Pago" ? "pago" : "pendente"}`;

/** Os nomes acessíveis de uma linha pela ordem do ecrã: o bloco lido e, se houver, o botão do selo. */
const rotulosEsperados = (l: LinhaEsperada) =>
  [rotuloEsperado(l), nomeDoSeloEsperado(l)].filter((x): x is string => x !== undefined);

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
  const esperados = caso.linhas.flatMap(rotulosEsperados);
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
    if (l.selo !== undefined) {
      const dono = nomeDoSeloEsperado(l);
      // Em débito automático o selo é um texto ao lado da linha, sem nome próprio.
      if (dono) expect(within(screen.getByLabelText(dono)).getByText(l.selo)).toBeTruthy();
      else expect(screen.getAllByText(l.selo).length).toBeGreaterThan(0);
    }
  }

  if (caso.vazio) {
    // Desde a P8c há «+» e abas que registam: as frases são as da web, inteiras.
    expect(screen.getByText(caso.vazio.mensagem)).toBeTruthy();
    expect(screen.getByText(caso.vazio.sub)).toBeTruthy();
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

  it("só os «+» das quatro abas com registo, o selo das fixas e os locais mexem", async () => {
    const registar = {
      resumo: [],
      cargas: ["Registar abastecimento"],
      despesas: ["Registar despesa"],
      fixas: ["Registar despesa fixa"],
      km: ["Registar quilometragem"],
    } as const;
    for (const aba of ["resumo", "cargas", "despesas", "fixas", "km"] as const) {
      carregar({ mes: "2026-07" });
      await render(<EcraVeiculo abaInicial={aba} pedidoDeAba={aba} />);
      const nomes = screen
        .queryAllByRole("button")
        .map((b) => (b.props.accessibilityLabel as string | undefined) ?? "");
      expect(nomes.filter((n) => n.startsWith("Registar"))).toEqual(registar[aba]);
      // Os botões do selo só existem nas Fixas (duas não pagam sozinhas em julho).
      expect(nomes.filter((n) => /: (pago|pendente)$/.test(n))).toEqual(
        aba === "fixas" ? ["Seguro auto: pago", "Lavagem: pendente"] : [],
      );
      // O campo de um local novo só existe nos Abastecimentos.
      expect(screen.queryByPlaceholderText(/Nome \(ex\./) !== null).toBe(aba === "cargas");
    }
  });

  it("tocar na linha de uma fixa (fora do selo) abre o menu Editar e Apagar, sem gravar", async () => {
    carregar({ mes: "2026-07" });
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByLabelText(/^Lavagem, /));
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
  });

  it("ligar e desligar o modo discreto com as Fixas abertas redesenha a lista ao vivo, sem a desmontar", async () => {
    carregar({ mes: "2026-07" });
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    const soLinhas0 = () => rotulosDasLinhas().filter((r) => !/: (pago|pendente)$/.test(r));
    const antes = soLinhas0();
    expect(antes.length).toBeGreaterThan(0);
    expect(antes.join("|")).not.toContain("valor oculto");
    expect(screen.queryByText("••••")).toBeNull();

    const cfgAtual = useCfgStore.getState().cfg;
    await act(async () => useCfgStore.setState({ cfg: { ...cfgAtual, modoDiscreto: true } }));
    // Cada linha passa a dizer «valor oculto» e a ver `••••`; o selo mantém o nome e o estado.
    const soLinhas = () => rotulosDasLinhas().filter((r) => !/: (pago|pendente)$/.test(r));
    expect(soLinhas().every((r) => r.endsWith("valor oculto"))).toBe(true);
    expect(screen.getAllByText("••••").length).toBeGreaterThanOrEqual(antes.length);
    expect(screen.getByRole("button", { name: "Lavagem: pendente" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Seguro auto: pago" })).toBeTruthy();

    await act(async () => useCfgStore.setState({ cfg: { ...cfgAtual, modoDiscreto: false } }));
    expect(soLinhas0()).toEqual(antes);
    expect(screen.queryByText("••••")).toBeNull();
  });

  it("as fixas em débito automático só mostram o estado: o selo não é botão", async () => {
    carregar({ mes: "2026-07" });
    await render(<EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />);
    // A linha abre o menu, mas o selo (pago ou pendente) não é um botão.
    expect(screen.queryByRole("button", { name: /^Leasing: / })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Portagem mensal: / })).toBeNull();
    expect(screen.getByRole("button", { name: "Lavagem: pendente" })).toBeTruthy();
    // O selo de uma fixa automática é um texto ao lado da linha, que o leitor de ecrã lê a seguir.
    // O selo está na MESMA linha (o irmão do bloco lido), não numa vizinha: Leasing (dia 10, já
    // vencido) mostra «Pago» e Portagem mensal (dia 27) mostra «A pagar».
    const linhaDe = (nome: RegExp) => within(screen.getByLabelText(nome).parent!);
    expect(linhaDe(/^Leasing, /).getByText("Pago")).toBeTruthy();
    expect(linhaDe(/^Leasing, /).queryByText("A pagar")).toBeNull();
    expect(linhaDe(/^Portagem mensal, /).getByText("A pagar")).toBeTruthy();
    expect(linhaDe(/^Portagem mensal, /).queryByText("Pago")).toBeNull();
  });

  it("abrir as cinco abas não grava nada", async () => {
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
    await fireEvent.press(screen.getByLabelText("Ver detalhe"));
    expect(screen.getByLabelText("Abastecimentos: € 93,33")).toBeTruthy();
  });
});

describe("EcraVeiculo: carga sem kWh (vinda do extrato)", () => {
  const semKwh = {
    id: "atl1",
    data: "2026-07-10",
    kwh: 0,
    custo: 1250,
    precoKwh: 0,
    local: "Atlante",
  };

  it("mostra Falta kWh no lugar de 0,00 kWh e do preço 0, nas duas listas", async () => {
    carregar({ mes: "2026-07", cfg: { diaInicioSemana: 0 } });
    useVeiculoStore.setState({
      dados: { ...CONTA_VEICULO, cargas: [...CONTA_VEICULO.cargas, semKwh] },
    });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    expect(screen.getByLabelText(/^Atlante, 10\/07 · Falta kWh, /)).toBeTruthy();
    expect(screen.queryByLabelText(/^Atlante, .*0,00/)).toBeNull();
    await fireEvent.press(screen.getByRole("tab", { name: "Resumo" }));
    await fireEvent.press(screen.getByLabelText("Ver detalhe"));
    expect(screen.getByLabelText(/^Abastecimento · Atlante, 10\/07 · Falta kWh, /)).toBeTruthy();
  });
});

describe("EcraVeiculo: carga vinda da Meu TVDE", () => {
  it("o id da Meu TVDE (na chave tvde_) nunca aparece nas listas nem nos nomes acessíveis", async () => {
    carregar({ mes: "2026-07", cfg: { diaInicioSemana: 0 } });
    const daTvde = {
      id: "tvde_SEGREDOx9Q1",
      data: "2026-07-10",
      kwh: 32.5,
      custo: 1250,
      precoKwh: 38,
      local: "Atlante Matosinhos",
    };
    useVeiculoStore.setState({
      dados: { ...CONTA_VEICULO, cargas: [...CONTA_VEICULO.cargas, daTvde] },
    });
    await render(<EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />);
    expect(screen.getByLabelText(/^Atlante Matosinhos, 10\/07/)).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain("SEGREDO");
    await fireEvent.press(screen.getByLabelText(/^Atlante Matosinhos, 10\/07/));
    expect(JSON.stringify(screen.toJSON())).not.toContain("SEGREDO");
    await fireEvent.press(screen.getByRole("tab", { name: "Resumo" }));
    await fireEvent.press(screen.getByLabelText("Ver detalhe"));
    expect(JSON.stringify(screen.toJSON())).not.toContain("SEGREDO");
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
