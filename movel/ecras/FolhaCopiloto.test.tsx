// O Copiloto LOCAL na app nativa (P7e). Primeiro a prova de paridade: os casos de
// `testes/casosCopiloto.ts` (conta fictícia, respostas escritas à mão) correm no ecrã e o que a
// pessoa vê, em segmentos de texto e de negrito, tem de ser, byte a byte, o que o caso escreve e o
// que o `CopilotoCard` da web mostra (`components/CopilotoParidade.test.tsx`). Depois o
// comportamento da folha: estado vazio, o campo, as sugestões, a ordem, o limite de 30 trocas, o
// leitor de ecrã, o erro a responder e a ação de separar para um fundo (que grava pelo
// `contribuirParaFundo` da P7d, com a confirmação por cima da folha aberta).
import { AccessibilityInfo, Keyboard, StyleSheet } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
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
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_COPILOTO,
  dadosDoCaso,
  RESPOSTA_DESCONHECIDA,
  type CasoCopiloto,
} from "@partilhado/testes/casosCopiloto";
import { criarServidorFalso } from "@partilhado/testes/casosFundosEscrita";
import type { SegmentoTexto } from "@partilhado/utils/analise/partirNegrito";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { SUGESTOES_COPILOTO } from "@partilhado/utils/analise/respostaLocal";
import { TEMAS } from "../tema";
import { fixarRelogio } from "./dadosDeTeste";
import FolhaCopiloto, { ORDEM_SUGESTOES, SUGESTOES_PT } from "./FolhaCopiloto";
import { MSG_ERRO_RESPONDER, useConversaCopiloto } from "./useConversaCopiloto";

