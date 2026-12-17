// A escrita da Personalização na app nativa (P9b): cor e ícone do Veículo, cor do botão flutuante,
// número em destaque e notificações do sino. Os casos são os de `testes/casosPersonalizacao.ts`
// (conta fictícia, pacote escrito à mão): o pacote que o ecrã grava, o aviso (nenhum) e o ponto de
// desfazer têm de ser IGUAIS, byte a byte, aos da web (`pages/PersonalizacaoParidade.test.tsx`) e aos
// que os serviços dão sozinhos (`services/personalizacao.test.ts`). Só o ponto de escrita e o
// servidor são simulados: os serviços de configuração, o limite de espera e a lógica pura partilhada
// correm a sério.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { CORES_GRELHA } from "@partilhado/utils/dados/montarDefinicoes";
import { KPIS_POR_PAGINA } from "@partilhado/constants/kpis";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import {
  CASOS_PERSONALIZACAO,
  contaDoCasoPersonalizacao,
  TITULO_DA_NOTIFICACAO,
  type CasoPersonalizacao,
} from "@partilhado/testes/casosPersonalizacao";
import {
  alternarNotificacao,
  escolherCor,
  escolherDestaque,
  escolherIconeVeiculo,
} from "../registo/registarPersonalizacao";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import EcraDefinicoes from "./EcraDefinicoes";
import { BOTAO_DE_COR } from "../componentes/nomesAcessiveisDeTeste";
import { nomeDaCor, nomeDoIcone } from "../componentes/nomesAcessiveis";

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

function carregar(ajuste: Parameters<typeof contaDoCasoPersonalizacao>[0] = {}, extra = {}) {
  useCfgStore.setState({
    cfg: { ...contaDoCasoPersonalizacao(ajuste), ...extra },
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
const veiculo = () => screen.getByRole("button", { name: /^Opções do veículo, / });
const textoDaPilula = (pagina: string, chave: string) =>
  KPIS_POR_PAGINA.find((p) => p.id === pagina)?.textos?.[chave] ?? chave;
const tituloDaPagina = (pagina: string) => KPIS_POR_PAGINA.find((p) => p.id === pagina)?.titulo;
/** O grupo de pílulas de uma página (o `radiogroup` com o título como nome; «Despesas» também é uma
 *  pílula do Veículo, por isso filtra-se pelo papel). */
const grupoDe = (pagina: string) =>
  within(
    folha("Número em destaque")
      .getAllByLabelText(tituloDaPagina(pagina) as string)
      .find((e) => e.props.accessibilityRole === "radiogroup")!,
  );

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoPersonalizacao) {
  carregar(c.ajuste);
  await render(<EcraDefinicoes />);
  const op = c.operacao;
  // Um valor que os seletores nunca oferecem: o ecrã não o consegue pedir (vai-se direto ao registo).
  if (c.forcado) return;

  switch (op.tipo) {
    case "corVeiculo":
      await fireEvent.press(veiculo());
      await fireEvent.press(
        folha("Opções do veículo").getByRole("button", { name: /^Cor do Veículo, / }),
      );
      await fireEvent.press(
        folha("Cor do Veículo").getByRole("button", {
          name: op.valor ? `Cor ${nomeDaCor(op.valor)}` : "Cor automática",
        }),
      );
      return;
    case "corBotao":
      await fireEvent.press(screen.getByRole("button", { name: "Cor do botão flutuante" }));
      await fireEvent.press(
        folha("Cor do botão flutuante").getByRole("button", {
          name: `Cor do botão em ${op.nome}`,
        }),
      );
      await fireEvent.press(
        folha(`Cor do botão em ${op.nome}`).getByRole("button", {
          name: op.valor ? `Cor ${nomeDaCor(op.valor)}` : "Cor automática",
        }),
      );
      return;
    case "iconeVeiculo":
      await fireEvent.press(veiculo());
      await fireEvent.press(
        folha("Opções do veículo").getByRole("button", { name: /^Ícone das despesas, / }),
      );
      await fireEvent.press(
        folha("Ícone das despesas do veículo").getByRole("button", {
          name: op.valor ? nomeDoIcone(op.valor) : "Sem ícone",
        }),
      );
      return;
    case "notificacao":
      await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
      await fireEvent.press(
        folha("Notificações").getByRole("switch", {
          name: TITULO_DA_NOTIFICACAO[op.alvo as keyof typeof TITULO_DA_NOTIFICACAO],
        }),
      );
      return;
    case "destaque": {
      await fireEvent.press(screen.getByRole("button", { name: "Número em destaque" }));
      const grupo = grupoDe(op.pagina);
      await fireEvent.press(grupo.getByRole("radio", { name: textoDaPilula(op.pagina, op.chave) }));
      return;
    }
  }
}

/** Chama o registo com um valor que o ecrã não consegue pedir. */
function pedirForcado(c: CasoPersonalizacao) {
  const op = c.operacao;
  if (op.tipo === "corVeiculo") return escolherCor("A", "Veículo", op.valor);
  if (op.tipo === "corBotao") return escolherCor("A", op.nome, op.valor);
  if (op.tipo === "iconeVeiculo") return escolherIconeVeiculo("A", op.valor);
  if (op.tipo === "notificacao") return alternarNotificacao("A", op.alvo);
  return escolherDestaque("A", op.pagina, op.chave);
}

describe("EcraDefinicoes: a escrita dá os pacotes da web, byte a byte, em cada caso", () => {
  it.each(CASOS_PERSONALIZACAO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      const r = await pedirForcado(c);
      expect(r).toEqual({ estado: "invalido", erro: c.esperado.recusado });
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    const { pacote, desfazer } = c.esperado;
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(pacote)]);
    // UM valor absoluto, ou a lista e o mapa inteiros: nunca a `cfg` inteira.
    expect(Object.keys(mockPacotes[0])).toHaveLength(1);
    // Cor e ícone deixam UM ponto de desfazer (o serviço, como na web); o resto nenhum.
    expect(mockSnapshot).toHaveBeenCalledTimes(desfazer ? 1 : 0);
    // A web não avisa o sucesso de nenhuma destas, e a nativa também não.
    expect(mostrarToast).not.toHaveBeenCalled();
  });
});

