import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Receita } from "@partilhado/types";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import { usePendentesImportacao } from "../importacao/pendentesImportacao";
import { flushPersistencia, storageDosEspelhos } from "../substitutos/persistenciaAdiada.native";
import {
  CHAVES_DA_CONTA,
  estadoDosEspelhos,
  guardarEspelhos,
  limparEspelhos,
  observarEspelhos,
} from "./espelhos";

const RECEITA: Receita = {
  id: "r1",
  descricao: "Salário",
  valor: 150000,
  data: "2026-11-01",
  fonte: "Salário",
};

function marcarTodosCarregados() {
  useCfgStore.setState({ carregado: true });
  useReceitasStore.setState({ carregado: true });
  useDespesasStore.setState({ carregado: true });
  useDespesasFixasStore.setState({ carregado: true });
  useTransferenciasStore.setState({ carregado: true });
  useParcelasStore.setState({ carregado: true });
  useEventosStore.setState({ carregado: true });
  useFundosStore.setState({ carregado: true });
  useTvdeStore.setState({ carregado: true });
  useVeiculoStore.setState({ carregado: true });
}

describe("espelhos", () => {
  beforeEach(() => limparEspelhos());
  afterAll(() => flushPersistencia()); // não deixa o temporizador da fila pendente

  it("guarda os 10 espelhos, o dos agendados, o rascunho e os pendentes da importação como dados da conta", () => {
    expect(CHAVES_DA_CONTA.sort()).toEqual(
      [
        "finapp-cfg",
        "finapp-receitas",
        "finapp-despesas",
        "finapp-despesasFixas",
        "finapp-transferencias",
        "finapp-parcelas",
        "finapp-eventos",
        "finapp-fundos",
        "finapp-tvde",
        "finapp-veiculo",
        "finapp-agendadas",
        "finapp-importacao-rascunho",
        "finapp-importacao-pendentes",
      ].sort(),
    );
  });

  it("limpar repõe as stores e apaga o MMKV, sem nada a ressuscitar da fila", () => {
    useReceitasStore.setState({ itens: [RECEITA], carregado: true });
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, contasCartoes: ["Visa"] }, carregado: true });
    useImportacaoStore.getState().setTexto("extrato da conta A");
    usePendentesImportacao
      .getState()
      .guardar("A", [{ data: "2026-07-01", descricao: "Café Exemplo", valor: -120 }]);
    flushPersistencia();
    expect(storageDosEspelhos.getItem("finapp-importacao-pendentes")).toContain("Café");
    expect(storageDosEspelhos.getItem("finapp-receitas")).toContain("Salário");
    expect(storageDosEspelhos.getItem("finapp-importacao-rascunho")).toContain("extrato");

    // Escrita ainda na fila quando se limpa: não pode voltar depois.
    useReceitasStore.setState({ itens: [RECEITA], carregado: true });
    limparEspelhos();
    flushPersistencia();

    expect(useReceitasStore.getState()).toMatchObject({ itens: [], carregado: false });
    expect(useCfgStore.getState().cfg.contasCartoes).toEqual(CONFIG_PADRAO.contasCartoes);
    expect(useImportacaoStore.getState().texto).toBe("");
    expect(usePendentesImportacao.getState().porConta).toEqual({});
    for (const chave of CHAVES_DA_CONTA) expect(storageDosEspelhos.getItem(chave)).toBeNull();
  });

  it("reabrir sem rede: um espelho gravado volta a hidratar a store, já carregado", async () => {
    storageDosEspelhos.setItem(
      "finapp-receitas",
      JSON.stringify({ state: { itens: [RECEITA], carregado: true }, version: 0 }),
    );
    flushPersistencia();
    await useReceitasStore.persist.rehydrate();
    expect(useReceitasStore.getState()).toMatchObject({
      itens: [RECEITA],
      carregado: true,
      erro: false,
    });
  });

  it("guardar e repor devolve os dados ao ecrã e tira o erro", () => {
    useReceitasStore.setState({ itens: [RECEITA], carregado: true, erro: true });
    const repor = guardarEspelhos();
    limparEspelhos();
    expect(useReceitasStore.getState().itens).toEqual([]);
    repor();
    expect(useReceitasStore.getState()).toMatchObject({
      itens: [RECEITA],
      carregado: true,
      erro: false,
    });
  });

  it("resume o estado: a carregar, carregados ou erro", () => {
    expect(estadoDosEspelhos()).toBe("a-carregar");
    marcarTodosCarregados();
    expect(estadoDosEspelhos()).toBe("carregados");
    useFundosStore.setState({ erro: true });
    expect(estadoDosEspelhos()).toBe("erro");
  });

  it("avisa quem observa quando um espelho muda e deixa de avisar ao parar", () => {
    const aoMudar = jest.fn();
    const parar = observarEspelhos(aoMudar);
    useEventosStore.setState({ carregado: true });
    expect(aoMudar).toHaveBeenCalledTimes(1);
    parar();
    useEventosStore.setState({ carregado: false });
    expect(aoMudar).toHaveBeenCalledTimes(1);
  });
  it("os agendados limpam-se e guardam-se com os outros, mas não contam para o estado de carregado", () => {
    marcarTodosCarregados();
    // Sem a lista de agendados carregada (ou com erro nela) a app não fica «a carregar».
    useAgendadasStore.setState({ carregado: false, erro: true });
    expect(estadoDosEspelhos()).toBe("carregados");

    const agendada = {
      id: "g1",
      tipo: "despesa" as const,
      descricao: "Renda",
      valor: 85000,
      data: "2026-12-20",
      etiqueta: "Casa",
      conta: "",
      criadoEm: 1,
    };
    useAgendadasStore.setState({ itens: [agendada], carregado: true, erro: false });
    const repor = guardarEspelhos();
    limparEspelhos();
    expect(useAgendadasStore.getState().itens).toEqual([]);
    repor();
    expect(useAgendadasStore.getState().itens).toEqual([agendada]);
  });
});