let mockServidor = criarServidorFalso({ "fundos/F1/atual": 10000 });
const mockRede = { recusa: null as Error | null };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {
    if (mockRede.recusa) throw mockRede.recusa;
  }),
  gravarValor: jest.fn(),
  estaLigado: () => true,
}));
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
  update: jest.fn(),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "ID" }),
  runTransaction: (r: { caminho: string }, f: (v: number | null) => number) =>
    mockServidor.runTransaction(r.caminho, f),
}));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
const mockRegistarErro = jest.fn<Promise<void>, unknown[]>(async () => {});
jest.mock("@partilhado/services/erroService", () => ({
  registrarErro: (...a: unknown[]) => mockRegistarErro(...a),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo?: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo?: boolean }) =>
    mockConfirmar(mensagem, acao),
}));
// A pergunta que a camada local responde é a única chamada que se pode fazer falhar.
const mockResponder = jest.fn<unknown, unknown[]>();
jest.mock("@partilhado/utils/analise/respostaLocal", () => {
  const real = jest.requireActual("@partilhado/utils/analise/respostaLocal");
  return { ...real, responderLocal: (...a: unknown[]) => mockResponder(...a) };
});
// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta.
jest.mock("../componentes/BottomSheet", () => {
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
jest.mock("../componentes/EcraSobreposto", () => {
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
jest.mock("../componentes/PainelFlutuante", () => {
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

/** A cor em todos os 12 temas (o tema de omissão varia). */
const coresDoTema = (c: "verde" | "textoSuave") => Object.values(TEMAS).map((t) => t[c]);

type HostElement = ReturnType<typeof screen.getByTestId>;

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });

/** Põe a conta do caso nas stores (o que a conta tem quando a pessoa pergunta). */
function carregar(c: Pick<CasoCopiloto, "conta" | "mesVisivel" | "copiloto">) {
  const d = dadosDoCaso(c.conta);
  useCfgStore.setState({
    cfg: { ...d.cfg, ...(c.copiloto ? { copiloto: c.copiloto } : {}) },
    carregado: true,
    erro: false,
  });
  useReceitasStore.setState(lista(d.receitas));
  useDespesasStore.setState(lista(d.despesas));
  useDespesasFixasStore.setState(lista(d.despesasFixas));
  useParcelasStore.setState(lista(d.parcelas));
  useTransferenciasStore.setState(lista(d.transferencias));
  useEventosStore.setState(lista(d.eventos));
  useFundosStore.setState(lista(d.fundos));
  useVeiculoStore.setState({ dados: d.veiculo, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes: c.mesVisivel ?? "2026-07" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
}

/** A folha com a conversa de verdade (o Início é que a guarda). */
function Folha({ erroDados = false }: { erroDados?: boolean }) {
  const conversa = useConversaCopiloto();
  return <FolhaCopiloto aberta aoFechar={() => {}} conversa={conversa} erroDados={erroDados} />;
}

const campo = () => screen.getByLabelText("Pergunta ao Copiloto");
const botaoPerguntar = () => screen.getByRole("button", { name: "Perguntar" });

async function perguntar(pergunta: string) {
  await fireEvent.changeText(campo(), pergunta);
  await fireEvent.press(botaoPerguntar());
}

/** O que se vê da resposta: texto e negrito (peso 700), vizinhos do mesmo estilo juntos. */
function segmentosDe(texto: HostElement): SegmentoTexto[] {
  const segmentos: SegmentoTexto[] = [];
  for (const no of texto.children) {
    const t = typeof no === "string" ? no : no.children.join("");
    const negrito =
      typeof no !== "string" && StyleSheet.flatten(no.props.style)?.fontWeight === "700";
    if (t === "") continue;
    const ultimo = segmentos[segmentos.length - 1];
    if (ultimo && ultimo.negrito === negrito) ultimo.texto += t;
    else segmentos.push({ texto: t, negrito });
  }
  return segmentos;
}

/** As respostas no ecrã, de cima para baixo (a mais recente primeiro). */
const respostas = () => screen.queryAllByTestId(/^resposta-/);

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockServidor = criarServidorFalso({ "fundos/F1/atual": 10000 });
  mockRede.recusa = null;
  mockConfirmar.mockImplementation(async () => true);
  mockResponder.mockImplementation(
    jest.requireActual("@partilhado/utils/analise/respostaLocal").responderLocal,
  );
  jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
});

describe("FolhaCopiloto: as respostas dos casos escritos à mão, em texto e em negrito", () => {
  it.each(CASOS_COPILOTO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    carregar(c);
    await render(<Folha />);
    // A variante é quantas perguntas já foram feitas: pergunta-se a mesma até lá chegar.
    for (let i = 0; i < (c.variante ?? 0); i++) await perguntar(c.pergunta);
    await perguntar(c.pergunta);

    expect(segmentosDe(respostas()[0])).toEqual(c.segmentos);
    // O leitor de ecrã lê o texto simples (sem negrito).
    expect(respostas()[0].props.accessibilityLabel).toBe(c.segmentos.map((s) => s.texto).join(""));
    // O botão de separar só aparece quando o plano traz a ação.
    expect(screen.queryAllByRole("button", { name: /^Separar / })).toHaveLength(c.acao ? 1 : 0);
    expect(screen.queryByText("Separar € 316,67 para Viagem") !== null).toBe(c.acao !== undefined);
  });
});

describe("FolhaCopiloto: o campo, as sugestões e a conversa", () => {
  beforeEach(() => carregar({ conta: "base" }));

  it("estado vazio: o campo, as boas-vindas e as 5 sugestões em linhas, sem respostas", async () => {
    await render(<Folha />);
    expect(screen.getByRole("header", { name: "Copiloto" })).toBeTruthy();
    expect(screen.getByText("O que quer saber?")).toBeTruthy();
    expect(
      screen.getByText(
        "Gastos, orçamento, parcelas, cartões e poupança. As contas são feitas aqui, no telemóvel.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Sugestões")).toBeNull();
    expect(screen.queryByText("Outras perguntas")).toBeNull();
    expect(screen.queryByText("Nova conversa")).toBeNull();
    expect(campo().props.placeholder).toBe("Pergunte ao Copiloto");
    expect(campo().props.maxLength).toBe(200);
    // As 5, na ordem do desenho, com a primeira letra maiúscula.
    const botoes = screen
      .getAllByRole("button")
      .filter((b) => b.props.accessibilityLabel !== "Perguntar");
    expect(botoes.map((b) => b.props.accessibilityLabel)).toEqual(
      ORDEM_SUGESTOES.map((s) => SUGESTOES_PT[s]),
    );
    expect(screen.getByText("Qual é o meu saldo?")).toBeTruthy();
    expect(respostas()).toHaveLength(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a ordem das sugestões tem o mesmo conjunto que a da web", () => {
    expect([...ORDEM_SUGESTOES].sort()).toEqual([...SUGESTOES_COPILOTO].sort());
  });

  it("o campo é de 1 a 4 linhas, Enter envia e o enviar é o único primário", async () => {
    await render(<Folha />);
    expect(campo().props.multiline).toBe(true);
    expect(campo().props.submitBehavior).toBe("blurAndSubmit");
    expect(campo().props.returnKeyType).toBe("send");
    expect(campo().props.autoFocus).toBeFalsy();
    const estilo = StyleSheet.flatten(campo().props.style);
    expect(estilo.maxHeight).toBe(4 * 24 + 20);
  });

  it("uma sugestão pergunta logo, limpa o campo, e a resposta nova fica em cima", async () => {
    await render(<Folha />);
    await fireEvent.press(screen.getByRole("button", { name: "qual é o meu saldo?" }));
    expect(campo().props.value).toBe("");
    // Com conversa, as sugestões passam a pílulas por baixo do campo, sem rótulo.
    await fireEvent.press(screen.getByRole("button", { name: "resumo do mês" }));
    expect(respostas()).toHaveLength(2);
    expect(screen.queryByText("Sugestões")).toBeNull();
    expect(screen.queryByText("Outras perguntas")).toBeNull();
    expect(screen.queryByText("O que quer saber?")).toBeNull();
    expect(respostas()[0].props.accessibilityLabel).toMatch(/^Julho 2026: € 2\.300,00/);
    expect(respostas()[1].props.accessibilityLabel).toMatch(/^O saldo de julho 2026/);
    // A pergunta vai num balão à direita, com o rótulo próprio.
    expect(screen.getByLabelText("Perguntou: Resumo do mês")).toBeTruthy();
    expect(screen.getByLabelText("Perguntou: Qual é o meu saldo?")).toBeTruthy();
  });

  it("cada troca é um grupo e a nova conversa apaga tudo e volta às boas-vindas", async () => {
    await render(<Folha />);
    await perguntar("qual meu saldo?");
    await perguntar("resumo do mês");
    const grupos = screen.getAllByTestId(/^troca-/);
    expect(grupos).toHaveLength(2);
    // Não é `accessible`: senão o leitor de ecrã fundia a troca e escondia o botão Separar.
    expect(grupos[0].props.role).toBe("group");
    expect(grupos[0].props.accessible).toBeFalsy();
    await fireEvent.press(screen.getByRole("button", { name: "Nova conversa" }));
    expect(respostas()).toHaveLength(0);
    expect(screen.getByText("O que quer saber?")).toBeTruthy();
  });

  it("as sugestões estão em PT-PT e cada uma dá a mesma resposta que a frase da web", async () => {
    // Cada pergunta numa conversa nova: repetir na mesma conversa varia a frase de propósito.
    for (const s of SUGESTOES_COPILOTO) {
      const web = await render(<Folha />);
      await perguntar(s);
      const daWeb = respostas()[0].props.accessibilityLabel;
      await web.unmount();
      const pt = await render(<Folha />);
      await fireEvent.press(screen.getByRole("button", { name: SUGESTOES_PT[s] }));
      expect(respostas()[0].props.accessibilityLabel).toBe(daWeb);
      expect(screen.getAllByText(/^[A-ZÀ-Ú]/).length).toBeGreaterThan(0);
      await pt.unmount();
    }
    expect(Object.values(SUGESTOES_PT).join(" ")).not.toMatch(/pesando|qual meu|o que eu/);
  });

  it("enviar pelo teclado pergunta e fecha o teclado; o botão também", async () => {
    const fechar = jest.spyOn(Keyboard, "dismiss");
    await render(<Folha />);
    await fireEvent.changeText(campo(), "qual meu saldo?");
    await fireEvent(campo(), "submitEditing");
    expect(respostas()).toHaveLength(1);
    expect(fechar).toHaveBeenCalledTimes(1);
    // Enviar limpa o campo.
    expect(campo().props.value).toBe("");
    await fireEvent.changeText(campo(), "qual meu saldo?");
    await fireEvent.press(botaoPerguntar());
    expect(respostas()).toHaveLength(2);
    expect(fechar).toHaveBeenCalledTimes(2);
  });

  it("«Perguntar» está desligado com o campo vazio e uma pergunta em branco não responde", async () => {
    await render(<Folha />);
    expect(botaoPerguntar().props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.changeText(campo(), "   ");
    await fireEvent(campo(), "submitEditing");
    expect(respostas()).toHaveLength(0);
  });

  it("o enviar é um botão só de ícone dentro do campo, com alvo de 44", async () => {
    await render(<Folha />);
    const estilo = StyleSheet.flatten(botaoPerguntar().props.style);
    expect(estilo).toMatchObject({ minHeight: 44, minWidth: 44 });
  });

  it("a pergunta tem no máximo 200 caracteres", async () => {
    await render(<Folha />);
    await perguntar("a".repeat(300));
    expect(screen.getByText("a".repeat(200))).toBeTruthy();
    expect(screen.queryByText("a".repeat(201))).toBeNull();
  });

  it("guarda no máximo 30 trocas, a mais antiga sai", async () => {
    await render(<Folha />);
    for (let i = 1; i <= 32; i++) await perguntar(`pergunta ${i}`);
    expect(respostas()).toHaveLength(30);
    expect(screen.getByText("pergunta 32")).toBeTruthy();
    expect(screen.getByText("pergunta 3")).toBeTruthy();
    expect(screen.queryByText("pergunta 2")).toBeNull();
    expect(screen.queryByText("pergunta 1")).toBeNull();
  });

  it("a resposta nova é anunciada ao leitor de ecrã em texto simples", async () => {
    await render(<Folha />);
    await perguntar("qual meu saldo?");
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      "O saldo de julho 2026 é € 1.340,00 (receitas menos despesas).",
    );
  });

  it("um domínio por sincronizar avisa por baixo do campo e responde na mesma", async () => {
    await render(<Folha erroDados />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(
      screen.getByText("Alguns dados não sincronizaram. Os números podem estar incompletos."),
    ).toBeTruthy();
    await perguntar("qual meu saldo?");
    expect(respostas()).toHaveLength(1);
  });

  it("modo discreto: a resposta mostra os valores inteiros (foi pedida)", async () => {
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, modoDiscreto: true } });
    await render(<Folha />);
    await perguntar("qual meu saldo?");
    expect(respostas()[0].props.accessibilityLabel).toContain("€ 1.340,00");
    expect(screen.queryByText(/••••/)).toBeNull();
  });

  it("sair da conta apaga a conversa; entrar noutra começa limpa", async () => {
    await render(<Folha />);
    await perguntar("qual meu saldo?");
    expect(respostas()).toHaveLength(1);
    await act(async () => useAuthStore.setState({ status: "deslogado", sessao: null }));
    expect(respostas()).toHaveLength(0);
  });

  it("A, depois B, depois A sem perguntar nada pelo meio: a conversa de A não ressuscita", async () => {
    // O Início pode não se desmontar ao sair da conta: a conversa não pode ficar à espera do uid.
    await render(<Folha />);
    await perguntar("qual meu saldo?");
    expect(respostas()).toHaveLength(1);
    await act(async () => useAuthStore.setState({ status: "deslogado", sessao: null }));
    await act(async () =>
      useAuthStore.setState({ status: "autenticado", sessao: { uid: "B", email: null } }),
    );
    expect(respostas()).toHaveLength(0);
    await act(async () =>
      useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } }),
    );
    expect(respostas()).toHaveLength(0);
  });
});

