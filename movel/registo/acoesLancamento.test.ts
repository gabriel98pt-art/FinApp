import { useAuthStore } from "@partilhado/stores/authStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import {
  canonico,
  CASOS_APAGAR,
  CASOS_EDICAO_BLOQUEADA,
  ID_EDITADO,
} from "@partilhado/testes/casosRegisto";
import type { DespesaCorrente, Receita } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { editarLancamento, excluirLancamento, mudarCategoriaDespesa } from "./acoesLancamento";
import { MSG_SEM_SESSAO } from "./registarLancamento";

// Só o ponto de escrita, o servidor e o alerta são simulados: o serviço de lançamentos e o limite
// de espera correm a sério.
const mockGravado: Record<string, unknown> = {};
const mockEscrita = {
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
  gravarPatch: jest.fn(),
  estaLigado: () => mockEscrita.ligado,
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
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
}));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));

const confirmar = confirmarAcao as jest.Mock;
const despesa: DespesaCorrente = {
  id: ID_EDITADO,
  descricao: "Café",
  valor: 1250,
  data: "2026-07-10",
  categoria: "Alimentação",
};

function guardar(tipo: "despesa" | "receita", registo: object) {
  const item = { id: ID_EDITADO, ...registo };
  if (tipo === "receita") useReceitasStore.setState({ itens: [item as unknown as Receita] });
  else useDespesasStore.setState({ itens: [item as unknown as DespesaCorrente] });
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockGravado)) delete mockGravado[k];
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.chamadas = 0;
  mockEscrita.ligado = true;
  confirmar.mockResolvedValue(true);
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  useDespesasStore.setState({ itens: [], carregado: true });
  useReceitasStore.setState({ itens: [], carregado: true });
  useUiStore.setState({ registroAberto: false, editandoId: null });
});