describe("o ecrã", () => {
  it("tem as secções Geral (com Notificações) e Aparência (com a cor do botão e o Número em destaque)", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    const titulos = screen.getAllByRole("header").map((h) => h.props.children);
    // Personalização e Notificações eram secções de uma linha: juntaram-se a Aparência e Geral.
    expect(titulos).not.toContain("Personalização");
    expect(titulos).not.toContain("Notificações");
    const ordem = ["Geral", "Registo", "Veículo", "Aparência", "Dados"];
    expect(titulos.filter((t) => ordem.includes(t))).toEqual(ordem);
    expect(screen.getByRole("button", { name: "Cor do botão flutuante" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Número em destaque" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Notificações" })).toBeTruthy();
    // O Copiloto é de uma fase à parte (as Cores do aplicativo são da P9c: `EcraCoresApp.test.tsx`).
    expect(screen.queryByText(/Copiloto/)).toBeNull();
  });

  it("a folha da cor do botão traz o texto da web e as três páginas, cada uma com o seu botão", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Cor do botão flutuante" }));
    const f = folha("Cor do botão flutuante");
    expect(
      f.getByText(
        "O botão de registo rápido veste esta cor quando está na página. Nas outras fica na cor de destaque da app.",
      ),
    ).toBeTruthy();
    for (const nome of ["Despesa", "Receita", "Veículo"]) {
      expect(f.getByText(nome)).toBeTruthy();
      expect(f.getByRole("button", { name: `Cor do botão em ${nome}` })).toBeTruthy();
    }
  });

  it("o seletor de cor traz as 27 cores da grelha, nenhuma verde, e «Cor automática»", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Cor do botão flutuante" }));
    await fireEvent.press(screen.getByRole("button", { name: "Cor do botão em Receita" }));
    const f = folha("Cor do botão em Receita");
    const nomes = f
      .getAllByRole("button", { name: BOTAO_DE_COR })
      .map((b) => b.props.accessibilityLabel);
    expect(nomes).toEqual(CORES_GRELHA.map((c) => `Cor ${nomeDaCor(c)}`));
    expect(nomes).not.toContain("Cor verde");
    expect(f.getByRole("button", { name: "Cor automática" })).toBeTruthy();
  });

  it("a cor ativa leva a marca com a cor do contraste e as outras não", async () => {
    carregar({ categoriaCor: { Despesa: "#facc15" } });
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Cor do botão flutuante" }));
    await fireEvent.press(screen.getByRole("button", { name: "Cor do botão em Despesa" }));
    const f = folha("Cor do botão em Despesa");
    const ativa = f.getByRole("button", { name: "Cor amarelo vivo" });
    expect(ativa.props.accessibilityState).toMatchObject({ selected: true });
    // Amarelo claro: o traço é escuro (`corDoIconeSobre`).
    const marca = f.getByTestId("cor-marca", { hidden: true });
    expect(marca.props.stroke).toBe("#0f172a");
    const outra = f.getByRole("button", { name: "Cor violeta" });
    expect(outra.props.accessibilityState).toMatchObject({ selected: false });
    expect(f.getAllByTestId("cor-marca", { hidden: true })).toHaveLength(1);
  });

  it("o seletor de cor do Veículo avisa as cores que outra categoria já usa, sem as impedir", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(veiculo());
    await fireEvent.press(
      folha("Opções do veículo").getByRole("button", { name: /^Cor do Veículo, / }),
    );
    const f = folha("Cor do Veículo");
    // #f97316 é a cor automática de Alimentação.
    const emUso = f.getByRole("button", { name: "Cor laranja, já usada por outra categoria" });
    expect(emUso).toBeTruthy();
    expect(f.getAllByTestId("cor-em-uso").length).toBeGreaterThan(0);
    await fireEvent.press(emUso);
    await waitFor(() => expect(mockPacotes).toEqual([{ "cfg/categoriaCor/Veículo": "#f97316" }]));
  });

  it("a folha do ícone traz «Sem ícone» e os ícones, com o ativo marcado", async () => {
    carregar({ categoriaIcone: { Veículo: "car" } });
    await render(<EcraDefinicoes />);
    await fireEvent.press(veiculo());
    await fireEvent.press(
      folha("Opções do veículo").getByRole("button", { name: /^Ícone das despesas, / }),
    );
    const f = folha("Ícone das despesas do veículo");
    expect(f.getByRole("button", { name: "Sem ícone" })).toBeTruthy();
    expect(f.getByRole("button", { name: "carro" }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(f.getByRole("button", { name: "combustível" }).props.accessibilityState).toMatchObject({
      selected: false,
    });
    expect(mockTamanhos["Ícone das despesas do veículo"]).toBe("grande");
  });

  it("as linhas da folha do Veículo dizem Padrão e depois Personalizada ou Escolhido", async () => {
    carregar();
    const { unmount } = await render(<EcraDefinicoes />);
    await fireEvent.press(veiculo());
    expect(
      folha("Opções do veículo").getByRole("button", { name: "Cor do Veículo, Padrão" }),
    ).toBeTruthy();
    expect(
      folha("Opções do veículo").getByRole("button", { name: "Ícone das despesas, Padrão" }),
    ).toBeTruthy();
    await unmount();
    carregar({ categoriaCor: { Veículo: "#ef4444" }, categoriaIcone: { Veículo: "car" } });
    await render(<EcraDefinicoes />);
    await fireEvent.press(veiculo());
    expect(
      folha("Opções do veículo").getByRole("button", { name: "Cor do Veículo, Personalizada" }),
    ).toBeTruthy();
    expect(
      folha("Opções do veículo").getByRole("button", { name: "Ícone das despesas, Escolhido" }),
    ).toBeTruthy();
  });

  it("com o módulo Veículo desligado a cor e o ícone ficam à vista e desligados", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(veiculo());
    // Outro aparelho desliga o módulo com a folha aberta.
    await act(async () => {
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, showVeiculo: false } });
    });
    for (const nome of [/^Cor do Veículo, /, /^Ícone das despesas, /]) {
      const linha = folha("Opções do veículo").getByRole("button", { name: nome });
      expect(linha.props.accessibilityState).toMatchObject({ disabled: true });
      await fireEvent.press(linha);
    }
    expect(screen.queryByTestId("folha:Cor do Veículo")).toBeNull();
    expect(screen.queryByTestId("folha:Ícone das despesas do veículo")).toBeNull();
  });

  it("com letra muito grande a folha do Veículo rola e a das notificações também", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(veiculo());
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    expect(mockTamanhos["Notificações"]).toBe("conteudo");
    await definirEscalaDeLetra(ESCALA_GRANDE);
    expect(mockTamanhos["Opções do veículo"]).toBe("grande");
    expect(mockTamanhos["Notificações"]).toBe("grande");
    await definirEscalaDeLetra(ESCALA_NORMAL);
  });
});

