// Registar a receita da semana TVDE nas finanças e desfazer o lançamento (P8f, dinheiro) pela
// lógica pura (`receitaParaLancar`) e pelo serviço verdadeiro, com só o ponto de escrita simulado: a
// terceira perna da prova de paridade (as outras duas são a web e a app nativa, que leem os MESMOS
// casos de `testes/casosTvdeLancamento.ts`). O pacote esperado está escrito à mão em cada caso.
// Fixa que a escrita é UMA só, direta na raiz da conta (`update`), NUNCA pela caixa de saída
// (`gravarPatch`), e que a rede se pede ANTES do ponto de desfazer e da escrita.

import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  CASOS_TVDE_LANCAMENTO,
  HOJE_TVDE_LANCAMENTO,
  cfgContaTvdeLancamento,
  contaTvdeLancamento,
  type CasoTvdeLancamento,
} from "../testes/casosTvdeLancamento";
import { canonico } from "../testes/casosParcelasEscrita";
import { receitaParaLancar } from "../utils/tvde-e-veiculo/montarSemanaTvde";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
const ordem: string[] = [];
const escritas: { caminho: string; patch: Record<string, unknown> }[] = [];
const viaCaixa: unknown[] = [];
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: `ID_${++contador}` }),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  update: async (r: { caminho: string }, patch: Record<string, unknown>) => {
    ordem.push("update");
    escritas.push({ caminho: r.caminho, patch });
  },
}));
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => ordem.push("ponto") }));
vi.mock("./outbox", () => ({
  exigirRede: async () => {
    ordem.push("rede");
  },
  // Nada disto pode ir pela caixa: se for, o teste vê-o.
  gravarPatch: async (...args: unknown[]) => {
    viaCaixa.push(args);
  },
  gravarValor: async (...args: unknown[]) => {
    viaCaixa.push(args);
  },
}));

const tvde = await import("./tvdeService");

const UID = "u1";

beforeEach(() => {
  contador = 0;
  ordem.length = 0;
  escritas.length = 0;
  viaCaixa.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});

/** O que a nativa faz: a lógica pura recusa o que sabe de antemão e, se passar, o serviço escreve.
 *  Devolve a recusa, ou `null`. */
async function aplicarComoNativa(c: CasoTvdeLancamento): Promise<string | null> {
  const dados = contaTvdeLancamento(c);
  const op = c.operacao;
  if (op.tipo === "desfazer") {
    await tvde.desfazerLancamentoSemana(UID, op.n, dados.lancamentos[String(op.n)]);
    return null;
  }
  const r = receitaParaLancar(dados, cfgContaTvdeLancamento(c.cfgConta).contasCartoes, op.n);
  if (!r.ok) return r.erro;
  await tvde.lancarReceitaSemana(UID, op.n, dados);
  // O valor que a pergunta mostra é o que a receita leva.
  const receita = Object.values(escritas[0].patch).find(
    (v): v is { valor: number } => typeof v === "object" && v !== null && "valor" in v,
  );
  expect(receita?.valor).toBe(r.valor);
  return null;
}

/** O serviço da web sozinho, como a página o chama (sem a lógica nova à frente). Devolve a recusa. */
async function aplicarComoWeb(c: CasoTvdeLancamento): Promise<string | null> {
  const dados = contaTvdeLancamento(c);
  const op = c.operacao;
  try {
    if (op.tipo === "registar") await tvde.lancarReceitaSemana(UID, op.n, dados);
    else await tvde.desfazerLancamentoSemana(UID, op.n, dados.lancamentos[String(op.n)]);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const verificaEscrita = () => {
  // UMA escrita, direta na raiz da conta, nada pela caixa; rede, ponto de desfazer e escrita por esta ordem.
  expect(viaCaixa).toEqual([]);
  expect(escritas).toHaveLength(1);
  expect(escritas[0].caminho).toBe(`users/${UID}/fin_v5`);
  expect(ordem).toEqual(["rede", "ponto", "update"]);
  expect(JSON.stringify(escritas[0].patch)).not.toContain("undefined");
};

describe("registar e desfazer a receita: o pacote esperado, escrito à mão, em cada caso", () => {
  test.each(CASOS_TVDE_LANCAMENTO.filter((c) => !c.entretanto).map((c) => [c.nome, c] as const))(
    "nativa: %s",
    async (_nome, c) => {
      const recusa = await aplicarComoNativa(c);
      if ("recusado" in c.esperado) {
        expect(recusa).toBe(c.esperado.recusado);
        // Recusou antes de pedir rede, de tirar o ponto de desfazer e de escrever.
        expect(escritas).toEqual([]);
        expect(ordem).toEqual([]);
        expect(viaCaixa).toEqual([]);
        return;
      }
      expect(recusa).toBeNull();
      verificaEscrita();
      expect(canonico(escritas[0].patch)).toBe(canonico(c.esperado.pacote));
    },
  );

  test.each(CASOS_TVDE_LANCAMENTO.filter((c) => !c.entretanto).map((c) => [c.nome, c] as const))(
    "serviço da web sozinho: %s",
    async (_nome, c) => {
      const recusa = await aplicarComoWeb(c);
      const esperado = c.naWeb ?? c.esperado;
      if ("recusado" in esperado) {
        expect(recusa).toBe(esperado.recusado);
        expect(escritas).toEqual([]);
        expect(viaCaixa).toEqual([]);
        return;
      }
      expect(recusa).toBeNull();
      verificaEscrita();
      expect(canonico(escritas[0].patch)).toBe(canonico(esperado.pacote));
    },
  );

  test("os casos cobrem o que a prova promete e toda diferença da web está dita", () => {
    const nomes = CASOS_TVDE_LANCAMENTO.map((c) => c.nome).join("|");
    for (const parte of [
      "receita inteira",
      "fração ,5",
      "fração ,4",
      "fonte vazia",
      "fonte «Extra»",
      "conta renomeada",
      "receita 0",
      "-0,5",
      "-1,5",
      "-12,5",
      "já está registada",
      "não existe",
      "sem conta destino",
      "já não existe na lista",
      "mudou entretanto",
      "desfazer o lançamento",
      "receita já foi apagada",
    ]) {
      expect(nomes, parte).toContain(parte);
    }
    // Toda a recusa da nativa que a web não repete diz o que a web faz, ou que a página não chega lá.
    for (const c of CASOS_TVDE_LANCAMENTO) {
      if (!("recusado" in c.esperado)) continue;
      expect(c.naWeb !== undefined || c.soNativa === true, c.nome).toBe(true);
    }
    expect(HOJE_TVDE_LANCAMENTO).toBe("2026-07-15");
  });
});
