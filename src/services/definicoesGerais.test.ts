// A escrita das Definições gerais (P9a) pelo serviço verdadeiro (`atualizarConfig`), com só o ponto
// de escrita simulado: a terceira perna da prova de paridade (as outras duas são a web e a app
// nativa, que leem os MESMOS casos de `testes/casosDefinicoesGerais.ts`). Os interruptores gravam o
// contrário do valor lido na configuração; as escolhas passam por `montarDefinicoes` (a lógica
// pura) e só então vão ao serviço. O pacote esperado está escrito à mão em cada caso.
//
// Limite desta perna, a «lógica»: a função `aplicar` repete aqui dentro o `!cfg.x` dos
// interruptores e a validação, por isso só prova `cfgService` (`atualizarConfig`) e
// `montarDefinicoes`. NÃO prova o código nativo (o registo e o ecrã): essa prova é a da nativa.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { canonico } from "../testes/casosParcelasEscrita";
import {
  CASOS_DEFINICOES_GERAIS,
  contaDoCasoDefinicoes,
  VALORES_NUNCA_OFERECIDOS,
  type CasoDefinicoes,
} from "../testes/casosDefinicoesGerais";
import {
  MSG_VALOR_INVALIDO,
  montarInicioSemana,
  montarMoeda,
  montarTipoVeiculo,
} from "../utils/dados/montarDefinicoes";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({ onValue: vi.fn(), ref: () => ({}), update: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: vi.fn() }));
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

const { atualizarConfig } = await import("./cfgService");

const UID = "u1";

beforeEach(() => {
  pacotes.length = 0;
});

/** O que a nativa faz depois de a pessoa tocar: valida e, se passar, grava o valor absoluto. */
async function aplicar(c: CasoDefinicoes): Promise<string | null> {
  const cfg = contaDoCasoDefinicoes(c.ajuste);
  const op = c.operacao;
  switch (op.tipo) {
    case "tvde":
      await atualizarConfig(UID, { showTvde: !cfg.showTvde });
      return null;
    case "discreto":
      await atualizarConfig(UID, { modoDiscreto: !cfg.modoDiscreto });
      return null;
    case "moduloVeiculo":
      await atualizarConfig(UID, { showVeiculo: !cfg.showVeiculo });
      return null;
    case "tipoVeiculo": {
      const r = montarTipoVeiculo(op.valor);
      if (!r.ok) return r.erro;
      if (r.valor !== cfg.tipoVeiculo) await atualizarConfig(UID, { tipoVeiculo: r.valor });
      return null;
    }
    case "moeda": {
      const r = montarMoeda(op.valor);
      if (!r.ok) return r.erro;
      await atualizarConfig(UID, { currency: r.valor });
      return null;
    }
    case "inicioSemana": {
      const r = montarInicioSemana(op.valor);
      if (!r.ok) return r.erro;
      await atualizarConfig(UID, { diaInicioSemana: r.valor });
      return null;
    }
    case "tema":
      // Só do aparelho: não há nada a gravar na conta.
      return null;
  }
}

describe("a escrita das Definições gerais dá o pacote esperado, escrito à mão, em cada caso", () => {
  test.each(CASOS_DEFINICOES_GERAIS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const recusa = await aplicar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      return;
    }
    expect(recusa).toBeNull();
    if ("semPacote" in c.esperado) {
      expect(pacotes).toEqual([]);
      return;
    }
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // Um valor absoluto, nunca a `cfg` inteira.
    expect(Object.keys(pacotes[0])).toHaveLength(1);
  });
});

describe("valores que o Seletor nunca oferece recusam-se na lógica", () => {
  test.each(VALORES_NUNCA_OFERECIDOS.moeda.map((v) => [v] as const))("moeda %j", (v) => {
    expect(montarMoeda(v)).toEqual({ ok: false, erro: MSG_VALOR_INVALIDO });
  });
  test.each(VALORES_NUNCA_OFERECIDOS.inicioSemana.map((v) => [v] as const))(
    "início da semana %j",
    (v) => {
      expect(montarInicioSemana(v)).toEqual({ ok: false, erro: MSG_VALOR_INVALIDO });
    },
  );
  test.each(VALORES_NUNCA_OFERECIDOS.tipoVeiculo.map((v) => [v] as const))(
    "tipo de veículo %j",
    (v) => {
      expect(montarTipoVeiculo(v)).toEqual({ ok: false, erro: MSG_VALOR_INVALIDO });
    },
  );
});