describe("notificações: o estado dos interruptores", () => {
  it("«ausente» quer dizer os quatro ligados, com o texto da web", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    const f = folha("Notificações");
    expect(f.getByText("Escolha o que deve aparecer no sino, no topo da app.")).toBeTruthy();
    for (const titulo of Object.values(TITULO_DA_NOTIFICACAO)) {
      expect(f.getByRole("switch", { name: titulo }).props.accessibilityState).toMatchObject({
        checked: true,
      });
    }
  });

  it("numa lista parcial só os da lista estão ligados; tipos inválidos não contam", async () => {
    carregar({ notificacoesAtivas: ["fixa", "orcamento", "push" as never] });
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    const f = folha("Notificações");
    const ligado = (t: string) =>
      f.getByRole("switch", { name: t }).props.accessibilityState.checked as boolean;
    expect(ligado("Parcelas vencidas")).toBe(false);
    expect(ligado("Despesas fixas vencidas")).toBe(true);
    expect(ligado("Faturas vencidas")).toBe(false);
    expect(ligado("Orçamento estourado")).toBe(true);
  });

  it("o interruptor segue a configuração quando ela muda", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    await act(async () => {
      useCfgStore.setState({
        cfg: { ...useCfgStore.getState().cfg, notificacoesAtivas: ["parcela"] },
      });
    });
    expect(
      folha("Notificações").getByRole("switch", { name: "Faturas vencidas" }).props
        .accessibilityState,
    ).toMatchObject({ checked: false });
  });

  it("o destaque escolhido é o que a conta tem (ou o 1.º da página) e mostra-se marcado", async () => {
    carregar({ kpiDestaque: { despesas: "Média (3 meses)" } });
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Número em destaque" }));
    const f = folha("Número em destaque");
    const marcada = (pagina: string, chave: string) =>
      grupoDe(pagina).getByRole("radio", {
        name: textoDaPilula(pagina, chave),
      }).props.accessibilityState.checked as boolean;
    expect(marcada("despesas", "Média (3 meses)")).toBe(true);
    expect(marcada("despesas", "Total do mês")).toBe(false);
    // Nunca escolheu: a 1.ª da página.
    expect(marcada("receitas", "Total do mês")).toBe(true);
    expect(marcada("planejamento", "Total")).toBe(true);
    expect(f.getByText("Total dos tetos")).toBeTruthy();
    expect(mockTamanhos["Número em destaque"]).toBe("grande");
    expect(
      f.getByText(
        "Cada página mostra todos os seus números num quadro só: escolha qual deles aparece grande.",
      ),
    ).toBeTruthy();
  });

  it("cada pílula tem pelo menos 44 de altura", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Número em destaque" }));
    const radios = folha("Número em destaque").getAllByRole("radio");
    expect(radios).toHaveLength(KPIS_POR_PAGINA.reduce((n, p) => n + p.rotulos.length, 0));
    for (const r of radios) {
      const estilo = Array.isArray(r.props.style)
        ? Object.assign({}, ...r.props.style)
        : r.props.style;
      expect(estilo.minHeight).toBeGreaterThanOrEqual(44);
    }
  });
});

