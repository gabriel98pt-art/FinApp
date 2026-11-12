// Paridade do Copiloto local, lado da lógica: `contextoDoCopiloto` + `responderLocal` dão, byte a
// byte, a string escrita à mão em `testes/casosCopiloto.ts`, e `partirNegrito` dá os segmentos
// escritos à mão. A web (`components/CopilotoParidade.test.tsx`) e a app nativa
// (`movel/ecras/FolhaCopiloto.test.tsx`) leem os mesmos casos.
import { describe, expect, test } from "vitest";
import {
  CASOS_COPILOTO,
  dadosDoCaso,
  HOJE_COPILOTO,
  RESPOSTA_DESCONHECIDA,
} from "../../testes/casosCopiloto";
import { RESPOSTA_PADRAO } from "./copiloto";
import { partirNegrito } from "./partirNegrito";
import { contextoDoCopiloto, responderLocal, SUGESTOES_COPILOTO } from "./respostaLocal";

function responder(c: (typeof CASOS_COPILOTO)[number]) {
  const dados = dadosDoCaso(c.conta);
  if (c.copiloto) dados.cfg = { ...dados.cfg, copiloto: c.copiloto };
  const ctx = contextoDoCopiloto(dados, c.mesVisivel ?? "2026-07", HOJE_COPILOTO, c.variante ?? 0);
  return responderLocal(c.pergunta, ctx);
}

describe("o Copiloto local dá as respostas escritas à mão", () => {
  test.each(CASOS_COPILOTO.map((c) => [c.nome, c] as const))("%s", (_nome, c) => {
    const r = responder(c);
    expect(r.resposta).toBe(c.resposta);
    expect(r.acao).toEqual(c.acao ?? null);
    expect(partirNegrito(r.resposta)).toEqual(c.segmentos);
    // Os segmentos escritos à mão também saem da string escrita à mão.
    expect(partirNegrito(c.resposta)).toEqual(c.segmentos);
  });

  test("há cerca de 15 casos, com as 5 sugestões e uma pergunta desconhecida", () => {
    expect(CASOS_COPILOTO.length).toBeGreaterThanOrEqual(15);
    for (const s of SUGESTOES_COPILOTO) {
      expect(CASOS_COPILOTO.some((c) => c.pergunta === s)).toBe(true);
    }
    expect(RESPOSTA_DESCONHECIDA).toBe(RESPOSTA_PADRAO);
  });
});

describe("contextoDoCopiloto", () => {
  test("tira os ajustes e os pagamentos de fatura dos totais e deriva o mês e o dia de hoje", () => {
    const ctx = contextoDoCopiloto(dadosDoCaso("base"), "2026-06", "2026-07-15", 3);
    expect(ctx.receitas.some((r) => r.origem === "recon")).toBe(false);
    expect(ctx.despesas.some((d) => d.origem === "fat")).toBe(false);
    expect(ctx).toMatchObject({
      mesReal: "2026-07",
      mesVisivel: "2026-06",
      diaDeHoje: 15,
      variante: 3,
    });
  });
});

describe("responderLocal", () => {
  test("a ação só vem com a resposta do plano", () => {
    const plano = CASOS_COPILOTO.find((c) => c.acao)!;
    expect(responder(plano).acao).toEqual(plano.acao);
    // As outras respostas, mesmo sobre a conta do plano, não trazem ação.
    const saldo = { ...plano, pergunta: "qual meu saldo?" };
    expect(responder(saldo).acao).toBeNull();
  });

  test("uma pergunta vazia ou desconhecida dá a resposta padrão, sem ação", () => {
    for (const pergunta of ["", "   ", "xyzzy"]) {
      const r = responder({ ...CASOS_COPILOTO[0], pergunta });
      expect(r).toEqual({ resposta: RESPOSTA_PADRAO, acao: null });
    }
  });
});
