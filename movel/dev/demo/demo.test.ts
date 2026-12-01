// Os dados do modo demo: só nas stores, sem uma única escrita no banco nem na caixa de saída.
import { update, set, remove, push } from "firebase/database";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { estadoDoCadastro } from "../../registo/cadastroPerfil";
import { estadoDosEspelhos } from "../../sessao/espelhos";
import { carregarDadosDemo, dadosDemo, entrarNoDemo } from "./demo";

jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  update: jest.fn(),
  set: jest.fn(),
  remove: jest.fn(),
  push: jest.fn(),
}));
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));

const HOJE = "2026-11-28";

describe("modo demo: dados de exemplo", () => {
  it("enche as 10 stores, todas carregadas, sem escrever no banco nem na caixa", () => {
    carregarDadosDemo(HOJE);
    expect(estadoDosEspelhos()).toBe("carregados");
    expect(useReceitasStore.getState().itens.length).toBeGreaterThan(0);
    expect(useDespesasStore.getState().itens.length).toBeGreaterThan(0);
    expect(useVeiculoStore.getState().dados.cargas.length).toBeGreaterThan(0);
    expect(useCfgStore.getState().cfg.instituicoes).toHaveLength(2);
    for (const escrita of [update, set, remove, push, gravarPatch, gravarValor])
      expect(escrita).not.toHaveBeenCalled();
  });

  it("vem com o cadastro feito: sem rede observada, o layout não fica no esqueleto", () => {
    carregarDadosDemo(HOJE);
    expect(estadoDoCadastro(useCfgStore.getState().cfg)).toBe("feito");
    expect(dadosDemo(HOJE).cfgBruta).toMatchObject({ cadastroConcluido: true });
  });

  it("tem o que os ecrãs precisam: crédito com fatura, débito direto, tetos, metas e eventos", () => {
    const d = dadosDemo(HOJE);
    expect(Object.values(d.cfg.tipoCartao)).toEqual(expect.arrayContaining(["debit", "credit"]));
    expect(Object.keys(d.cfg.diaVencimentoFatura)).toHaveLength(1);
    expect(d.parcelas.some((p) => p.autoDebit && p.cartao)).toBe(true);
    expect(d.fixas.length).toBeGreaterThan(0);
    expect(Object.keys(d.cfg.orcamentos).length).toBeGreaterThan(0);
    expect(d.fundos.length).toBeGreaterThan(0);
    expect(d.eventos.every((e) => e.data > HOJE)).toBe(true);
  });

  it("valores em cêntimos inteiros e lançamentos nunca no futuro", () => {
    const d = dadosDemo(HOJE);
    const lancamentos = [
      ...d.receitas,
      ...d.despesas,
      ...d.transferencias,
      ...d.veiculo.cargas.map((c) => ({ data: c.data, valor: c.custo })),
      ...d.veiculo.despesas,
    ];
    for (const l of lancamentos) {
      expect(Number.isInteger(l.valor) && l.valor > 0).toBe(true);
      expect(l.data <= HOJE).toBe(true);
    }
    expect(useParcelasStore.getState().itens.every((p) => Number.isInteger(p.total))).toBe(true);
  });

  it("a sessão do demo fica, mesmo quando o Auth anuncia que não há sessão", () => {
    entrarNoDemo();
    expect(useAuthStore.getState()).toMatchObject({
      status: "autenticado",
      sessao: { uid: "demo" },
    });
    useAuthStore.setState({ status: "deslogado", sessao: null });
    expect(useAuthStore.getState().sessao?.uid).toBe("demo");
  });
});
