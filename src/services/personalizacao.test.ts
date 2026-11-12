// A escrita da Personalização (P9b) pelos serviços verdadeiros (`definirCorCategoria`,
// `definirIconeCategoria`, `atualizarConfig`), com só o ponto de escrita simulado: a terceira perna
// da prova de paridade (as outras duas são a web e a app nativa, que leem os MESMOS casos de
// `testes/casosPersonalizacao.ts`). A cor, o ícone, as notificações e o destaque passam por
// `montarDefinicoes` (a lógica pura) e só então vão ao serviço. O pacote esperado está escrito à
// mão em cada caso.
//
// Limite desta perna, a «lógica»: a função `aplicar` repete aqui dentro o que o código nativo faz
// (validar, calcular a lista ou o mapa a partir da configuração e chamar o serviço), por isso só
// prova `cfgService` e `montarDefinicoes`. NÃO prova o código nativo (o registo e os ecrãs): essa
// prova é a da nativa.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { ICONES_CATEGORIA } from "../constants/aparenciaCategoria";
import { canonico } from "../testes/casosParcelasEscrita";
import {
  CASOS_PERSONALIZACAO,
  contaDoCasoPersonalizacao,
  type CasoPersonalizacao,
} from "../testes/casosPersonalizacao";
import {
  MSG_VALOR_INVALIDO,
  PAGINAS_COR_BOTAO,
  montarCorCategoria,
  montarIcone,
  montarKpiDestaque,
  montarNotificacoesAtivas,
} from "../utils/dados/montarDefinicoes";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({ onValue: vi.fn(), ref: () => ({}), update: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
const snapshotHistorico = vi.hoisted(() => vi.fn());
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico }));
vi.mock("./outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub = "") => {
    pacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
    );
  },
}));

const { atualizarConfig, definirCorCategoria, definirIconeCategoria } =
  await import("./cfgService");

const UID = "u1";
const IDS_ICONES = ICONES_CATEGORIA.map((i) => i.id);

beforeEach(() => {
  pacotes.length = 0;
  snapshotHistorico.mockClear();
});

/** O que a nativa faz depois de a pessoa tocar: valida e, se passar, grava. */
async function aplicar(c: CasoPersonalizacao): Promise<string | null> {
  const cfg = contaDoCasoPersonalizacao(c.ajuste);
  const op = c.operacao;
  switch (op.tipo) {
    case "corVeiculo":
    case "corBotao": {
      const nome = op.tipo === "corVeiculo" ? "Veículo" : op.nome;
      if (!PAGINAS_COR_BOTAO.some((p) => p === nome)) return MSG_VALOR_INVALIDO;
      const r = montarCorCategoria(op.valor);
      if (!r.ok) return r.erro;
      await definirCorCategoria(UID, nome, r.valor);
      return null;
    }
    case "iconeVeiculo": {
      const r = montarIcone(op.valor, IDS_ICONES);
      if (!r.ok) return r.erro;
      await definirIconeCategoria(UID, "Veículo", r.valor);
      return null;
    }
    case "notificacao": {
      const r = montarNotificacoesAtivas(cfg.notificacoesAtivas, op.alvo);
      if (!r.ok) return r.erro;
      await atualizarConfig(UID, { notificacoesAtivas: r.valor });
      return null;
    }
    case "destaque": {
      const r = montarKpiDestaque(cfg.kpiDestaque, op.pagina, op.chave);
      if (!r.ok) return r.erro;
      await atualizarConfig(UID, { kpiDestaque: r.valor });
      return null;
    }
  }
}

describe("a escrita da Personalização dá o pacote esperado, escrito à mão, em cada caso", () => {
  test.each(CASOS_PERSONALIZACAO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const recusa = await aplicar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      expect(snapshotHistorico).not.toHaveBeenCalled();
      return;
    }
    expect(recusa).toBeNull();
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // Um valor absoluto de uma folha, ou a lista e o mapa inteiros: nunca a `cfg` inteira.
    expect(Object.keys(pacotes[0])).toHaveLength(1);
    // Cor e ícone deixam UM ponto de desfazer; notificações e destaque nenhum (como a web).
    expect(snapshotHistorico).toHaveBeenCalledTimes(c.esperado.desfazer ? 1 : 0);
  });
});
