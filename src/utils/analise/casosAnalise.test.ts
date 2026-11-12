// Paridade da Análise, nível da lógica: `analisarMes` e os textos (`textosAnalise`) sobre a conta
// fictícia de `testes/casosAnalise.ts`, comparados com os valores escritos à mão. A página da web
// (`pages/AnaliseParidade.test.tsx`) e a app nativa (`movel/ecras/EcraAnalise.test.tsx`) leem os
// mesmos casos.

import { describe, expect, test } from "vitest";
import {
  CASOS_ANALISE,
  CONTAS_ANALISE,
  HOJE_ANALISE,
  type CasoAnalise,
} from "../../testes/casosAnalise";
import { formatMoneyInteiro, formatMoneySinal } from "../dinheiro/money";
import { caminhoSuave, pontosDaSerie, tetoDaEscala } from "./graficos";
import { analisarMes } from "./analise";
import {
  alturasDasBarrasDeSemana,
  alturasDasMiniBarras,
  apoioDasCategorias,
  apoioDasLinhas,
  apoioDasSemanas,
  fraseDaTaxa,
  leituraDoAnel,
  leituraDoChip,
  notaDaMediaDaTaxa,
  resumoDasBarrasDeSemana,
  resumoDoGraficoDeLinhas,
  rotulosDoEixo,
  subDaComparacao,
  subDoMaiorGasto,
  textoDoAnel,
  textoDoChip,
  textoVisivelDoChip,
  tituloVsMedia,
} from "./textosAnalise";

const inteiro = (c: number) => formatMoneyInteiro(c, "EUR");
const exato = (c: number) => formatMoneySinal(c, "EUR");
const MES_REAL = HOJE_ANALISE.slice(0, 7);

function analisar(c: CasoAnalise) {
  const conta = CONTAS_ANALISE[c.conta];
  return analisarMes(
    {
      receitas: conta.receitas,
      despesasCorrentes: conta.despesas,
      despesasFixas: conta.fixas,
      parcelas: conta.parcelas,
      transferencias: conta.transferencias,
      veiculo: conta.veiculo,
    },
    { diaInicioSemana: c.diaInicioSemana },
    c.mes,
    MES_REAL,
    HOJE_ANALISE,
    c.periodo,
  );
}

