// Prova que sair e entrar noutra conta não deixa NADA da anterior (stores, MMKV, histórico,
// estado de sincronização), com as stores e o `syncService` verdadeiros e só o banco simulado.
import { act, renderHook } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useHistoricoStore, snapshotHistorico } from "@partilhado/stores/historicoStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { flushPersistencia, storageDosEspelhos } from "../substitutos/persistenciaAdiada.native";
import { CHAVES_DA_CONTA, limparEspelhos } from "./espelhos";
import { useFicheiroRecebidoStore } from "../navegacao/ficheiroRecebido";
import { usePedidoLembretesStore } from "../agendadas/pedidoLembretes";
import { usePedidoRegistoStore } from "../navegacao/pedidoRegisto";
import { contaGuardada, reiniciarMemoriaDeContas } from "./contaAtiva";
import { useSyncEstadoStore } from "./syncEstado";
import { cancelarAvisos } from "../agendadas/avisos";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import { useSessaoConta } from "./useSessaoConta";

type Sucesso = (snap: { val: () => unknown }) => void;
type Observador = { sucesso: Sucesso; erro?: (e: Error) => void };
const mockObservadores = new Map<string, Observador>();

jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: null } }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: jest.fn() }));
// Os avisos do sistema não correm aqui (o módulo nativo só existe no telemóvel).
jest.mock("../agendadas/avisos", () => ({
  prepararAvisos: jest.fn(async () => {}),
  reconciliarAvisos: jest.fn(async () => {}),
  cancelarAvisos: jest.fn(async () => {}),
  pedirLicencaSePorDecidir: jest.fn(async () => {}),
  ouvirToques: jest.fn(() => () => {}),
}));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  onValue: (r: { caminho: string }, sucesso: Sucesso, erro?: (e: Error) => void) => {
    mockObservadores.set(r.caminho, { sucesso, erro });
    return () => mockObservadores.delete(r.caminho);
  },
  update: jest.fn(async () => {}),
  set: jest.fn(),
  push: jest.fn(),
  remove: jest.fn(),
  get: jest.fn(),
  runTransaction: jest.fn(),
}));

const caminho = (uid: string, resto: string) => `users/${uid}/fin_v5/${resto}`;
const emitir = (uid: string, resto: string, valor: unknown) =>
  act(async () => mockObservadores.get(caminho(uid, resto))!.sucesso({ val: () => valor }));
const entrarComo = (uid: string) =>
  act(async () => useAuthStore.setState({ status: "autenticado", sessao: { uid, email: null } }));
const sairDaConta = () =>
  act(async () => useAuthStore.setState({ status: "deslogado", sessao: null }));
// 9 domínios + 4 sub-coleções do veículo (syncService), `.info/connected` (ligação) e os
// agendados (F5, ramo só da nativa).
const SUBSCRICOES = 15;

const RECEITAS_A = {
  r1: { descricao: "Salário A", valor: 150000, data: "2026-11-01", categoria: "S" },
};

