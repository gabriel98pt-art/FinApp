import { Alert, Keyboard, ScrollView } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { VEICULO_VAZIO } from "@partilhado/constants/veiculoPadrao";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import {
  canonico,
  caminhoNoCalendario,
  CASOS_EDICAO,
  CASOS_PARCELADA,
  CASOS_REGISTO,
  CASOS_TROCA,
  CASOS_VEICULO,
  ID_EDITADO,
  ID_FIXO,
  type CasoEdicao,
  type CasoParcelada,
  type CasoRegisto,
  type CasoTroca,
  type CasoVeiculo,
} from "@partilhado/testes/casosRegisto";
import type { Abastecimento, DespesaCorrente, Receita } from "@partilhado/types";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import { terminarSaidasDeTeste } from "./terminarSaidasDeTeste";

// A saída das folhas acaba quando o teste o diz (ver `mockScreensComControlo.ts`).
jest.mock("react-native-screens", () => jest.requireActual("./mockScreensComControlo").criarMock());
import RegistoRapido, {
  MSG_JA_NAO_EXISTE,
  MSG_SEM_SESSAO,
  type TipoFolha,
  type TipoRegisto,
} from "./RegistoRapido";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import { opcaoDeConta } from "../prova/opcaoDeConta";

// Só o ponto de escrita e o servidor são simulados: o serviço de lançamentos, o limite de espera e
// o `montarRegisto` partilhado correm a sério, para o pacote final se poder comparar com o da web.
const mockGravado: Record<string, unknown> = {};
const mockEscrita = {
  /** O que `gravarValor` devolve: por omissão confirma; os testes trocam-no. */
  resposta: (): Promise<void> => Promise.resolve(),
  chamadas: 0,
  ligado: true as boolean | undefined,
};
jest.mock("@partilhado/services/outbox", () => ({
  gravarValor: (_uid: string, caminho: string, valor: unknown) => {
    mockEscrita.chamadas += 1;
    mockGravado[caminho] = valor;
    return mockEscrita.resposta();
  },
  gravarPatch: (_uid: string, patch: Record<string, unknown>) => {
    mockEscrita.chamadas += 1;
    Object.assign(mockGravado, patch);
    return mockEscrita.resposta();
  },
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
jest.mock("firebase/database", () => ({
  onValue: jest.fn(),
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
}));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

const limparGravado = () => {
  for (const k of Object.keys(mockGravado)) delete mockGravado[k];
};

/** Só a data é falsa (15/07/2026): os temporizadores reais continuam. */
function fixarHoje() {
  jest.useFakeTimers({
    now: new Date(2026, 6, 15, 12, 0, 0),
    doNotFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "setImmediate",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "performance",
      "hrtime",
    ],
  });
}

function definirConta(parcial: Partial<typeof CONFIG_PADRAO> = {}) {
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, ...parcial } });
}

beforeEach(() => {
  jest.clearAllMocks();
  limparGravado();
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.chamadas = 0;
  mockEscrita.ligado = true;
  useTemaEscolhidoStore.setState({ tema: "anel-claro" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  definirConta();
  useDespesasStore.setState({ itens: [], carregado: true });
  useReceitasStore.setState({ itens: [], carregado: true });
  useVeiculoStore.setState({ dados: VEICULO_VAZIO, carregado: true });
  fixarHoje();
});
afterEach(() => jest.useRealTimers());

/** O campo do valor ao parcelar: o rótulo é o mesmo da opção (Valor total / Valor da parcela), que é
 *  um rádio; o campo é o que não é. */
const campoDoValor = (rotulo: string) => {
  const campo = screen.getAllByLabelText(rotulo).find((e) => e.props.accessibilityRole !== "radio");
  if (!campo) throw new Error(`Sem campo ${rotulo}`);
  return campo;
};

async function montar(tipo: TipoFolha = "despesa") {
  const aoFechar = jest.fn();
  const ecra = await render(<RegistoRapido aberta tipo={tipo} aoFechar={aoFechar} />);
  return { aoFechar, ...ecra };
}

async function escrever(rotulo: string, texto: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), texto);
}

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(digitos: string) {
  for (const d of digitos) {
    const campo = screen.getByLabelText("Quanto?");
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

async function escolher(gatilho: RegExp, opcao: string) {
  await fireEvent.press(screen.getByRole("button", { name: gatilho }));
  await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta(opcao) }));
  // A folha do seletor sai; só quando acaba pode abrir outra vez.
  await terminarSaidasDeTeste();
}

const registar = () => fireEvent.press(screen.getByRole("button", { name: "Registar" }));

/** Escolhe a despesa a que o reembolso se refere (`""` = «Sem despesa de origem»). */
async function escolherOrigem(id: string, existentes: Record<string, unknown>[] = []) {
  const nome =
    id === "" ? "Sem despesa de origem" : String(existentes.find((d) => d.id === id)?.descricao);
  await fireEvent.press(screen.getByRole("button", { name: /^Despesa de origem/ }));
  await fireEvent.press(screen.getByRole("button", { name: new RegExp(nome) }));
}