describe("Análise: a lógica dá os números escritos à mão", () => {
  for (const c of CASOS_ANALISE) {
    describe(c.nome, () => {
      const a = analisar(c);

      test("vazio, meses, taxa e meses na média", () => {
        expect(a.vazio).toBe(c.vazio);
        expect(a.meses).toEqual(c.meses);
        expect(a.taxa).toEqual(c.taxa);
        expect(a.mesesNaMedia).toBe(c.mesesNaMedia);
      });

      test("o mês do ecrã vs a média", () => {
        if (c.vsMedia === undefined) return;
        if (c.vsMedia === null) {
          expect(a.mesesNaMedia).toBe(0);
          return;
        }
        for (const k of ["despesas", "receitas", "sobra"] as const) {
          const e = c.vsMedia[k];
          expect(a.vsMedia[k]).toEqual({
            atual: e.atual,
            media: e.media,
            pct: e.pct,
            euros: e.euros,
            sentido: e.sentido,
            pior: e.pior,
          });
          // Os textos do ecrã (a mesma lista que a web e a app nativa desenham).
          const texto = textoDoChip(a.vsMedia[k], inteiro);
          expect(subDaComparacao(a.vsMedia[k], inteiro)).toBe(e.sub);
          expect(inteiro(a.vsMedia[k].atual)).toBe(e.valor);
          const v = a.vsMedia[k];
          if (v.sentido === null) {
            expect(e.chip).toBeNull();
          } else {
            expect(textoVisivelDoChip(v.sentido, texto)).toBe(e.chip);
            expect(leituraDoChip(v.sentido, texto, v.pior)).toBe(e.leitura);
          }
        }
      });

      test("as semanas", () => {
        expect(a.semanas).toEqual(c.semanas);
      });

      test("as categorias e os maiores gastos", () => {
        if (c.categorias) {
          expect(
            a.categorias.map(({ categoria, atual, serie, pct, euros, sentido, pior }) => ({
              categoria,
              atual,
              serie,
              pct,
              euros,
              sentido,
              pior,
            })),
          ).toEqual(
            c.categorias.map(({ categoria, atual, serie, pct, euros, sentido, pior }) => ({
              categoria,
              atual,
              serie,
              pct,
              euros,
              sentido,
              pior,
            })),
          );
          for (const [i, e] of c.categorias.entries()) {
            const v = a.categorias[i];
            expect(exato(v.atual)).toBe(e.sub);
            if (v.sentido === null) {
              expect(e.chip).toBeNull();
            } else {
              const texto = textoDoChip(v, inteiro);
              expect(textoVisivelDoChip(v.sentido, texto)).toBe(e.chip);
              expect(leituraDoChip(v.sentido, texto, v.pior)).toBe(e.leitura);
            }
          }
        }
        if (c.maioresGastos) {
          expect(a.maioresGastos).toEqual(
            c.maioresGastos.map(({ chave, titulo, data, categoria, valor }) => ({
              chave,
              titulo,
              data,
              categoria,
              valor,
            })),
          );
          for (const [i, e] of c.maioresGastos.entries()) {
            expect(subDoMaiorGasto(a.maioresGastos[i])).toBe(e.sub);
            expect(exato(a.maioresGastos[i].valor)).toBe(e.valorTexto);
          }
        }
      });

      test("os textos da taxa, do gráfico e das semanas", () => {
        if (c.vazio) return;
        const t = a.taxa;
        const frase = fraseDaTaxa(t, inteiro);
        expect(c.textos.includes(frase) || c.textos.includes("Sem receitas neste mês")).toBe(true);
        if (t.media !== null) {
          expect(c.textos).toContain(notaDaMediaDaTaxa(t.media, a.meses.length));
        }
        expect(c.textos).toContain(textoDoAnel(t.atual));
        expect(c.leituras).toContain(leituraDoAnel(t.atual));
        if (a.meses.length >= 2) {
          expect(c.leituras).toContain(resumoDoGraficoDeLinhas(a.meses, inteiro));
          expect(c.textos).toContain(apoioDasLinhas(a.meses.length));
        }
        expect(c.leituras).toContain(resumoDasBarrasDeSemana(a.semanas.barras, inteiro));
        const apoio = apoioDasSemanas(a.semanas.media, inteiro);
        if (apoio) expect(c.textos).toContain(apoio);
        if (a.categorias.length > 0) {
          expect(c.textos).toContain(apoioDasCategorias(a.meses.length));
        }
        if (a.mesesNaMedia > 0) expect(c.textos).toContain(tituloVsMedia(c.mes));
      });

      if (c.eixo) {
        test("os rótulos do eixo dos meses", () => {
          expect(rotulosDoEixo(a.meses).map((r) => r.rotulo)).toEqual(c.eixo);
          // Acaba sempre no último mês.
          expect(rotulosDoEixo(a.meses).at(-1)?.posicao).toBe(1);
        });
      }

      if (c.pontos) {
        test("os pontos do gráfico de linhas", () => {
          const receitas = a.meses.map((m) => m.receitas);
          const despesas = a.meses.map((m) => m.despesas);
          const teto = tetoDaEscala(receitas, despesas);
          for (const [nome, valores] of [
            ["receitas", receitas],
            ["despesas", despesas],
          ] as const) {
            const pontos = pontosDaSerie(valores, teto, 326, 110);
            const esperados = c.pontos?.[nome] ?? [];
            expect(pontos).toHaveLength(esperados.length);
            for (const [i, p] of pontos.entries()) {
              expect(p.x).toBeCloseTo(esperados[i].x, 1);
              expect(p.y).toBeCloseTo(esperados[i].y, 1);
            }
            // A curva começa no primeiro ponto.
            expect(
              caminhoSuave(pontos).startsWith(
                `M${pontos[0].x} ${Math.round(pontos[0].y * 100) / 100}`,
              ),
            ).toBe(true);
          }
        });
      }

      if (c.alturasSemanas) {
        test("as alturas das barras", () => {
          const alturas = alturasDasBarrasDeSemana(a.semanas.barras);
          for (const [i, h] of alturas.entries()) {
            expect(h).toBeCloseTo((c.alturasSemanas ?? [])[i], 2);
          }
        });
      }

      if (c.alturasMini) {
        test("as alturas das mini-barras", () => {
          for (const [categoria, esperadas] of Object.entries(c.alturasMini ?? {})) {
            const linha = a.categorias.find((x) => x.categoria === categoria);
            const alturas = alturasDasMiniBarras(linha?.serie ?? []);
            expect(alturas).toHaveLength(esperadas.length);
            for (const [i, h] of alturas.entries()) expect(h).toBeCloseTo(esperadas[i], 2);
          }
        });
      }
    });
  }
});