describe("as gravações leem a configuração NO INSTANTE do toque, não a do ecrã", () => {
  it("o toque de um redesenho atrasado nas notificações grava a partir da STORE", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    const aoAlternarAntigo = mockUltimosToques["Faturas vencidas"];
    // Outro aparelho desligou as parcelas entretanto; o ecrã redesenha-se...
    await act(async () => {
      useCfgStore.setState({
        cfg: {
          ...useCfgStore.getState().cfg,
          notificacoesAtivas: ["fixa", "fatura", "orcamento"],
        },
      });
    });
    // ...mas o toque que chega é o da função de ANTES (a lista era a de «ausente»).
    await act(async () => aoAlternarAntigo());
    await waitFor(() =>
      expect(mockPacotes).toEqual([{ "cfg/notificacoesAtivas": ["fixa", "orcamento"] }]),
    );
  });

  it("sem rede, dois toques seguidos nas notificações acabam com os dois efeitos", async () => {
    carregar();
    // O SDK aplica cada escrita à cópia local de imediato; aqui faz-se o mesmo à mão.
    const eco = (p: Record<string, unknown>) =>
      useCfgStore.setState({
        cfg: { ...useCfgStore.getState().cfg, notificacoesAtivas: p } as never,
      });
    mockEscrita.resposta = () => new Promise<void>(() => {});
    void alternarNotificacao("A", "fatura");
    expect(mockPacotes.at(-1)).toEqual({
      "cfg/notificacoesAtivas": ["parcela", "fixa", "orcamento"],
    });
    eco(mockPacotes.at(-1)!["cfg/notificacoesAtivas"] as never);
    void alternarNotificacao("A", "fixa");
    expect(mockPacotes.at(-1)).toEqual({ "cfg/notificacoesAtivas": ["parcela", "orcamento"] });
    eco(mockPacotes.at(-1)!["cfg/notificacoesAtivas"] as never);
    // E ligar de volta uma delas parte da lista já com as duas mudanças.
    void alternarNotificacao("A", "fatura");
    expect(mockPacotes.at(-1)).toEqual({
      "cfg/notificacoesAtivas": ["parcela", "orcamento", "fatura"],
    });
    expect(mockPacotes).toHaveLength(3);
  });

  it("sem rede, dois destaques seguidos em páginas diferentes acabam com os dois efeitos", async () => {
    carregar();
    const eco = (mapa: unknown) =>
      useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, kpiDestaque: mapa as never } });
    mockEscrita.resposta = () => new Promise<void>(() => {});
    void escolherDestaque("A", "despesas", "Maior categoria");
    eco(mockPacotes.at(-1)!["cfg/kpiDestaque"]);
    void escolherDestaque("A", "veiculo", "Km no mês");
    expect(mockPacotes.at(-1)).toEqual({
      "cfg/kpiDestaque": { despesas: "Maior categoria", veiculo: "Km no mês" },
    });
    expect(mockPacotes).toHaveLength(2);
  });

  it("uma lista de notificações estragada na base de dados perde os tipos inválidos antes de alternar", async () => {
    carregar({ notificacoesAtivas: ["fatura", "push" as never, "fixa"] });
    await alternarNotificacao("A", "parcela");
    expect(mockPacotes).toEqual([{ "cfg/notificacoesAtivas": ["fatura", "fixa", "parcela"] }]);
  });
});