describe("RegistoRapido: formulário", () => {
  it("despesa: valor, descrição, data, categoria e um só botão primário", async () => {
    await montar("despesa");
    expect(screen.getByText("Nova despesa")).toBeTruthy();
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
    expect(screen.getByLabelText("Descrição")).toBeTruthy();
    expect(screen.getByText("Data")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Categoria, Escolher" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Fonte/ })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Registar" })).toHaveLength(1);
  });

  it("receita: o seletor é de Fonte", async () => {
    await montar("receita");
    expect(screen.getByText("Nova receita")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fonte, Escolher" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Categoria/ })).toBeNull();
  });

  it("o cartão só aparece havendo contas e usa o nome atual", async () => {
    const { unmount } = await montar();
    expect(screen.queryByRole("button", { name: /^Cartão/ })).toBeNull();
    await unmount();
    definirConta({ contasCartoes: ["Nubank"] });
    await montar();
    expect(screen.getByRole("button", { name: "Cartão, Escolher" })).toBeTruthy();
  });

  it("sem categorias (lista vazia) o seletor abre e avisa; o registo cai em Outros", async () => {
    definirConta({ categoriasDespesa: [] });
    await montar();
    await fireEvent.press(screen.getByRole("button", { name: /^Categoria/ }));
    expect(screen.getByText("Nenhuma categoria ainda. Crie em Definições.")).toBeTruthy();
  });

  it("sem fontes (lista vazia) o aviso fala de fontes, não de categorias", async () => {
    definirConta({ fontesReceita: [] });
    await montar("receita");
    await fireEvent.press(screen.getByRole("button", { name: /^Fonte/ }));
    expect(screen.getByText("Nenhuma fonte ainda. Crie em Definições.")).toBeTruthy();
  });

  it("abrir de novo recomeça com o formulário vazio", async () => {
    const aoFechar = jest.fn();
    const { rerender } = await render(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    await escrever("Descrição", "Café");
    await digitar("250");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("2,50");
    await rerender(<RegistoRapido aberta={false} tipo="despesa" aoFechar={aoFechar} />);
    await terminarSaidasDeTeste();
    await rerender(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
  });
});

describe("RegistoRapido: Categoria e Cartão", () => {
  afterEach(async () => definirEscalaDeLetra(ESCALA_NORMAL));

  it("lado a lado quando há os dois; sozinho cada um ocupa a linha toda", async () => {
    definirConta({ contasCartoes: ["Nubank"] });
    const { unmount } = await montar();
    expect(screen.getByTestId("categoria-cartao")).toHaveStyle({ flexDirection: "row" });
    expect(screen.getByRole("button", { name: /^Categoria/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Cartão/ })).toBeTruthy();
    await unmount();
    // A despesa do veículo não tem categoria: o cartão fica sozinho.
    await montar("despesaVeiculo");
    expect(screen.queryByRole("button", { name: /^Categoria/ })).toBeNull();
    expect(screen.getByTestId("categoria-cartao")).not.toHaveStyle({ flexDirection: "row" });
  });

  it("com letra muito grande passam a coluna", async () => {
    definirConta({ contasCartoes: ["Nubank"] });
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await montar();
    expect(screen.getByTestId("categoria-cartao")).not.toHaveStyle({ flexDirection: "row" });
    expect(screen.getByRole("button", { name: /^Cartão/ })).toBeTruthy();
  });
});

describe("RegistoRapido: pré-preenchido pelo link do registo (P4g)", () => {
  it("abre com o valor e a descrição sugeridos e NADA se grava até tocar em Registar", async () => {
    const aoFechar = jest.fn();
    await render(
      <RegistoRapido
        aberta
        tipo="despesa"
        preenchimento={{ valor: 1250, descricao: "Teste" }}
        aoFechar={aoFechar}
      />,
    );
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("12,50");
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Teste");
    expect(mockEscrita.chamadas).toBe(0);
    expect(mockGravado).toEqual({});
    expect(aoFechar).not.toHaveBeenCalled();
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(Object.keys(mockGravado)).toEqual([`despesasCorrentes/${ID_FIXO}`]);
    expect(mockGravado[`despesasCorrentes/${ID_FIXO}`]).toMatchObject({
      valor: 1250,
      descricao: "Teste",
    });
  });

  it("a receita e a despesa do veículo também; o abastecimento só leva o valor", async () => {
    definirConta({ showVeiculo: true, locaisCarregamento: ["Casa"] });
    const r = await render(
      <RegistoRapido aberta tipo="receita" preenchimento={{ valor: 500 }} aoFechar={jest.fn()} />,
    );
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("5,00");
    await r.unmount();
    const v = await render(
      <RegistoRapido
        aberta
        tipo="despesaVeiculo"
        preenchimento={{ valor: 2000, descricao: "Revisão" }}
        aoFechar={jest.fn()}
      />,
    );
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Revisão");
    await v.unmount();
    await render(
      <RegistoRapido aberta tipo="carga" preenchimento={{ valor: 2000 }} aoFechar={jest.fn()} />,
    );
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("20,00");
    expect(screen.getByLabelText("kWh")).toHaveDisplayValue("");
  });

  it("abrir de novo sem sugestão recomeça vazio", async () => {
    const aoFechar = jest.fn();
    const { rerender } = await render(
      <RegistoRapido aberta tipo="despesa" preenchimento={{ valor: 1250 }} aoFechar={aoFechar} />,
    );
    await rerender(<RegistoRapido aberta={false} tipo="despesa" aoFechar={aoFechar} />);
    await terminarSaidasDeTeste();
    await rerender(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
  });
});

describe("RegistoRapido: validação (nada se grava e a folha fica aberta)", () => {
  it.each([
    ["valor vazio", "", "Café", "Valor inválido. Use por exemplo 12,50"],
    ["valor zero", "0", "Café", "Valor inválido. Use por exemplo 12,50"],
    ["descrição vazia", "250", "", "Escreva uma descrição."],
    ["descrição só com espaços", "250", "   ", "Escreva uma descrição."],
  ])("%s", async (_nome, digitos, descricao, mensagem) => {
    const { aoFechar } = await montar();
    if (descricao) await escrever("Descrição", descricao);
    await digitar(digitos);
    await registar();
    expect(await screen.findByText(mensagem)).toBeTruthy();
    expect(mockEscrita.chamadas).toBe(0);
    expect(aoFechar).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue(descricao);
  });

  it("depois de corrigir, o registo segue e a mensagem desaparece", async () => {
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await registar();
    expect(await screen.findByText("Valor inválido. Use por exemplo 12,50")).toBeTruthy();
    await digitar("250");
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Valor inválido. Use por exemplo 12,50")).toBeNull();
    expect(mockEscrita.chamadas).toBe(1);
  });

  it("mexer num campo apaga a mensagem logo, antes de voltar a registar", async () => {
    await montar();
    await digitar("250");
    await registar();
    expect(await screen.findByText("Escreva uma descrição.")).toBeTruthy();
    await escrever("Descrição", "C");
    expect(screen.queryByText("Escreva uma descrição.")).toBeNull();
  });
});

describe("RegistoRapido: gravar", () => {
  it("grava um só registo, avisa e fecha a folha", async () => {
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Despesa registada");
    expect(mockEscrita.chamadas).toBe(1);
    expect(Object.keys(mockGravado)).toEqual([`despesasCorrentes/${ID_FIXO}`]);
  });

  it("receita: grava em receitas e avisa «Receita registada»", async () => {
    const { aoFechar } = await montar("receita");
    await escrever("Descrição", "Salário");
    await digitar("100000");
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Receita registada");
    expect(Object.keys(mockGravado)).toEqual([`receitas/${ID_FIXO}`]);
  });

  it("sem sessão o toque não fica calado: avisa e não grava", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(mockEscrita.chamadas).toBe(0);
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("um segundo toque enquanto grava não cria outro registo", async () => {
    let confirmar: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (confirmar = r));
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    await registar();
    await registar();
    expect(mockEscrita.chamadas).toBe(1);
    await act(async () => confirmar());
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mockEscrita.chamadas).toBe(1);
  });

  it("erro de gravação: a folha fica aberta com os dados e diz o erro; repetir grava", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(new Error("Dados inválidos: não foi possível guardar."));
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    expect(await screen.findByText("Dados inválidos: não foi possível guardar.")).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Café");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("2,50");
    // Corrigido o motivo, o mesmo formulário volta a poder gravar.
    mockEscrita.resposta = () => Promise.resolve();
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
  });

  it("recusa do servidor: mostra o aviso geral, não o texto técnico do Firebase", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(
        Object.assign(new Error("PERMISSION_DENIED: técnico"), { code: "PERMISSION_DENIED" }),
      );
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    expect(await screen.findByText("Não foi possível guardar. Tente de novo.")).toBeTruthy();
    expect(screen.queryByText(/técnico/)).toBeNull();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("falha passageira: o pacote ficou na caixa; diz isso e não deixa repetir", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(Object.assign(new Error("indisponível"), { code: "unavailable" }));
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    expect(await screen.findByText(MSG_PENDENTE)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registar" })).toBeNull();
    expect(mockEscrita.chamadas).toBe(1);
    await fireEvent.press(screen.getByText("Concluir"));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});

describe("RegistoRapido: vibração (P10)", () => {
  const preencher = async () => {
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
  };
  beforeEach(() => jest.mocked(Haptics.notificationAsync).mockClear());

  it("pedido: vibra sucesso uma vez", async () => {
    const { aoFechar } = await montar();
    await preencher();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
  });

  it("guardado no telemóvel: vibra sucesso uma vez", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(Object.assign(new Error("indisponível"), { code: "unavailable" }));
    await montar();
    await preencher();
    expect(await screen.findByText(MSG_PENDENTE)).toBeTruthy();
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  });

  it("inválido: não vibra", async () => {
    await montar();
    await digitar("0");
    await registar();
    expect(await screen.findByText("Valor inválido. Use por exemplo 12,50")).toBeTruthy();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it("recusado pelo servidor: não vibra sucesso", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" }));
    await montar();
    await preencher();
    expect(await screen.findByText("Não foi possível guardar. Tente de novo.")).toBeTruthy();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });
});

describe("RegistoRapido: sem rede", () => {
  // O limite de espera é de verdade (2 s): com relógio falso o toque do RNTL não termina.
  const ATE = { timeout: 4000 };

  beforeEach(() => {
    // Sem rede o banco deixa a promessa pendente para sempre.
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
  });

  it("passado o limite não fica presa: mostra que ficou guardado no telemóvel, uma só vez", async () => {
    const { aoFechar } = await montar();
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    // Dentro do limite ainda está a gravar.
    expect(screen.queryByText(MSG_PENDENTE)).toBeNull();
    expect(await screen.findByText(MSG_PENDENTE, {}, ATE)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registar" })).toBeNull();
    expect(mockEscrita.chamadas).toBe(1);
    expect(aoFechar).not.toHaveBeenCalled();
    // Já não há nada a fazer senão concluir; o registo segue da caixa de saída.
    await fireEvent.press(screen.getByText("Concluir"));
    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(mostrarToast).not.toHaveBeenCalledWith("Despesa registada");
  }, 10000);

  it("se a folha fechou antes do limite, o aviso vai para o toast e não mexe na folha", async () => {
    const aoFechar = jest.fn();
    const { rerender } = await render(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    await rerender(<RegistoRapido aberta={false} tipo="despesa" aoFechar={aoFechar} />);
    await terminarSaidasDeTeste();
    await rerender(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_PENDENTE), ATE);
    // A folha nova não herda o estado da anterior.
    expect(screen.queryByText(MSG_PENDENTE)).toBeNull();
    expect(aoFechar).not.toHaveBeenCalled();
  }, 10000);
});

describe("RegistoRapido: paridade com a web (mesmos casos, mesmo pacote)", () => {
  async function preencher(c: CasoRegisto) {
    definirConta({
      categoriasDespesa: c.categorias,
      fontesReceita: c.fontes,
      contasCartoes: c.contas,
    });
    useDespesasStore.setState({ itens: (c.existentes ?? []) as unknown as DespesaCorrente[] });
    await montar(c.tipo);
    await escrever("Descrição", c.descricao);
    await digitar(c.digitos);
    // Marcar Reembolso limpa o cartão: vem antes de o escolher.
    if (c.reembolso) await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    if (c.data === "hoje") await fireEvent.press(screen.getByText("Hoje"));
    else if (c.data === "ontem") await fireEvent.press(screen.getByText("Ontem"));
    else {
      await fireEvent.press(screen.getByText("Escolher data"));
      await fireEvent.press(
        screen.getByRole("button", { name: `${Number(c.data.slice(8, 10))} de julho de 2026` }),
      );
    }
    if (c.etiqueta) await escolher(c.tipo === "receita" ? /^Fonte/ : /^Categoria/, c.etiqueta);
    if (c.reembolsoDe !== undefined) await escolherOrigem(c.reembolsoDe, c.existentes);
    if (c.conta) await escolher(/^Cartão/, c.conta);
    await registar();
  }

  it.each(CASOS_REGISTO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await preencher(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeTruthy();
      expect(mockGravado).toEqual({});
      return;
    }
    await waitFor(() => expect(Object.keys(mockGravado).length).toBeGreaterThan(0));
    expect(Object.keys(mockGravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(mockGravado)).toBe(canonico(c.esperado.pacote));
  });
});

// ---- Edição (P4b) ----

const despesaGuardada: DespesaCorrente = {
  id: ID_EDITADO,
  descricao: "Café",
  valor: 1250,
  data: "2026-07-10",
  categoria: "Alimentação",
};

function guardar(tipo: "despesa" | "receita", registo: object, existentes: object[] = []) {
  const outras = existentes as unknown as DespesaCorrente[];
  if (tipo === "receita") {
    useReceitasStore.setState({ itens: [{ id: ID_EDITADO, ...registo } as unknown as Receita] });
    useDespesasStore.setState({ itens: outras });
  } else {
    useDespesasStore.setState({
      itens: [{ id: ID_EDITADO, ...registo } as unknown as DespesaCorrente, ...outras],
    });
  }
}

async function montarEdicao(tipo: TipoRegisto = "despesa") {
  const aoFechar = jest.fn();
  const ecra = await render(
    <RegistoRapido aberta tipo={tipo} editandoId={ID_EDITADO} aoFechar={aoFechar} />,
  );
  return { aoFechar, ...ecra };
}

const guardarAlteracoes = () =>
  fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
// Sem mudanças o «Guardar alterações» fica desativado: os testes de gravar mudam a descrição.
const mudarDescricao = () =>
  fireEvent.changeText(screen.getByLabelText("Descrição"), "Café da manhã");

describe("RegistoRapido: editar", () => {
  it("arranca com o que está guardado, com o título e o botão da edição", async () => {
    useDespesasStore.setState({ itens: [{ ...despesaGuardada, contaCartao: "Nubank" }] });
    definirConta({ contasCartoes: ["Nubank", "Carteira"] });
    await montarEdicao();
    expect(screen.getByText("Editar lançamento")).toBeTruthy();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Café");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("12,50");
    expect(screen.getByText("10/07/2026")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Categoria, Alimentação" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cartão, Nubank · conta" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registar" })).toBeNull();
    // Um só primário, como no registo novo.
    expect(screen.getAllByRole("button", { name: "Guardar alterações" })).toHaveLength(1);
  });

  it("receita: o seletor é de Fonte e traz a fonte guardada", async () => {
    guardar("receita", { descricao: "Salário", valor: 250000, data: "2026-07-01", fonte: "TVDE" });
    await montarEdicao("receita");
    expect(screen.getByRole("button", { name: "Fonte, TVDE" })).toBeTruthy();
  });

  it("sem mexer, Guardar alterações fica desativado e não grava", async () => {
    guardar("despesa", despesaGuardada);
    await montarEdicao();
    const botao = screen.getByRole("button", { name: "Guardar alterações" });
    expect(botao.props.accessibilityState.disabled).toBe(true);
    await guardarAlteracoes();
    expect(mockEscrita.chamadas).toBe(0);
    // Mudar e voltar ao que estava também não conta como mudança.
    await mudarDescricao();
    await fireEvent.changeText(screen.getByLabelText("Descrição"), despesaGuardada.descricao);
    expect(botao.props.accessibilityState.disabled).toBe(true);
  });

  it("com uma mudança grava no mesmo caminho, fecha e avisa", async () => {
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await mudarDescricao();
    await guardarAlteracoes();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Alterações guardadas");
    expect(mockEscrita.chamadas).toBe(1);
    const { id, ...resto } = despesaGuardada;
    expect(canonico(mockGravado)).toBe(
      canonico({ [`despesasCorrentes/${id}`]: { ...resto, descricao: "Café da manhã" } }),
    );
  });

  it("o registo apagado entretanto não é criado de novo: avisa e nada se grava", async () => {
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await act(async () => useDespesasStore.setState({ itens: [] }));
    await mudarDescricao();
    await guardarAlteracoes();
    expect(await screen.findByText(MSG_JA_NAO_EXISTE)).toBeTruthy();
    expect(mockEscrita.chamadas).toBe(0);
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("os campos que o formulário não mostra vêm do registo de agora, não do de quando abriu", async () => {
    guardar("despesa", despesaGuardada);
    await montarEdicao();
    await act(async () =>
      useDespesasStore.setState({ itens: [{ ...despesaGuardada, nota: "Posta noutro aparelho" }] }),
    );
    await mudarDescricao();
    await guardarAlteracoes();
    await waitFor(() => expect(mockEscrita.chamadas).toBe(1));
    expect(mockGravado[`despesasCorrentes/${ID_EDITADO}`]).toMatchObject({
      nota: "Posta noutro aparelho",
    });
  });

  it("pagamento de fatura ou de parcela não se grava mesmo que a folha abra", async () => {
    // A linha da lista não chega aqui com um pagamento de parcela (abre «Cartão deste
    // pagamento»); se a folha abrisse mesmo assim, o formulário recusava com a sua frase.
    for (const [origem, frase] of [
      ["fat", /Cartões/],
      ["parc", /só deixa mudar o cartão/],
    ] as const) {
      guardar("despesa", { ...despesaGuardada, origem });
      const { unmount } = await montarEdicao();
      await mudarDescricao();
      await guardarAlteracoes();
      expect(await screen.findByText(frase)).toBeTruthy();
      expect(mockEscrita.chamadas).toBe(0);
      await unmount();
    }
  });

  it("recusa do servidor: a folha fica aberta com os dados e diz o erro", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" }));
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await escrever("Descrição", "Café com leite");
    await guardarAlteracoes();
    expect(await screen.findByText("Não foi possível guardar. Tente de novo.")).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Café com leite");
  });

  it("sem rede: guarda no telemóvel e a edição segue da caixa de saída", async () => {
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await escrever("Descrição", "Café com leite");
    await guardarAlteracoes();
    expect(await screen.findByText(MSG_PENDENTE, {}, { timeout: 4000 })).toBeTruthy();
    expect(mockEscrita.chamadas).toBe(1);
    expect(mockGravado[`despesasCorrentes/${ID_EDITADO}`]).toMatchObject({
      descricao: "Café com leite",
    });
    await fireEvent.press(screen.getByText("Concluir"));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  }, 10000);

  it("o título não salta quando as props mudam durante a saída da folha", async () => {
    guardar("receita", { descricao: "Salário", valor: 250000, data: "2026-07-01", fonte: "TVDE" });
    const aoFechar = jest.fn();
    const { rerender } = await render(
      <RegistoRapido aberta tipo="receita" editandoId={ID_EDITADO} aoFechar={aoFechar} />,
    );
    expect(screen.getByText("Editar lançamento")).toBeTruthy();
    await rerender(<RegistoRapido aberta tipo="despesa" editandoId={null} aoFechar={aoFechar} />);
    expect(screen.getByText("Editar lançamento")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fonte, TVDE" })).toBeTruthy();
  });
});

describe("RegistoRapido: paridade da edição com a web (mesmos casos, mesmo pacote)", () => {
  async function editar(c: CasoEdicao) {
    definirConta({
      categoriasDespesa: c.categorias,
      fontesReceita: c.fontes,
      contasCartoes: c.contas,
    });
    guardar(c.tipo, c.antes, c.existentes);
    await montarEdicao(c.tipo);
    if (c.muda.descricao !== undefined) await escrever("Descrição", c.muda.descricao);
    if (c.muda.digitos !== undefined) {
      // Esvaziar o campo de uma vez e escrever os dígitos novos.
      await fireEvent.changeText(screen.getByLabelText("Quanto?"), "");
      await digitar(c.muda.digitos);
    }
    // Marcar Reembolso limpa o cartão: vem antes de o escolher.
    if (c.muda.reembolso !== undefined) {
      await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    }
    if (c.muda.data !== undefined) {
      if (c.muda.data === "hoje") await fireEvent.press(screen.getByText("Hoje"));
      else if (c.muda.data === "ontem") await fireEvent.press(screen.getByText("Ontem"));
      else {
        // Sem atalho escolhido o botão mostra a data, não «Escolher data».
        await fireEvent.press(screen.getByText(/Escolher data|^\d\d\/\d\d\/\d{4}$/));
        await fireEvent.press(
          screen.getByRole("button", {
            name: `${Number(c.muda.data.slice(8, 10))} de julho de 2026`,
          }),
        );
      }
    }
    if (c.muda.etiqueta) {
      await escolher(c.tipo === "receita" ? /^Fonte/ : /^Categoria/, c.muda.etiqueta);
    }
    if (c.muda.reembolsoDe !== undefined) await escolherOrigem(c.muda.reembolsoDe, c.existentes);
    if (c.muda.conta) await escolher(/^Cartão/, c.muda.conta);
    await guardarAlteracoes();
  }

  it.each(CASOS_EDICAO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await editar(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeTruthy();
      expect(mockGravado).toEqual({});
      return;
    }
    await waitFor(() => expect(Object.keys(mockGravado).length).toBeGreaterThan(0));
    expect(Object.keys(mockGravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(mockGravado)).toBe(canonico(c.esperado.pacote));
  });
});

describe("RegistoRapido: seta de voltar e descartar", () => {
  it("sem aoVoltar (edição, link, pedido de um ecrã) não há seta", async () => {
    await montar("despesa");
    expect(screen.queryByLabelText("Voltar ao menu")).toBeNull();
  });

  it("com aoVoltar e nada mexido, volta logo; com alterações pergunta antes", async () => {
    const aoVoltar = jest.fn();
    const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await render(<RegistoRapido aberta tipo="despesa" aoFechar={() => {}} aoVoltar={aoVoltar} />);
    await fireEvent.press(screen.getByLabelText("Voltar ao menu"));
    expect(aoVoltar).toHaveBeenCalledTimes(1);
    expect(alerta).not.toHaveBeenCalled();
    await escrever("Descrição", "Café");
    await fireEvent.press(screen.getByLabelText("Voltar ao menu"));
    expect(aoVoltar).toHaveBeenCalledTimes(1);
    expect(alerta).toHaveBeenCalledWith("Descartar alterações?", undefined, expect.any(Array));
    const botoes = alerta.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    botoes.find((b) => b.text === "Descartar")?.onPress?.();
    expect(aoVoltar).toHaveBeenCalledTimes(2);
  });

  it("a seta some enquanto grava: já não há nada a descartar", async () => {
    mockEscrita.resposta = () => new Promise<void>(() => {});
    await render(<RegistoRapido aberta tipo="despesa" aoFechar={() => {}} aoVoltar={() => {}} />);
    await escrever("Descrição", "Café");
    await digitar("250");
    expect(screen.getByLabelText("Voltar ao menu")).toBeTruthy();
    await registar();
    expect(screen.queryByLabelText("Voltar ao menu")).toBeNull();
  });

  it("a seta não existe no ecrã «Guardado no telemóvel»", async () => {
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    await render(<RegistoRapido aberta tipo="despesa" aoFechar={() => {}} aoVoltar={() => {}} />);
    await escrever("Descrição", "Café");
    await digitar("250");
    await registar();
    expect(await screen.findByText(MSG_PENDENTE, {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByLabelText("Voltar ao menu")).toBeNull();
  }, 10000);

  it("a edição nunca mostra a seta, mesmo que o pai dê aoVoltar", async () => {
    useDespesasStore.setState({ itens: [despesaGuardada] });
    await render(
      <RegistoRapido
        aberta
        tipo="despesa"
        editandoId={despesaGuardada.id}
        aoFechar={() => {}}
        aoVoltar={() => {}}
      />,
    );
    expect(screen.queryByLabelText("Voltar ao menu")).toBeNull();
  });
});

describe("RegistoRapido: trocar o lado", () => {
  async function trocar(c: CasoTroca) {
    definirConta({
      categoriasDespesa: c.categorias,
      fontesReceita: c.fontes,
      contasCartoes: c.contas,
    });
    guardar(c.tipo, c.antes, c.existentes);
    await montarEdicao(c.tipo);
    await fireEvent.press(screen.getByLabelText(c.tipo === "despesa" ? "Receita" : "Despesa"));
    if (c.muda.reembolso) await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    if (c.muda.etiqueta) {
      await escolher(c.tipo === "despesa" ? /^Fonte/ : /^Categoria/, c.muda.etiqueta);
    }
    if (c.muda.reembolsoDe !== undefined) await escolherOrigem(c.muda.reembolsoDe, c.existentes);
    if (c.muda.conta) await escolher(/^Cartão/, c.muda.conta);
    await guardarAlteracoes();
  }

  it.each(CASOS_TROCA.map((c) => [c.nome, c] as const))("paridade: %s", async (_nome, c) => {
    await trocar(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeTruthy();
      expect(mockGravado).toEqual({});
      return;
    }
    await waitFor(() => expect(Object.keys(mockGravado).length).toBeGreaterThan(0));
    // Um só pacote: todos os caminhos chegam numa gravação só.
    expect(mockEscrita.chamadas).toBe(1);
    expect(canonico(mockGravado)).toBe(canonico(c.esperado.pacote));
  });

  it("trocar o lado não se grava sem a escolha: o seletor muda de Categoria para Fonte e a etiqueta esvazia", async () => {
    guardar("despesa", despesaGuardada);
    await montarEdicao();
    expect(screen.getByRole("button", { name: "Categoria, Alimentação" })).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Receita"));
    expect(screen.getByRole("button", { name: "Fonte, Escolher" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reembolso" })).toBeNull();
    // Voltar ao lado de origem não deixa um «lado trocado» a pedir pacote de troca.
    await fireEvent.press(screen.getByLabelText("Despesa"));
    expect(screen.getByRole("button", { name: "Reembolso" })).toBeTruthy();
  });

  it("só se troca na edição: um registo novo não tem o seletor de lado", async () => {
    await montar("despesa");
    expect(screen.queryByLabelText("Receita ou despesa")).toBeNull();
  });

  it("recusa do servidor: a folha fica aberta e diz o erro; nada na caixa", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" }));
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await fireEvent.press(screen.getByLabelText("Receita"));
    await escolher(/^Fonte/, "Salário");
    await guardarAlteracoes();
    expect(await screen.findByText("Não foi possível guardar. Tente de novo.")).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("toast: «Virou receita» e «Virou despesa»", async () => {
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await fireEvent.press(screen.getByLabelText("Receita"));
    await escolher(/^Fonte/, "Salário");
    await guardarAlteracoes();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Virou receita");
  });
});

describe("RegistoRapido: reembolso", () => {
  it("a despesa de origem só aparece com Reembolso marcado", async () => {
    await montar("despesa");
    // A despesa normal é um gasto: o reembolso só entra por uma ação extra.
    expect(screen.queryByRole("button", { name: "Reembolso", selected: true })).toBeNull();
    expect(screen.getByText("Nova despesa")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Despesa de origem/ })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    expect(screen.getByRole("button", { name: /^Despesa de origem/ })).toBeTruthy();
  });

  it("marcar Reembolso limpa o cartão e a lista de origem só traz despesas dos 30 dias anteriores", async () => {
    definirConta({ contasCartoes: ["Nubank"] });
    useDespesasStore.setState({
      itens: [
        { id: "A", descricao: "Jantar", valor: 8000, data: "2026-07-10", categoria: "Outros" },
        { id: "B", descricao: "Antigo", valor: 8000, data: "2026-05-01", categoria: "Outros" },
        {
          id: "C",
          descricao: "Estorno",
          valor: -500,
          data: "2026-07-11",
          categoria: "Outros",
          origem: "reemb",
        },
      ],
    });
    await montar("despesa");
    await escolher(/^Cartão/, "Nubank");
    expect(screen.getByRole("button", { name: "Cartão, Nubank · conta" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    expect(screen.getByRole("button", { name: "Cartão, Escolher" })).toBeTruthy();
    // O cartão fica vazio sem legenda a explicar (cortada a 28/11/2026).
    expect(screen.queryByText("Um reembolso não usa cartão.")).toBeNull();
    // Parcelar fica no mesmo sítio, esbatido: um reembolso não se parcela.
    expect(screen.getByRole("button", { name: "Parcelar" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: /^Despesa de origem/ }));
    expect(screen.getByRole("button", { name: /Jantar/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Antigo/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Estorno/ })).toBeNull();
  });

  it("reembolso só por ação extra: o título muda e tocar de novo em Reembolso volta ao gasto", async () => {
    await montar("despesa");
    await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    expect(screen.getByText("Novo reembolso")).toBeTruthy();
    expect(screen.queryByText("Um reembolso não usa cartão.")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Reembolso", selected: true }));
    expect(screen.getByText("Nova despesa")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Despesa de origem/ })).toBeNull();
  });

  it("editar um reembolso abre já em modo reembolso, com o modo à vista visível para desfazer", async () => {
    useDespesasStore.setState({
      itens: [{ ...despesaGuardada, valor: -7500, origem: "reemb" }],
    });
    await montarEdicao();
    expect(screen.getByText("Editar reembolso")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reembolso", selected: true })).toBeTruthy();
  });

  it("editar um reembolso mostra o valor positivo e a despesa de origem", async () => {
    useDespesasStore.setState({
      itens: [
        { id: "A", descricao: "Jantar", valor: 8000, data: "2026-07-10", categoria: "Alimentação" },
        { ...despesaGuardada, valor: -7500, origem: "reemb", reembolsoDeId: "A" },
      ],
    });
    await montarEdicao();
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("75,00");
    expect(
      screen.getByRole("button", { name: /^Despesa de origem \(opcional\), Jantar/ }),
    ).toBeTruthy();
  });

  describe("pelas Receitas", () => {
    beforeEach(() => {
      definirConta({ contasCartoes: ["Nubank"] });
      useDespesasStore.setState({
        itens: [
          { id: "A", descricao: "Jantar", valor: 8000, data: "2026-07-10", categoria: "Outros" },
        ],
      });
    });

    it("ligar Reembolso numa receita nova: título, categorias de despesa e despesa de origem", async () => {
      await montar("receita");
      expect(screen.getByText("Nova receita")).toBeTruthy();
      expect(screen.getByRole("button", { name: /^Fonte/ })).toBeTruthy();
      // Sem Parcelar do lado da receita.
      expect(screen.queryByRole("button", { name: "Parcelar" })).toBeNull();
      await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
      expect(screen.getByText("Novo reembolso")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Categoria, Escolher" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: /^Fonte/ })).toBeNull();
      expect(screen.getByRole("button", { name: /^Despesa de origem/ })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Parcelar" })).toBeNull();
    });

    it("regista o reembolso de sempre: despesa negativa com a origem, nada em receitas", async () => {
      const { aoFechar } = await montar("receita");
      await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
      await escrever("Descrição", "Parte do jantar");
      await digitar("3000");
      await escolher(/^Categoria/, CONFIG_PADRAO.categoriasDespesa[0]);
      await escolher(/^Cartão/, "Nubank");
      await escolherOrigem("A", [{ id: "A", descricao: "Jantar" }]);
      await registar();
      await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
      expect(Object.keys(mockGravado)).toEqual([`despesasCorrentes/${ID_FIXO}`]);
      expect(mockGravado[`despesasCorrentes/${ID_FIXO}`]).toMatchObject({
        valor: -3000,
        origem: "reemb",
        reembolsoDeId: "A",
      });
    });

    it("desligar volta a Nova receita, com a etiqueta vazia, e regista em receitas", async () => {
      const { aoFechar } = await montar("receita");
      await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
      await escolher(/^Categoria/, CONFIG_PADRAO.categoriasDespesa[0]);
      await escolher(/^Cartão/, "Nubank");
      await fireEvent.press(screen.getByRole("button", { name: "Reembolso", selected: true }));
      expect(screen.getByText("Nova receita")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Fonte, Escolher" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Cartão, Escolher" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: /^Despesa de origem/ })).toBeNull();
      await escrever("Descrição", "Salário");
      await digitar("100000");
      await escolher(/^Fonte/, CONFIG_PADRAO.fontesReceita[0]);
      await escolher(/^Cartão/, "Nubank");
      await registar();
      await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
      expect(Object.keys(mockGravado)).toEqual([`receitas/${ID_FIXO}`]);
    });

    it("na edição de uma receita a pílula não aparece", async () => {
      guardar("receita", {
        descricao: "Salário",
        valor: 250000,
        data: "2026-07-01",
        fonte: "TVDE",
      });
      await render(
        <RegistoRapido aberta tipo="receita" editandoId={ID_EDITADO} aoFechar={jest.fn()} />,
      );
      expect(screen.getByText("Editar lançamento")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Reembolso" })).toBeNull();
    });
  });

  it("na edição, o próprio registo não é candidato a reembolsar-se a si mesmo", async () => {
    useDespesasStore.setState({ itens: [despesaGuardada] });
    await montarEdicao();
    await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    await fireEvent.press(screen.getByRole("button", { name: /^Despesa de origem/ }));
    expect(screen.getByText("Nenhuma despesa nos últimos 30 dias para associar.")).toBeTruthy();
  });
});

// ---- Compra parcelada (P4e) ----

/** Faz na folha o que a pessoa faz: o formulário, depois «Parcelada» e o bloco das prestações. */
async function parcelar(c: CasoParcelada) {
  definirConta({
    categoriasDespesa: c.categorias,
    contasCartoes: c.contas,
    tipoCartao: c.tipoCartao,
    intermediadoresParcelamento: c.intermediadores,
  });
  const ecra = await montar("despesa");
  if (c.descricao) await escrever("Descrição", c.descricao);
  if (c.data === "hoje") await fireEvent.press(screen.getByText("Hoje"));
  else {
    const { meses, rotuloDia } = caminhoNoCalendario(c.data);
    await fireEvent.press(screen.getByText("Escolher data"));
    for (let i = 0; i < meses; i++) {
      await fireEvent.press(screen.getByRole("button", { name: "Próximo mês" }));
    }
    await fireEvent.press(screen.getByRole("button", { name: rotuloDia }));
  }
  if (c.etiqueta) await escolher(/^Categoria/, c.etiqueta);
  if (c.conta) await escolher(/^Cartão/, c.conta);

  await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
  if (c.modo === "parcela")
    await fireEvent.press(screen.getByRole("radio", { name: "Valor da parcela" }));
  const campo = campoDoValor(c.modo === "parcela" ? "Valor da parcela" : "Valor total");
  for (const d of c.digitos) {
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
  if ([3, 6, 9, 12].includes(c.numParcelas)) {
    await fireEvent.press(screen.getByLabelText(`${c.numParcelas}x`));
  } else {
    await escolher(/^Outro número de parcelas/, `${c.numParcelas}x`);
  }
  if (c.debitoDireto !== undefined) {
    await fireEvent.press(screen.getByLabelText(c.debitoDireto ? "Sim" : "Não"));
  }
  if (c.intermediador) await escolher(/^Intermediador/, c.intermediador);
  await registar();
  return ecra;
}

describe("RegistoRapido: compra parcelada, paridade com a web (mesmos casos, mesmo pacote)", () => {
  // Os casos `soWeb` testam o campo do dia, que a nativa não tem.
  const casos = CASOS_PARCELADA.filter((c) => c.soWeb === undefined);
  it.each(casos.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await parcelar(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeTruthy();
      expect(mockGravado).toEqual({});
      return;
    }
    await waitFor(() => expect(Object.keys(mockGravado).length).toBeGreaterThan(0));
    expect(Object.keys(mockGravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(mockGravado)).toBe(canonico(c.esperado.pacote));
    // UMA gravação, num só valor: a parcela inteira.
    expect(mockEscrita.chamadas).toBe(1);
  });
});

describe("RegistoRapido: compra parcelada", () => {
  it("só se oferece numa despesa nova, e esbatido no reembolso", async () => {
    const { unmount } = await montar("despesa");
    expect(screen.getByRole("button", { name: "Parcelar" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Reembolso" }));
    // Um reembolso não se parcela: a pílula fica no sítio, esbatida.
    expect(screen.getByRole("button", { name: "Parcelar" })).toBeDisabled();
    await unmount();
    await montar("receita");
    expect(screen.queryByRole("button", { name: "Parcelar" })).toBeNull();
  });

  it("não se oferece ao editar", async () => {
    useDespesasStore.setState({ itens: [despesaGuardada] });
    await montarEdicao();
    expect(screen.queryByRole("button", { name: "Parcelar" })).toBeNull();
  });

  it("marcar Parcelada pede o total, mostra as prestações e mantém um só botão primário", async () => {
    await montar("despesa");
    expect(screen.queryByLabelText("Valor total")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    expect(campoDoValor("Valor total")).toBeTruthy();
    expect(screen.queryByLabelText("Quanto?")).toBeNull();
    expect(screen.getByText("Data 1º pagamento")).toBeTruthy();
    expect(screen.getByLabelText("Nº de parcelas")).toBeTruthy();
    // Sem campo do dia: é o da data do 1.º pagamento.
    expect(screen.queryByLabelText("Dia do vencimento (opcional)")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Registar" })).toHaveLength(1);
    await fireEvent.press(screen.getByRole("radio", { name: "Valor da parcela" }));
    expect(campoDoValor("Valor da parcela")).toBeTruthy();
  });

  it("parcelar deixa o reembolso esbatido (no mesmo sítio) e tocar de novo em Parcelar volta ao gasto à vista", async () => {
    await montar("despesa");
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    expect(screen.getByRole("button", { name: "Reembolso" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar", selected: true }));
    expect(screen.queryByLabelText("Valor total")).toBeNull();
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reembolso" })).toBeTruthy();
  });

  it("à vista por omissão: as prestações só aparecem depois de tocar em Parcelar", async () => {
    await montar("despesa");
    expect(screen.queryByLabelText("Nº de parcelas")).toBeNull();
    expect(screen.queryByRole("button", { name: "Parcelar", selected: true })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    expect(screen.getByLabelText("Nº de parcelas")).toBeTruthy();
  });

  it("um só número manda: o atalho aceso esvazia o seletor, e o seletor apaga o atalho", async () => {
    await montar("despesa");
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    expect(screen.getByLabelText("3x").props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole("button", { name: "Outro número de parcelas, Escolher" })).toBeTruthy();
    await escolher(/^Outro número de parcelas/, "10x");
    expect(screen.getByLabelText("3x").props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByRole("button", { name: "Outro número de parcelas, 10x" })).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("6x"));
    expect(screen.getByRole("button", { name: "Outro número de parcelas, Escolher" })).toBeTruthy();
  });

  it("o seletor só oferece números que os atalhos não cobrem, de 2 a 36", async () => {
    await montar("despesa");
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    await fireEvent.press(screen.getByRole("button", { name: /^Outro número de parcelas/ }));
    expect(screen.getByRole("button", { name: "2x" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "36x" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "3x" })).toBeNull();
    expect(screen.queryByRole("button", { name: "12x" })).toBeNull();
    expect(screen.queryByRole("button", { name: "37x" })).toBeNull();
  });

  it("o débito direto segue o cartão até a pessoa escolher", async () => {
    definirConta({
      contasCartoes: ["Nubank", "Carteira"],
      tipoCartao: { Nubank: "credit", Carteira: "debit" },
    });
    await montar("despesa");
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    const sim = () => screen.getByLabelText("Sim").props.accessibilityState.checked;
    expect(sim()).toBe(false);
    await escolher(/^Cartão/, "Nubank");
    expect(sim()).toBe(true);
    await fireEvent.press(screen.getByLabelText("Não"));
    await escolher(/^Cartão/, "Carteira");
    await escolher(/^Cartão/, "Nubank");
    expect(sim()).toBe(false);
  });

  it("registar grava a parcela, avisa e fecha a folha; abrir de novo recomeça À vista", async () => {
    const aoFechar = jest.fn();
    const { rerender } = await render(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    await escrever("Descrição", "Telemóvel");
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    for (const d of "60000") {
      const campo = campoDoValor("Valor total");
      await fireEvent.changeText(campo, `${campo.props.value}${d}`);
    }
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Parcela criada em 3x");
    expect(Object.keys(mockGravado)).toEqual([`parcelas/${ID_FIXO}`]);
    await rerender(<RegistoRapido aberta={false} tipo="despesa" aoFechar={aoFechar} />);
    await terminarSaidasDeTeste();
    await rerender(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    expect(screen.queryByLabelText("Valor total")).toBeNull();
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
  });

  it("um segundo toque enquanto grava não cria outra parcela", async () => {
    mockEscrita.resposta = () => new Promise((resolve) => setTimeout(resolve, 300));
    await montar("despesa");
    await escrever("Descrição", "Telemóvel");
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    const campo = campoDoValor("Valor total");
    await fireEvent.changeText(campo, "1");
    await registar();
    await registar();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Parcela criada em 3x"));
    expect(mockEscrita.chamadas).toBe(1);
  });

  it("sem rede: passado o limite fica guardado no telemóvel, com uma só gravação", async () => {
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    const { aoFechar } = await montar("despesa");
    await escrever("Descrição", "Telemóvel");
    await fireEvent.press(screen.getByRole("button", { name: "Parcelar" }));
    await fireEvent.changeText(campoDoValor("Valor total"), "1");
    await registar();
    expect(await screen.findByText(MSG_PENDENTE, {}, { timeout: 4000 })).toBeTruthy();
    expect(mockEscrita.chamadas).toBe(1);
    await fireEvent.press(screen.getByText("Concluir"));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  }, 10000);
});

// ---- Veículo (P4f) ----

/** Escreve num campo de dinheiro, um dígito de cada vez (o teclado do telemóvel). */
async function digitarEm(rotulo: string, digitos: string) {
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

function contaDoVeiculo(parcial: Partial<typeof CONFIG_PADRAO> = {}) {
  definirConta({
    showVeiculo: true,
    tipoVeiculo: "eletrico",
    locaisCarregamento: ["Casa", "Ionity"],
    ...parcial,
  });
}

/** Faz na folha o que a pessoa faz, pela ordem em que o formulário o pede. */
async function registarVeiculo(c: CasoVeiculo) {
  definirConta({
    showVeiculo: true,
    tipoVeiculo: c.tipoVeiculo,
    locaisCarregamento: c.locais,
    contasCartoes: c.contas,
    categoriasDespesa: c.categorias,
  });
  useVeiculoStore.setState({
    dados: { ...VEICULO_VAZIO, cargas: (c.cargasExistentes ?? []) as unknown as Abastecimento[] },
  });
  const ecra = await montar(c.tipo);
  if (c.tipo === "carga") {
    if (c.local) await escolher(/^Local/, c.local);
    if (c.dimensao === "combustao") await fireEvent.press(screen.getByLabelText("Combustível"));
    const eletrico = c.tipoVeiculo === "eletrico" || (c.tipoVeiculo === "hibrido" && !c.dimensao);
    if (c.modo === "unidade") {
      await fireEvent.press(screen.getByLabelText(eletrico ? "€/kWh" : "€/litro"));
    }
    await digitarEm(
      c.modo === "unidade" ? `Preço por ${eletrico ? "kWh" : "litro"} (€)` : "Quanto?",
      c.digitos,
    );
    if (c.frota) await fireEvent.press(screen.getByRole("switch", { name: "Recarga da frota" }));
    if (c.quantidade) await escrever(eletrico ? "kWh" : "Litros", c.quantidade);
  } else {
    await fireEvent.press(screen.getByLabelText("Despesa"));
    await digitarEm("Quanto?", c.digitos);
    if (c.descricao) await escrever("Descrição", c.descricao);
  }
  if (c.data === "hoje") await fireEvent.press(screen.getByText("Hoje"));
  else if (c.data === "ontem") await fireEvent.press(screen.getByText("Ontem"));
  else {
    const { meses, rotuloDia } = caminhoNoCalendario(c.data);
    await fireEvent.press(screen.getByText("Escolher data"));
    for (let i = 0; i < meses; i++) {
      await fireEvent.press(screen.getByRole("button", { name: "Próximo mês" }));
    }
    await fireEvent.press(screen.getByRole("button", { name: rotuloDia }));
  }
  if (c.conta) await escolher(/^Cartão/, c.conta);
  await registar();
  return ecra;
}

describe("RegistoRapido: veículo, paridade com a web (mesmos casos, mesmo pacote)", () => {
  it.each(CASOS_VEICULO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await registarVeiculo(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeTruthy();
      expect(mockGravado).toEqual({});
      return;
    }
    await waitFor(() => expect(Object.keys(mockGravado).length).toBeGreaterThan(0));
    expect(Object.keys(mockGravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(mockGravado)).toBe(canonico(c.esperado.pacote));
    // UMA gravação, num só valor: nada a meio e nenhum lançamento financeiro ao lado.
    expect(mockEscrita.chamadas).toBe(1);
  });
});

describe("RegistoRapido: veículo", () => {
  it("abre como «Veículo», com o abastecimento por omissão e um só botão primário", async () => {
    contaDoVeiculo();
    await montar("carga");
    expect(screen.getByText("Veículo")).toBeTruthy();
    expect(screen.getByLabelText("Carga Elétrica")).toBeTruthy();
    expect(screen.getByLabelText("Despesa")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Local, Escolher" })).toBeTruthy();
    expect(screen.getByLabelText("kWh")).toBeTruthy();
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Categoria/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reembolso" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Parcelar" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Registar" })).toHaveLength(1);
  });

  it("só o veículo 100% elétrico diz «Carga Elétrica»; só o híbrido pergunta a dimensão", async () => {
    contaDoVeiculo({ tipoVeiculo: "combustao" });
    const { unmount } = await montar("carga");
    expect(screen.getByLabelText("Abastecimento")).toBeTruthy();
    expect(screen.getByLabelText("Litros")).toBeTruthy();
    expect(screen.queryByLabelText("Combustível")).toBeNull();
    await unmount();
    contaDoVeiculo({ tipoVeiculo: "hibrido" });
    await montar("carga");
    expect(screen.getByLabelText("Abastecimento")).toBeTruthy();
    expect(screen.getByLabelText("Elétrico")).toBeTruthy();
    expect(screen.getByLabelText("Combustível")).toBeTruthy();
    expect(screen.getByLabelText("kWh")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Combustível"));
    expect(screen.getByLabelText("Litros")).toBeTruthy();
    expect(screen.queryByLabelText("kWh")).toBeNull();
  });

  it("o modo €/kWh troca o rótulo do valor e guarda o preço à parte do custo", async () => {
    contaDoVeiculo();
    await montar("carga");
    await digitarEm("Quanto?", "1250");
    await fireEvent.press(screen.getByLabelText("€/kWh"));
    expect(screen.getByLabelText("Preço por kWh (€)")).toHaveDisplayValue("0,00");
    await digitarEm("Preço por kWh (€)", "40");
    await fireEvent.press(screen.getByLabelText("Custo total"));
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("12,50");
  });

  it("um kWh colado maior que o limite não se corta em silêncio: fica inteiro e é recusado", async () => {
    contaDoVeiculo({ contasCartoes: [] });
    await montar("carga");
    await escolher(/^Local/, "Casa");
    await digitarEm("Quanto?", "1250");
    await escrever("kWh", "12345678901,5");
    expect(screen.getByLabelText("kWh")).toHaveDisplayValue("12345678901,5");
    await registar();
    expect(await screen.findByText("kWh inválido.")).toBeTruthy();
    expect(mockGravado).toEqual({});
  });

  it("despesa do veículo: descrição, sem categoria, sem local e sem kWh", async () => {
    contaDoVeiculo();
    await montar("despesaVeiculo");
    expect(screen.getByLabelText("Descrição")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Local/ })).toBeNull();
    expect(screen.queryByLabelText("kWh")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Categoria/ })).toBeNull();
    expect(screen.queryByLabelText("Recarga da frota")).toBeNull();
  });

  it("trocar entre abastecimento e despesa limpa o que só pertence a um deles e guarda o valor", async () => {
    contaDoVeiculo();
    await montar("carga");
    await escolher(/^Local/, "Casa");
    await escrever("kWh", "10");
    await digitarEm("Quanto?", "800");
    await fireEvent.press(screen.getByLabelText("Despesa"));
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("8,00");
    await fireEvent.press(screen.getByLabelText("Carga Elétrica"));
    expect(screen.getByLabelText("kWh")).toHaveDisplayValue("");
    expect(screen.getByRole("button", { name: "Local, Escolher" })).toBeTruthy();
  });

  it("recarga paga com cashback: a 0, com kWh e sem cartão, grava com a Descrição", async () => {
    contaDoVeiculo({ contasCartoes: ["Nubank"] });
    const { aoFechar } = await montar("carga");
    await escolher(/^Local/, "Ionity");
    await digitarEm("Quanto?", "0");
    await escrever("kWh", "15,65");
    await escrever("Descrição (opcional)", "  Cashback ");
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    const gravado = mockGravado[`veiculo/cargas/${ID_FIXO}`];
    expect(gravado).toMatchObject({ custo: 0, kwh: 15.65, nota: "Cashback" });
    expect(gravado).not.toHaveProperty("contaCartao");
  });

  it("a Descrição não passa do abastecimento para a despesa, nem ao contrário", async () => {
    contaDoVeiculo();
    await montar("carga");
    await escrever("Descrição (opcional)", "Cashback");
    await fireEvent.press(screen.getByLabelText("Despesa"));
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("");
    await escrever("Descrição", "Revisão");
    await fireEvent.press(screen.getByLabelText("Carga Elétrica"));
    expect(screen.getByLabelText("Descrição (opcional)")).toHaveDisplayValue("");
  });

  it("recusado: fecha o teclado, vai até à frase, e mexer na Descrição apaga-a", async () => {
    const fechar = jest.spyOn(Keyboard, "dismiss");
    contaDoVeiculo();
    await montar("carga");
    await registar();
    const frase = await screen.findByRole("alert");
    expect(fechar).toHaveBeenCalled();
    ScrollView.prototype.scrollToEnd.mockClear();
    await fireEvent(frase, "layout");
    expect(ScrollView.prototype.scrollToEnd).toHaveBeenCalled();
    await escrever("Descrição (opcional)", "x");
    expect(screen.queryByRole("alert")).toBeNull();
    fechar.mockRestore();
  });

  it("sem locais guardados o seletor avisa onde criá-los", async () => {
    contaDoVeiculo({ locaisCarregamento: [] });
    await montar("carga");
    await fireEvent.press(screen.getByRole("button", { name: /^Local/ }));
    expect(screen.getByText("Sem locais. Adicione um em Veículo")).toBeTruthy();
  });

  describe("palpite de kWh e litros", () => {
    const anterior = [
      { id: "C1", data: "2026-07-01", kwh: 20, precoKwh: 50, custo: 1000, local: "Ionity" },
    ] as unknown as Abastecimento[];

    beforeEach(() => {
      contaDoVeiculo();
      useVeiculoStore.setState({ dados: { ...VEICULO_VAZIO, cargas: anterior } });
    });

    it("preenche os kWh a partir do custo e do preço da última carga no local", async () => {
      await montar("carga");
      await escolher(/^Local/, "Ionity");
      await digitarEm("Quanto?", "1250");
      expect(screen.getByLabelText("kWh")).toHaveDisplayValue("25,00");
    });

    it("deixa de mexer no campo assim que a pessoa lhe toca", async () => {
      await montar("carga");
      await escolher(/^Local/, "Ionity");
      await digitarEm("Quanto?", "1250");
      await escrever("kWh", "30");
      await digitarEm("Quanto?", "0");
      expect(screen.getByLabelText("kWh")).toHaveDisplayValue("30");
    });

    it("outro local volta a valer o palpite; sem histórico no local, não adivinha", async () => {
      await montar("carga");
      await digitarEm("Quanto?", "1250");
      await escrever("kWh", "30");
      await escolher(/^Local/, "Ionity");
      expect(screen.getByLabelText("kWh")).toHaveDisplayValue("25,00");
      await escolher(/^Local/, "Casa");
      expect(screen.getByLabelText("kWh")).toHaveDisplayValue("25,00");
    });
  });

  it("grava, avisa e fecha a folha; abrir de novo recomeça vazio", async () => {
    contaDoVeiculo();
    const aoFechar = jest.fn();
    const { rerender } = await render(<RegistoRapido aberta tipo="carga" aoFechar={aoFechar} />);
    await escolher(/^Local/, "Ionity");
    await digitarEm("Quanto?", "1250");
    await escrever("kWh", "25");
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Abastecimento registado");
    expect(mockEscrita.chamadas).toBe(1);
    await rerender(<RegistoRapido aberta={false} tipo="carga" aoFechar={aoFechar} />);
    await terminarSaidasDeTeste();
    await rerender(<RegistoRapido aberta tipo="carga" aoFechar={aoFechar} />);
    expect(screen.getByLabelText("kWh")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
    expect(screen.getByRole("button", { name: "Local, Escolher" })).toBeTruthy();
  });

  it("despesa do veículo: grava e avisa «Despesa do veículo registada»", async () => {
    contaDoVeiculo();
    const { aoFechar } = await montar("despesaVeiculo");
    await digitarEm("Quanto?", "12000");
    await escrever("Descrição", "Revisão");
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Despesa do veículo registada");
    expect(Object.keys(mockGravado)).toEqual([`veiculo/despesas/${ID_FIXO}`]);
  });

  it("um segundo toque enquanto grava não cria outro registo", async () => {
    contaDoVeiculo();
    mockEscrita.resposta = () => new Promise((resolve) => setTimeout(resolve, 300));
    await montar("carga");
    await escolher(/^Local/, "Ionity");
    await digitarEm("Quanto?", "1250");
    await escrever("kWh", "25");
    await registar();
    await registar();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Abastecimento registado"));
    expect(mockEscrita.chamadas).toBe(1);
  });

  it("erro de gravação: a folha fica aberta com os dados e repetir grava", async () => {
    contaDoVeiculo();
    mockEscrita.resposta = () =>
      Promise.reject(
        Object.assign(new Error("PERMISSION_DENIED: técnico"), { code: "PERMISSION_DENIED" }),
      );
    const { aoFechar } = await montar("carga");
    await escolher(/^Local/, "Ionity");
    await digitarEm("Quanto?", "1250");
    await escrever("kWh", "25");
    await registar();
    expect(await screen.findByText("Não foi possível guardar. Tente de novo.")).toBeTruthy();
    expect(screen.queryByText(/técnico/)).toBeNull();
    expect(screen.getByLabelText("kWh")).toHaveDisplayValue("25");
    expect(aoFechar).not.toHaveBeenCalled();
    mockEscrita.resposta = () => Promise.resolve();
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
  });

  it("sem rede: passado o limite fica guardado no telemóvel, com uma só gravação", async () => {
    contaDoVeiculo();
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    const { aoFechar } = await montar("carga");
    await escolher(/^Local/, "Ionity");
    await digitarEm("Quanto?", "1250");
    await escrever("kWh", "25");
    await registar();
    expect(await screen.findByText(MSG_PENDENTE, {}, { timeout: 4000 })).toBeTruthy();
    expect(mockEscrita.chamadas).toBe(1);
    await fireEvent.press(screen.getByText("Concluir"));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  }, 10000);
});