describe("editarLancamento", () => {
  it("abre a folha em modo edição com o tipo e o id", () => {
    guardar("despesa", despesa);
    editarLancamento("despesa", ID_EDITADO);
    expect(useUiStore.getState()).toMatchObject({
      registroAberto: true,
      registroTipo: "despesa",
      editandoId: ID_EDITADO,
    });
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("um id que já não existe não abre nada", () => {
    editarLancamento("receita", "fantasma");
    expect(useUiStore.getState().registroAberto).toBe(false);
  });

  it.each(CASOS_EDICAO_BLOQUEADA.filter((c) => !c.abreOutraFolha))(
    "$nome: avisa e não abre a folha",
    (c) => {
      guardar(c.tipo, c.antes);
      editarLancamento(c.tipo, ID_EDITADO);
      expect(mostrarToast).toHaveBeenCalledWith(c.bloqueado);
      expect(useUiStore.getState().registroAberto).toBe(false);
    },
  );

  it("o pagamento de uma parcela abre a folha (a do cartão) em vez de avisar, como na web", () => {
    const caso = CASOS_EDICAO_BLOQUEADA.find((c) => c.abreOutraFolha)!;
    guardar(caso.tipo, caso.antes);
    editarLancamento(caso.tipo, ID_EDITADO);
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(useUiStore.getState()).toMatchObject({
      registroAberto: true,
      registroTipo: "despesa",
      editandoId: ID_EDITADO,
    });
  });

  it("um ajuste de reconciliação pode-se editar (a origem mantém-se ao gravar)", () => {
    guardar("despesa", { ...despesa, origem: "recon" });
    editarLancamento("despesa", ID_EDITADO);
    expect(useUiStore.getState().editandoId).toBe(ID_EDITADO);
  });
});

describe("excluirLancamento", () => {
  it("pede confirmação com o nome do registo e só depois grava null no caminho dele", async () => {
    guardar("despesa", despesa);
    await excluirLancamento("despesa", ID_EDITADO);
    expect(confirmar).toHaveBeenCalledWith("Apagar Café?");
    expect(mockGravado).toEqual({ [`despesasCorrentes/${ID_EDITADO}`]: null });
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith("Despesa apagada");
  });

  it("receita: grava em receitas e avisa «Receita apagada»", async () => {
    guardar("receita", { descricao: "Salário", valor: 1, data: "2026-07-01", fonte: "TVDE" });
    await excluirLancamento("receita", ID_EDITADO);
    expect(mockGravado).toEqual({ [`receitas/${ID_EDITADO}`]: null });
    expect(mostrarToast).toHaveBeenCalledWith("Receita apagada");
  });

  it("cancelar a confirmação não grava nada", async () => {
    confirmar.mockResolvedValue(false);
    guardar("despesa", despesa);
    await excluirLancamento("despesa", ID_EDITADO);
    expect(mockEscrita.chamadas).toBe(0);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("sem sessão avisa e não grava", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    guardar("despesa", despesa);
    await excluirLancamento("despesa", ID_EDITADO);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(mockEscrita.chamadas).toBe(0);
  });

  it("recusa do servidor: mostra o aviso geral, não o texto técnico", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(
        Object.assign(new Error("PERMISSION_DENIED: técnico"), { code: "PERMISSION_DENIED" }),
      );
    guardar("despesa", despesa);
    await excluirLancamento("despesa", ID_EDITADO);
    expect(mostrarToast).toHaveBeenCalledWith("Não foi possível apagar. Tente de novo.");
  });

  it("falha passageira: diz que ficou guardado no telemóvel", async () => {
    mockEscrita.resposta = () =>
      Promise.reject(Object.assign(new Error("indisponível"), { code: "unavailable" }));
    guardar("despesa", despesa);
    await excluirLancamento("despesa", ID_EDITADO);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_PENDENTE);
  });

  it("sem rede: passado o limite avisa que ficou guardado, uma só gravação", async () => {
    mockEscrita.ligado = false;
    mockEscrita.resposta = () => new Promise<void>(() => {});
    guardar("despesa", despesa);
    await excluirLancamento("despesa", ID_EDITADO);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_PENDENTE);
    expect(mockEscrita.chamadas).toBe(1);
    expect(mockGravado).toEqual({ [`despesasCorrentes/${ID_EDITADO}`]: null });
  }, 10000);

  it.each(CASOS_APAGAR)("paridade: $nome", async (c) => {
    guardar(c.tipo, c.antes);
    await excluirLancamento(c.tipo, ID_EDITADO);
    if ("bloqueado" in c.esperado) {
      expect(mostrarToast).toHaveBeenCalledWith(c.esperado.bloqueado);
      expect(confirmar).not.toHaveBeenCalled();
      expect(mockEscrita.chamadas).toBe(0);
      return;
    }
    expect(canonico(mockGravado)).toBe(canonico(c.esperado.pacote));
  });
});

describe("mudarCategoriaDespesa", () => {
  it("atualiza só a categoria da despesa corrente e mantém os outros campos", async () => {
    guardar("despesa", { ...despesa, contaCartao: "Visa", nota: "almoço" });
    await mudarCategoriaDespesa(ID_EDITADO, "Lazer");
    expect(mockGravado).toEqual({
      [`despesasCorrentes/${ID_EDITADO}`]: {
        descricao: "Café",
        valor: 1250,
        data: "2026-07-10",
        categoria: "Lazer",
        contaCartao: "Visa",
        nota: "almoço",
      },
    });
    expect(mostrarToast).toHaveBeenCalledWith("Categoria atualizada");
  });

  it("usa o respaldo quando a compra acabou de entrar na caixa sem rede e ainda não está na store", async () => {
    await mudarCategoriaDespesa(ID_EDITADO, "Saúde", { ...despesa, categoria: "Outros" });
    expect(mockGravado).toEqual({
      [`despesasCorrentes/${ID_EDITADO}`]: {
        descricao: "Café",
        valor: 1250,
        data: "2026-07-10",
        categoria: "Saúde",
      },
    });
  });

  it("não grava nada se a categoria escolhida já for a atual ou se a despesa for bloqueada", async () => {
    guardar("despesa", despesa);
    await mudarCategoriaDespesa(ID_EDITADO, "Alimentação");
    expect(mockEscrita.chamadas).toBe(0);

    guardar("despesa", { ...despesa, origem: "fat" });
    await mudarCategoriaDespesa(ID_EDITADO, "Lazer");
    expect(mockEscrita.chamadas).toBe(0);
    expect(mostrarToast).toHaveBeenCalled();
  });
});
