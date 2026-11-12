// A escrita do Veículo (P8c) pelas funções puras e pelos serviços verdadeiros, com só o ponto de
// escrita simulado: a terceira perna da prova de paridade (as outras duas são a web e a app nativa,
// que leem os MESMOS casos de `testes/casosVeiculoEscrita.ts`). Aqui faz-se o que a nativa faz
// depois de a pessoa carregar no botão: lê o registo da conta, valida e monta
// (`montarEdicaoVeiculo.ts`) e só então chama o serviço da web. Cada caso dá o pacote esperado,
// escrito à mão. Um recusado não grava nada e não deixa ponto de desfazer.

import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  CASOS_VEICULO_ESCRITA,
  FIXA_AUTOMATICA,
  HOJE_VEICULO_ESCRITA,
  contaVeiculoEscrita,
  type CasoVeiculoEscrita,
} from "../testes/casosVeiculoEscrita";
import { canonico } from "../testes/casosParcelasEscrita";
import { fixaEfetivamentePaga } from "../utils/cartoes-e-parcelas/fatura";
import { palpiteDeQuantidade } from "../utils/tvde-e-veiculo/montarVeiculo";
import {
  kmParaEditar,
  montarEdicaoCarga,
  montarEdicaoDespesaVeiculo,
  montarKm,
  quantidadeParaEditar,
  juntarDescricao,
} from "../utils/tvde-e-veiculo/montarEdicaoVeiculo";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que o serviço os pede.
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
  update: vi.fn(),
}));
const pacotes: Record<string, unknown>[] = [];
const snapshot = vi.fn();
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => snapshot() }));
vi.mock("./outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  // Os caminhos de um pacote «veiculo» são relativos a essa sub-árvore: junta-se o prefixo.
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub?: string) => {
    pacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
  },
}));

const servico = await import("./veiculoService");

const UID = "u1";

beforeEach(() => {
  pacotes.length = 0;
  snapshot.mockClear();
  contador = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});

const emCentimos = (digitos: string | undefined, porOmissao: number | null): number | null =>
  digitos === undefined ? porOmissao : digitos === "" ? null : Number(digitos);
const dia = (d: "hoje" | "ontem" | undefined, porOmissao: string) =>
  d === undefined ? porOmissao : d === "hoje" ? HOJE_VEICULO_ESCRITA : "2026-07-14";

/** O que a nativa faz depois do toque: valida e, se passar, grava. Devolve a recusa, ou `null`. */
async function aplicar(c: CasoVeiculoEscrita): Promise<string | null> {
  const dados = contaVeiculoEscrita();
  const op = c.operacao;
  const achar = <T extends { id: string }>(lista: T[], id: string): T => {
    const x = lista.find((i) => i.id === id);
    if (!x) throw new Error(`Sem registo ${id}`);
    return x;
  };
  switch (op.tipo) {
    case "editarCarga": {
      const carga = achar(dados.cargas, op.id);
      const p = op.passos;
      const r = montarEdicaoCarga(carga, {
        modo: p.modo ?? "total",
        valor: emCentimos(p.digitos, p.modo === "unidade" ? null : carga.custo),
        // Outro local sem quantidade escrita: o palpite de kWh ou litros (o que a folha faz).
        quantidade:
          p.quantidade ??
          (p.local !== undefined
            ? palpiteDeQuantidade(
                dados.cargas,
                p.local,
                carga.custo,
                carga.kwh !== undefined ? "eletrico" : "combustao",
                "total",
              )
            : undefined) ??
          quantidadeParaEditar(carga),
        data: dia(p.data, carga.data),
        local: p.local ?? carga.local,
        conta: p.conta ?? carga.contaCartao ?? "",
        sessao: p.sessao ?? carga.sessao ?? "",
        nota: p.nota ?? carga.nota ?? "",
        frota: p.frota ?? carga.frota === true,
      });
      if (!r.ok) return r.erro;
      await servico.atualizarCarga(UID, r.registo);
      return null;
    }
    case "apagarCarga":
      await servico.removerCarga(UID, achar(dados.cargas, op.id).id);
      return null;
    case "editarDespesa": {
      const d = achar(dados.despesas, op.id);
      const p = op.passos;
      const r = montarEdicaoDespesaVeiculo(d, {
        valor: emCentimos(p.digitos, d.valor),
        descricao: p.descricao ?? juntarDescricao(d.descricao, d.nota),
        data: dia(p.data, d.data),
        conta: p.conta ?? d.contaCartao ?? "",
      });
      if (!r.ok) return r.erro;
      await servico.atualizarDespesaVeiculo(UID, r.registo);
      return null;
    }
    case "apagarDespesa":
      await servico.removerDespesaVeiculo(UID, achar(dados.despesas, op.id).id);
      return null;
    case "criarKm": {
      const r = montarKm({
        km: op.km ?? "",
        data: dia(op.data, HOJE_VEICULO_ESCRITA),
        nota: op.nota,
      });
      if (!r.ok) return r.erro;
      await servico.criarKm(UID, r.dados);
      return null;
    }
    case "editarKm": {
      const k = achar(dados.quilometragem, op.id);
      const r = montarKm({
        km: op.km ?? kmParaEditar(k),
        data: dia(op.data, k.data),
        nota: op.nota ?? k.nota ?? "",
      });
      if (!r.ok) return r.erro;
      await servico.atualizarKm(UID, { ...r.dados, id: k.id });
      return null;
    }
    case "apagarKm":
      await servico.removerKm(UID, achar(dados.quilometragem, op.id).id);
      return null;
    case "alternarPaga": {
      const f = achar(dados.despesasFixas, op.fixaId);
      const mes = c.mes ?? "2026-07";
      const paga = fixaEfetivamentePaga(f, mes, "2026-07", HOJE_VEICULO_ESCRITA);
      await servico.alternarPagoFixaVeiculo(UID, f, mes, !paga, dados.despesas);
      return null;
    }
  }
}

describe("a escrita do Veículo dá o pacote esperado, escrito à mão, em cada caso", () => {
  test.each(CASOS_VEICULO_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const recusa = await aplicar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      expect(snapshot).not.toHaveBeenCalled();
      return;
    }
    expect(recusa).toBeNull();
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM ponto de desfazer por operação.
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  test("a fixa em débito automático está na conta e paga sozinha (a interface não oferece o botão)", () => {
    const f = contaVeiculoEscrita().despesasFixas.find((x) => x.id === FIXA_AUTOMATICA)!;
    expect(f.autoDebit).toBe(true);
    expect(fixaEfetivamentePaga(f, "2026-07", "2026-07", HOJE_VEICULO_ESCRITA)).toBe(true);
  });

  test("os casos cobrem o que a prova promete", () => {
    const tipos = new Set(CASOS_VEICULO_ESCRITA.map((c) => c.operacao.tipo));
    expect([...tipos].sort()).toEqual([
      "alternarPaga",
      "apagarCarga",
      "apagarDespesa",
      "apagarKm",
      "criarKm",
      "editarCarga",
      "editarDespesa",
      "editarKm",
    ]);
    expect(
      CASOS_VEICULO_ESCRITA.filter((c) => "recusado" in c.esperado).length,
    ).toBeGreaterThanOrEqual(10);
  });
});