describe("FolhaCopiloto: erro a responder", () => {
  beforeEach(() => carregar({ conta: "base" }));

  it("a pessoa vê a frase e o registo leva SÓ o erro, nunca a pergunta", async () => {
    mockResponder.mockImplementationOnce(() => {
      throw new Error("falhou ao ler «quanto gastei no segredo?»");
    });
    await render(<Folha />);
    await perguntar("quanto gastei no segredo?");
    expect(respostas()[0].props.accessibilityLabel).toBe(MSG_ERRO_RESPONDER);
    expect(MSG_ERRO_RESPONDER).toBe("Não foi possível responder agora.");
    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
    const [uid, erro] = mockRegistarErro.mock.calls[0] as [string, Record<string, unknown>];
    expect(uid).toBe("A");
    expect(erro.mensagem).toBe("falhou ao ler «[pergunta]»");
    expect(JSON.stringify(erro)).not.toContain("segredo");
    // A pergunta seguinte responde normalmente e não repete a falha.
    await perguntar("qual meu saldo?");
    // (a variante rodou: a frase é a segunda do saldo)
    expect(respostas()[0].props.accessibilityLabel).toContain("€ 1.340,00");
    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
  });
});

describe("FolhaCopiloto: nova conversa com um Separar a correr", () => {
  it("a troca nova não herda o id nem a nota do Separar que estava a correr", async () => {
    carregar({ conta: "plano" });
    mockServidor.travar();
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await fireEvent.press(screen.getByRole("button", { name: /^Separar / }));
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    await fireEvent.press(screen.getByRole("button", { name: "Nova conversa" }));
    await perguntar("o que eu devo fazer?");
    await act(async () => mockServidor.libertar());
    await waitFor(() => expect(mockServidor.transacoes).toHaveLength(1));
    // A troca nova continua com o botão e sem nota (o id novo não é o do Separar antigo).
    expect(screen.getAllByTestId(/^resposta-/)).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Separar / })).toBeTruthy();
    expect(screen.queryByText(/separado\(s\)/)).toBeNull();
  });
});