describe("recusas", () => {
  it("configuração por carregar: não grava e diz porquê", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    await act(async () => useCfgStore.setState({ carregado: false }));
    await fireEvent.press(folha("Notificações").getByRole("switch", { name: "Faturas vencidas" }));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        expect.stringMatching(/Alguns valores não sincronizaram/),
      ),
    );
    expect(mockPacotes).toEqual([]);
  });

  it.each([
    ["Cor", () => escolherCor("A", "Veículo", "#ef4444")],
    ["Ícone", () => escolherIconeVeiculo("A", "car")],
    ["Notificação", () => alternarNotificacao("A", "fatura")],
    ["Destaque", () => escolherDestaque("A", "despesas", "Maior categoria")],
  ])("%s com a configuração com erro de sincronização: não grava", async (_nome, pedir) => {
    carregar();
    useCfgStore.setState({ erro: true });
    expect(await pedir()).toMatchObject({ estado: "invalido" });
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("sem sessão: avisa e não grava", async () => {
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    await act(async () => useAuthStore.setState({ sessao: null }));
    await fireEvent.press(folha("Notificações").getByRole("switch", { name: "Faturas vencidas" }));
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });

  it("se o servidor recusar dentro do limite, a frase vai para o toast e deixa repetir", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("Nome de teste recusado."));
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    await fireEvent.press(folha("Notificações").getByRole("switch", { name: "Faturas vencidas" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Nome de teste recusado."));
    mockEscrita.resposta = () => Promise.resolve();
    await fireEvent.press(folha("Notificações").getByRole("switch", { name: "Faturas vencidas" }));
    await waitFor(() => expect(mockPacotes.length).toBe(2));
  });

  it("nomes que não são Despesa, Receita nem Veículo, ou ícone sem lista, recusam sem gravar", async () => {
    carregar();
    expect(await escolherCor("A", "", "#ef4444")).toMatchObject({ estado: "invalido" });
    expect(await escolherCor("A", "Veículo ", "#ef4444")).toMatchObject({ estado: "invalido" });
    expect(await escolherCor("A", "Veículo", undefined as never)).toMatchObject({
      estado: "invalido",
    });
    expect(await escolherIconeVeiculo("A", " car")).toMatchObject({ estado: "invalido" });
    expect(await escolherDestaque("A", "despesas", "")).toMatchObject({ estado: "invalido" });
    expect(mockPacotes).toEqual([]);
  });
});

describe("um pedido de cada vez por controlo", () => {
  it("um segundo toque no mesmo interruptor não pede outra vez, e ele fica desligado", async () => {
    const acabar: (() => void)[] = [];
    mockEscrita.resposta = () => new Promise<void>((r) => acabar.push(r));
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    const interruptor = () =>
      folha("Notificações").getByRole("switch", { name: "Faturas vencidas" });
    await fireEvent.press(interruptor());
    await fireEvent.press(interruptor());
    expect(mockPacotes).toHaveLength(1);
    expect(interruptor().props.accessibilityState).toMatchObject({ disabled: true });
    // Os outros tipos continuam livres.
    await fireEvent.press(folha("Notificações").getByRole("switch", { name: "Parcelas vencidas" }));
    expect(mockPacotes).toHaveLength(2);
    await act(async () => acabar.forEach((f) => f()));
  });

  it("as pílulas de uma página desligam enquanto o pedido corre; as outras páginas ficam livres", async () => {
    const acabar: (() => void)[] = [];
    mockEscrita.resposta = () => new Promise<void>((r) => acabar.push(r));
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Número em destaque" }));
    const grupo = (p: string) => grupoDe(p);
    await fireEvent.press(grupo("despesas").getByRole("radio", { name: "Maior categoria" }));
    await fireEvent.press(grupo("despesas").getByRole("radio", { name: "Média (3 meses)" }));
    expect(mockPacotes).toHaveLength(1);
    expect(
      grupo("despesas").getByRole("radio", { name: "Média (3 meses)" }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    await fireEvent.press(grupo("veiculo").getByRole("radio", { name: "Km no mês" }));
    expect(mockPacotes).toHaveLength(2);
    await act(async () => acabar.forEach((f) => f()));
  });
});

describe("sem rede: a gravação passa os 2 s e diz que ficou guardado", () => {
  it("a notificação não tem aviso de sucesso, mas o «guardado no telemóvel» aparece", async () => {
    const { MSG_PENDENTE } = jest.requireActual("@partilhado/utils/dados/erroDados");
    mockEscrita.resposta = () => new Promise<void>(() => {});
    mockEscrita.ligado = false;
    carregar();
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Notificações" }));
    await fireEvent.press(folha("Notificações").getByRole("switch", { name: "Faturas vencidas" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_PENDENTE), {
      timeout: 4000,
    });
    expect(mockPacotes).toEqual([{ "cfg/notificacoesAtivas": ["parcela", "fixa", "orcamento"] }]);
  }, 10000);
});