describe("troca de conta", () => {
  beforeEach(() => {
    mockObservadores.clear();
    limparEspelhos();
    reiniciarMemoriaDeContas();
    usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 });
    useAuthStore.setState({ status: "carregando", sessao: null });
    useSyncEstadoStore.setState({ contaPreparada: null, ligado: true });
  });

  it("entrar liga as subscrições, prepara a conta e guarda o espelho em MMKV", async () => {
    await renderHook(() => useSessaoConta());
    await entrarComo("A");
    expect(contaGuardada()).toBe("A");
    expect(useSyncEstadoStore.getState().contaPreparada).toBe("A");
    expect(useHistoricoStore.getState().uid).toBe("A");
    expect(mockObservadores.size).toBe(SUBSCRICOES);

    await emitir("A", "receitas", RECEITAS_A);
    flushPersistencia();
    expect(useReceitasStore.getState().itens[0]).toMatchObject({
      id: "r1",
      descricao: "Salário A",
    });
    expect(storageDosEspelhos.getItem("finapp-receitas")).toContain("Salário A");
  });

  it("os agendados da conta entram no espelho; sair limpa-os e cancela os avisos do sistema", async () => {
    await renderHook(() => useSessaoConta());
    await entrarComo("A");
    await emitir("A", "agendadas", {
      g1: {
        tipo: "despesa",
        descricao: "Renda",
        valor: 85000,
        data: "2026-12-20",
        etiqueta: "Casa",
        conta: "",
        criadoEm: 1,
      },
      // O que não tem a forma certa nunca chega ao espelho.
      mau: { tipo: "despesa", valor: -1 },
    });
    expect(useAgendadasStore.getState().itens.map((a) => a.id)).toEqual(["g1"]);
    expect(useAgendadasStore.getState().carregado).toBe(true);

    await sairDaConta();
    expect(cancelarAvisos).toHaveBeenCalled();
    expect(useAgendadasStore.getState().itens).toEqual([]);
    expect(mockObservadores.size).toBe(0);
  });

  it("sair não deixa nada: stores, MMKV, marca da conta, histórico e subscrições", async () => {
    await renderHook(() => useSessaoConta());
    await entrarComo("A");
    await emitir("A", "receitas", RECEITAS_A);
    await act(async () => snapshotHistorico());
    useImportacaoStore.getState().setTexto("extrato da conta A");
    expect(useHistoricoStore.getState().pilha.pilha).toHaveLength(1);

    await sairDaConta();
    flushPersistencia();

    expect(useReceitasStore.getState()).toMatchObject({ itens: [], carregado: false, erro: false });
    expect(useDespesasStore.getState().itens).toEqual([]);
    expect(useCfgStore.getState().carregado).toBe(false);
    expect(useImportacaoStore.getState().texto).toBe("");
    for (const chave of CHAVES_DA_CONTA) expect(storageDosEspelhos.getItem(chave)).toBeNull();
    expect(contaGuardada()).toBeNull();
    expect(useSyncEstadoStore.getState().contaPreparada).toBeNull();
    expect(useHistoricoStore.getState()).toMatchObject({
      uid: null,
      pilha: { pilha: [], indice: -1 },
    });
    expect(mockObservadores.size).toBe(0);
  });

  it("entrar noutra conta começa do zero e só vê os dados dela", async () => {
    await renderHook(() => useSessaoConta());
    await entrarComo("A");
    await emitir("A", "receitas", RECEITAS_A);
    await sairDaConta();

    await entrarComo("B");
    expect(useReceitasStore.getState().itens).toEqual([]);
    expect(useHistoricoStore.getState().uid).toBe("B");
    expect(contaGuardada()).toBe("B");
    // Os callbacks da conta A já não existem: só os de B recebem dados.
    expect(mockObservadores.has(caminho("A", "receitas"))).toBe(false);
    await emitir("B", "receitas", {});
    expect(useReceitasStore.getState()).toMatchObject({ itens: [], carregado: true });
  });

  it("espelho de outra conta (sessão de A que acabou fora da app) nunca chega a B", async () => {
    // Estado deixado no aparelho: dados e marca de A, sem ninguém com sessão.
    const primeira = await renderHook(() => useSessaoConta());
    await entrarComo("A");
    await emitir("A", "receitas", RECEITAS_A);
    flushPersistencia();
    const espelhoDeA = storageDosEspelhos.getItem("finapp-receitas")!;
    // A app morre sem correr nenhuma limpeza: o MMKV fica com os dados e a marca de A.
    await primeira.unmount();
    await act(async () => useAuthStore.setState({ status: "carregando", sessao: null }));
    storageDosEspelhos.setItem("finapp-receitas", espelhoDeA);
    storageDosEspelhos.setItem("finapp-conta-uid", "A");
    flushPersistencia();
    await useReceitasStore.persist.rehydrate();
    expect(useReceitasStore.getState().itens).toHaveLength(1); // o que a B veria sem a marca

    await renderHook(() => useSessaoConta());
    await entrarComo("B");
    expect(useReceitasStore.getState()).toMatchObject({ itens: [], carregado: false });
    expect(storageDosEspelhos.getItem("finapp-receitas") ?? "").not.toContain("Salário A");
    expect(contaGuardada()).toBe("B");
  });

  it("a mesma conta a reabrir mantém o espelho (abre sem rede com os dados do último acesso)", async () => {
    const primeira = await renderHook(() => useSessaoConta());
    await entrarComo("A");
    await emitir("A", "receitas", RECEITAS_A);
    flushPersistencia();
    const espelhoDeA = storageDosEspelhos.getItem("finapp-receitas")!;

    // Fechar e reabrir: o processo morre sem limpeza, o MMKV fica como estava e as stores
    // hidratam dele, ainda antes de haver sessão ou rede.
    await primeira.unmount();
    await act(async () => useAuthStore.setState({ status: "carregando", sessao: null }));
    storageDosEspelhos.setItem("finapp-receitas", espelhoDeA);
    storageDosEspelhos.setItem("finapp-conta-uid", "A");
    flushPersistencia();
    await useReceitasStore.persist.rehydrate();
    expect(useReceitasStore.getState().itens).toHaveLength(1);

    await renderHook(() => useSessaoConta());
    await entrarComo("A");
    // Sem rede o banco não responde, mas o espelho continua no ecrã.
    expect(useReceitasStore.getState()).toMatchObject({ carregado: true });
    expect(useReceitasStore.getState().itens).toHaveLength(1);
  });

  it("tentar novamente volta a ligar sem esvaziar o que está no ecrã", async () => {
    await renderHook(() => useSessaoConta());
    await entrarComo("A");
    await emitir("A", "receitas", RECEITAS_A);
    await act(async () =>
      mockObservadores.get(caminho("A", "despesasCorrentes"))!.erro!(new Error("recusado")),
    );
    expect(useDespesasStore.getState().erro).toBe(true);

    await act(async () => useSyncEstadoStore.getState().tentarNovamente());

    expect(useReceitasStore.getState().itens).toHaveLength(1);
    expect(useDespesasStore.getState().erro).toBe(false);
    expect(mockObservadores.size).toBe(SUBSCRICOES);
    expect(useHistoricoStore.getState().uid).toBe("A");
  });

  describe("pedido de abrir o registo por link (P4g)", () => {
    const chegaLink = () =>
      act(async () =>
        usePedidoRegistoStore.getState().guardar({ tipo: "despesa", valor: 100 }, Date.now()),
      );
    const pendente = () => usePedidoRegistoStore.getState().pedido;

    it("um link aberto no login depois de A sair não abre na conta B", async () => {
      await renderHook(() => useSessaoConta());
      await entrarComo("A");
      await sairDaConta();
      await chegaLink();
      await entrarComo("B");
      expect(pendente()).toBeNull();
    });

    it("sair da conta leva o pedido que ainda esperava", async () => {
      await renderHook(() => useSessaoConta());
      await entrarComo("A");
      await chegaLink();
      await sairDaConta();
      expect(pendente()).toBeNull();
    });

    it("arranque a frio sem sessão: o link espera e abre depois do login", async () => {
      await renderHook(() => useSessaoConta());
      await chegaLink();
      await sairDaConta(); // a app descobre que não há sessão: `esquecerConta`
      expect(pendente()).not.toBeNull();
      await entrarComo("A");
      expect(pendente()).not.toBeNull();
    });

    it("a mesma conta a sair e a voltar a entrar mantém o link aberto no login", async () => {
      await renderHook(() => useSessaoConta());
      await entrarComo("A");
      await sairDaConta();
      await chegaLink();
      await entrarComo("A");
      expect(pendente()).not.toBeNull();
    });
  });

  it("sair da conta leva o toque num aviso que ainda esperava", async () => {
    await renderHook(() => useSessaoConta());
    await entrarComo("A");
    await act(async () => usePedidoLembretesStore.getState().pedir());
    await sairDaConta();
    expect(usePedidoLembretesStore.getState().pedido).toBeNull();
  });

  describe("ficheiro recebido de fora (Partilhar › FinApp)", () => {
    const chegaFicheiro = () =>
      act(async () =>
        useFicheiroRecebidoStore
          .getState()
          .guardar(
            { uri: "file:///docs/Inbox/a.csv", name: "a.csv", pasta: "Documents/Inbox" },
            Date.now(),
          ),
      );
    const espera = () => useFicheiroRecebidoStore.getState().ficheiro;
    beforeEach(() => useFicheiroRecebidoStore.setState({ ficheiro: null, recebidoEm: 0 }));

    it("não atravessa a troca de conta nem a saída", async () => {
      await renderHook(() => useSessaoConta());
      await entrarComo("A");
      await chegaFicheiro();
      await sairDaConta();
      expect(espera()).toBeNull();
      await chegaFicheiro();
      await entrarComo("B");
      expect(espera()).toBeNull();
    });

    it("arranque a frio sem sessão: espera pelo login", async () => {
      await renderHook(() => useSessaoConta());
      await chegaFicheiro();
      await sairDaConta();
      await entrarComo("A");
      expect(espera()).not.toBeNull();
    });
  });
});