describe("FolhaCopiloto: tentar outra vez", () => {
  beforeEach(() => carregar({ conta: "base" }));

  it("a troca com erro mostra «Tentar outra vez»; tocar repete a pergunta e substitui a troca", async () => {
    mockResponder.mockImplementationOnce(() => {
      throw new Error("falhou");
    });
    await render(<Folha />);
    await perguntar("qual meu saldo?");
    expect(screen.getByText(MSG_ERRO_RESPONDER)).toBeTruthy();
    // Sem vermelho: o texto do erro é o suave e o ícone o amarelo.
    expect(coresDoTema("textoSuave")).toContain(
      StyleSheet.flatten(respostas()[0].props.style).color,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Tentar outra vez" }));
    expect(respostas()).toHaveLength(1);
    expect(screen.queryByText("Tentar outra vez")).toBeNull();
    expect(screen.queryByText(MSG_ERRO_RESPONDER)).toBeNull();
    expect(respostas()[0].props.accessibilityLabel).toContain("€ 1.340,00");
    // Só o erro foi registado, e sem a pergunta.
    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
  });

  it("se falhar outra vez, volta a oferecer «Tentar outra vez»", async () => {
    mockResponder.mockImplementation(() => {
      throw new Error("falhou");
    });
    await render(<Folha />);
    await perguntar("qual meu saldo?");
    await fireEvent.press(screen.getByRole("button", { name: "Tentar outra vez" }));
    expect(respostas()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Tentar outra vez" })).toBeTruthy();
  });
});

describe("FolhaCopiloto: separar para um fundo", () => {
  const separar = () => screen.getByRole("button", { name: "Separar € 316,67 para Viagem" });

  beforeEach(() => carregar({ conta: "plano" }));

  it("confirma com a folha aberta, sem vermelho, e grava pela contribuição da P7d", async () => {
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await fireEvent.press(separar());

    await waitFor(() => expect(mockServidor.transacoes).toEqual(["fundos/F1/atual"]));
    expect(mockConfirmar).toHaveBeenCalledWith("Separar € 316,67 para Viagem?", {
      verbo: "Separar",
    });
    // 100,00 + 316,67
    expect(mockServidor.valores["fundos/F1/atual"]).toBe(41667);
    expect(mostrarToast).toHaveBeenCalledWith("€ 316,67 separado(s) para Viagem");
    // O botão desaparece e o aviso fica dentro da folha (o toast fica por baixo dela).
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Separar / })).toBeNull());
    expect(screen.getByText("€ 316,67 separado(s) para Viagem")).toBeTruthy();
    // A nota de sucesso é verde e lê-se em voz alta, uma vez.
    const corNota = StyleSheet.flatten(
      screen.getByText("€ 316,67 separado(s) para Viagem").props.style,
    ).color;
    expect(coresDoTema("verde")).toContain(corNota);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      "€ 316,67 separado(s) para Viagem",
    );
  });

  it("no modo discreto o aviso não diz o valor", async () => {
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, modoDiscreto: true } });
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await fireEvent.press(separar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Separado para Viagem"));
  });

  it("cancelar a confirmação não grava e deixa o botão", async () => {
    mockConfirmar.mockImplementation(async () => false);
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await fireEvent.press(separar());
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    expect(mockServidor.transacoes).toEqual([]);
    expect(separar()).toBeTruthy();
  });

  it("uma pergunta nova apaga o botão da resposta anterior", async () => {
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    expect(separar()).toBeTruthy();
    await perguntar("qual meu saldo?");
    expect(screen.queryByRole("button", { name: /^Separar / })).toBeNull();
  });

  it("só a resposta mais recente que trouxe a ação tem o botão", async () => {
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await perguntar("qual é o plano?");
    expect(screen.getAllByRole("button", { name: /^Separar / })).toHaveLength(1);
  });

  it("sem rede recusa dentro da folha, não grava e deixa repetir", async () => {
    mockRede.recusa = new Error(MSG_SEM_REDE);
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await fireEvent.press(separar());
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByText(MSG_SEM_REDE)).toBeTruthy();
    expect(mockServidor.transacoes).toEqual([]);
    expect(separar().props.accessibilityState?.disabled).toBeFalsy();
    // A rede volta: repete e soma.
    mockRede.recusa = null;
    await fireEvent.press(separar());
    await waitFor(() => expect(mockServidor.valores["fundos/F1/atual"]).toBe(41667));
  });

  it("duas pressões seguidas somam uma só vez e o botão fica desligado enquanto corre", async () => {
    mockServidor.travar();
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await fireEvent.press(separar());
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalledTimes(1));
    await fireEvent.press(screen.getByRole("button", { name: /^Separar / }));
    await act(async () => mockServidor.libertar());
    await waitFor(() => expect(mockServidor.transacoes).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 30));
    expect(mockServidor.transacoes).toHaveLength(1);
    expect(mockServidor.valores["fundos/F1/atual"]).toBe(41667);
  });

  it("o fundo apagado entretanto: diz que já não existe, sem somar", async () => {
    await render(<Folha />);
    await perguntar("o que eu devo fazer?");
    await act(async () => useFundosStore.setState(lista([])));
    await fireEvent.press(separar());
    await waitFor(() => expect(screen.getByText("Este fundo já não existe.")).toBeTruthy());
    expect(mockServidor.transacoes).toEqual([]);
  });
});

describe("a pergunta desconhecida", () => {
  it("dá a resposta padrão, sem ação e sem pedir nada à rede", async () => {
    carregar({ conta: "base" });
    await render(<Folha />);
    await perguntar("qual é a capital de França?");
    expect(respostas()[0].props.accessibilityLabel).toBe(RESPOSTA_DESCONHECIDA);
    expect(screen.queryByRole("button", { name: /^Separar / })).toBeNull();
  });
});
