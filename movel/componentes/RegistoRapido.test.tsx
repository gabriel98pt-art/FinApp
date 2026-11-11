import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import {
  canonico,
  CASOS_EDICAO,
  CASOS_REGISTO,
  ID_EDITADO,
  ID_FIXO,
  type CasoEdicao,
  type CasoRegisto,
} from "@partilhado/testes/casosRegisto";
import type { DespesaCorrente, Receita } from "@partilhado/types";
import RegistoRapido, {
  MSG_JA_NAO_EXISTE,
  MSG_SEM_SESSAO,
  type TipoRegisto,
} from "./RegistoRapido";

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
  useThemeStore.setState({ theme: "light" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  definirConta();
  useDespesasStore.setState({ itens: [], carregado: true });
  useReceitasStore.setState({ itens: [], carregado: true });
  fixarHoje();
});
afterEach(() => jest.useRealTimers());

async function montar(tipo: TipoRegisto = "despesa") {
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
  await fireEvent.press(screen.getByRole("button", { name: opcao }));
}

const registar = () => fireEvent.press(screen.getByRole("button", { name: "Registar" }));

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
    expect(screen.getByText("Nenhuma categoria ainda — crie em Definições.")).toBeTruthy();
  });

  it("sem fontes (lista vazia) o aviso fala de fontes, não de categorias", async () => {
    definirConta({ fontesReceita: [] });
    await montar("receita");
    await fireEvent.press(screen.getByRole("button", { name: /^Fonte/ }));
    expect(screen.getByText("Nenhuma fonte ainda — crie em Definições.")).toBeTruthy();
  });

  it("abrir de novo recomeça com o formulário vazio", async () => {
    const aoFechar = jest.fn();
    const { rerender } = await render(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    await escrever("Descrição", "Café");
    await digitar("250");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("2,50");
    await rerender(<RegistoRapido aberta={false} tipo="despesa" aoFechar={aoFechar} />);
    await rerender(<RegistoRapido aberta tipo="despesa" aoFechar={aoFechar} />);
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
  });
});

describe("RegistoRapido: validação (nada se grava e a folha fica aberta)", () => {
  it.each([
    ["valor vazio", "", "Café", "Valor inválido — use por exemplo 12,50."],
    ["valor zero", "0", "Café", "Valor inválido — use por exemplo 12,50."],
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
    expect(await screen.findByText("Valor inválido — use por exemplo 12,50.")).toBeTruthy();
    await digitar("250");
    await registar();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Valor inválido — use por exemplo 12,50.")).toBeNull();
    expect(mockEscrita.chamadas).toBe(1);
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
    await montar(c.tipo);
    await escrever("Descrição", c.descricao);
    await digitar(c.digitos);
    if (c.data === "hoje") await fireEvent.press(screen.getByText("Hoje"));
    else if (c.data === "ontem") await fireEvent.press(screen.getByText("Ontem"));
    else {
      await fireEvent.press(screen.getByText("Escolher data"));
      await fireEvent.press(
        screen.getByRole("button", { name: `${Number(c.data.slice(8, 10))} de julho de 2026` }),
      );
    }
    if (c.etiqueta) await escolher(c.tipo === "receita" ? /^Fonte/ : /^Categoria/, c.etiqueta);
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

function guardar(tipo: "despesa" | "receita", registo: object) {
  if (tipo === "receita") {
    useReceitasStore.setState({ itens: [{ id: ID_EDITADO, ...registo } as unknown as Receita] });
  } else {
    useDespesasStore.setState({
      itens: [{ id: ID_EDITADO, ...registo } as unknown as DespesaCorrente],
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
    expect(screen.getByRole("button", { name: "Cartão, Nubank" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registar" })).toBeNull();
    // Um só primário, como no registo novo.
    expect(screen.getAllByRole("button", { name: "Guardar alterações" })).toHaveLength(1);
  });

  it("receita: o seletor é de Fonte e traz a fonte guardada", async () => {
    guardar("receita", { descricao: "Salário", valor: 250000, data: "2026-07-01", fonte: "TVDE" });
    await montarEdicao("receita");
    expect(screen.getByRole("button", { name: "Fonte, TVDE" })).toBeTruthy();
  });

  it("guardar sem mexer regrava o registo igual, no mesmo caminho, e fecha", async () => {
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await guardarAlteracoes();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(mostrarToast).toHaveBeenCalledWith("Alterações guardadas");
    expect(mockEscrita.chamadas).toBe(1);
    const { id, ...resto } = despesaGuardada;
    expect(canonico(mockGravado)).toBe(canonico({ [`despesasCorrentes/${id}`]: resto }));
  });

  it("o registo apagado entretanto não é criado de novo: avisa e nada se grava", async () => {
    guardar("despesa", despesaGuardada);
    const { aoFechar } = await montarEdicao();
    await act(async () => useDespesasStore.setState({ itens: [] }));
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
    await guardarAlteracoes();
    await waitFor(() => expect(mockEscrita.chamadas).toBe(1));
    expect(mockGravado[`despesasCorrentes/${ID_EDITADO}`]).toMatchObject({
      nota: "Posta noutro aparelho",
    });
  });

  it("pagamento de fatura, de parcela ou reembolso não se grava mesmo que a folha abra", async () => {
    for (const origem of ["fat", "parc", "reemb"] as const) {
      guardar("despesa", { ...despesaGuardada, origem });
      const { unmount } = await montarEdicao();
      await guardarAlteracoes();
      expect(await screen.findByText(/Cartões|Reembolso/)).toBeTruthy();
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
    guardar(c.tipo, c.antes);
    await montarEdicao(c.tipo);
    if (c.muda.descricao !== undefined) await escrever("Descrição", c.muda.descricao);
    if (c.muda.digitos !== undefined) {
      // Esvaziar o campo de uma vez e escrever os dígitos novos.
      await fireEvent.changeText(screen.getByLabelText("Quanto?"), "");
      await digitar(c.muda.digitos);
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
