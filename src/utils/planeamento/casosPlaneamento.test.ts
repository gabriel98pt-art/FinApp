// Paridade do Planeamento, nível da lógica: as funções de base (`statusOrcamentoMes`,
// `calcularMetaMensal`, `taxaPoupanca`, `totalFundos`, `poupancaMeses`) e os textos
// (`textosPlaneamento`) sobre a conta fictícia de `testes/casosPlaneamento.ts`, comparados com os
// valores escritos à mão. A página da web (`pages/PlanejamentoParidade.test.tsx`) e a app nativa
// (`movel/ecras/EcraPlaneamento.test.tsx`) leem os mesmos casos.

import { describe, expect, test } from "vitest";
import {
  CASOS_METAS,
  CASOS_ORCAMENTO,
  CASOS_RESUMO,
  CONTA_PLANEAMENTO as conta,
  HOJE_PLANEAMENTO,
  cfgPlaneamento,
} from "../../testes/casosPlaneamento";
import { formatMoney } from "../dinheiro/money";
import { mesesRecentes } from "../lancamentos/calculos";
import { calcularMetaMensal, poupancaMeses, taxaPoupanca, totalFundos } from "./metas";
import { statusOrcamentoMes } from "./orcamento";
import {
  TEXTO_SEM_FUNDOS,
  TEXTO_SEM_TETOS,
  avisoDoTotal,
  celulasDoResumo,
  kpisDasMetas,
  leituraDaCelula,
  kpisDoOrcamento,
  leituraDaLinhaOrcamento,
  linhaDoOrcamento,
  partesDoRodape,
  progressoDoFundo,
  resumoDoOrcamento,
  seloDaMeta,
  subDaMeta,
  textoDaProjecao,
  textoEmFalta,
  textoGastoTeto,
  tituloDaMeta,
  tituloDosFundos,
  totaisDoResumo,
} from "./textosPlaneamento";

const eur = (c: number) => formatMoney(c, "EUR");
const MES_REAL = HOJE_PLANEAMENTO.slice(0, 7);
const DIA_DE_HOJE = Number(HOJE_PLANEAMENTO.slice(8, 10));

describe("Orçamento: a lógica dá os números escritos à mão", () => {
  for (const c of CASOS_ORCAMENTO) {
    test(c.nome, () => {
      const cfg = { ...cfgPlaneamento, ...c.cfg };
      const status = statusOrcamentoMes(
        conta.despesas,
        conta.parcelas,
        cfg.orcamentos,
        c.mes,
        MES_REAL,
        HOJE_PLANEAMENTO,
      );
      const r = resumoDoOrcamento(status, cfg.orcamentoTotalMensal, c.mes);
      expect(r).toMatchObject(c.numeros);

      expect(
        kpisDoOrcamento(r, eur).map(({ rotulo, valor, sub }) => ({ rotulo, valor, sub })),
      ).toEqual(c.kpis);
      expect(avisoDoTotal(r, eur)).toBe(c.aviso);

      expect(
        status.map((s) => {
          const l = linhaDoOrcamento(s);
          return {
            categoria: s.categoria,
            valores: textoGastoTeto(s, eur),
            pct: l.pct,
            leitura: leituraDaLinhaOrcamento(s.categoria, s, eur),
            selo: l.selo,
            larguraBarra: l.larguraBarra,
            estourou: l.estourou,
          };
        }),
      ).toEqual(c.linhas);
      if (c.vazio !== null) {
        expect(status).toHaveLength(0);
        expect(TEXTO_SEM_TETOS).toBe(c.vazio);
      }
    });
  }

  test("os KPIs sem euros (percentagem, travessão, «Definir») são os que o modo discreto não esconde", () => {
    const sem = kpisDoOrcamento(resumoDoOrcamento([], undefined, "2026-07"), eur);
    expect(sem.map((k) => k.semEuros)).toEqual([true, true, true, true]);
    const com = kpisDoOrcamento(resumoDoOrcamento([], 100000, "2026-07"), eur);
    expect(com.map((k) => k.semEuros)).toEqual([false, false, true, false]);
  });

  test("um total de zero conta como não definido", () => {
    expect(resumoDoOrcamento([], 0, "2026-07")).toMatchObject({
      definido: false,
      valorPorDia: null,
    });
  });
});

describe("Metas: a lógica dá os números escritos à mão", () => {
  for (const c of CASOS_METAS) {
    test(c.nome, () => {
      const cfg = { ...cfgPlaneamento, ...c.cfg };
      const meta = calcularMetaMensal(
        conta.receitas,
        conta.despesas,
        conta.fixas,
        conta.veiculo,
        c.mes,
        MES_REAL,
        DIA_DE_HOJE,
        cfg.metaPoupanca,
        HOJE_PLANEAMENTO,
      );
      const taxa = taxaPoupanca(meta.receitas, meta.saldo);
      const fundos = totalFundos(c.fundos);
      const poupado12m = poupancaMeses(
        conta.receitas,
        conta.despesas,
        conta.fixas,
        conta.veiculo,
        mesesRecentes(12, MES_REAL),
        MES_REAL,
        HOJE_PLANEAMENTO,
      );
      expect({
        ...meta,
        taxa,
        fundosAtual: fundos.atual,
        fundosAlvo: fundos.alvo,
        poupado12m,
      }).toMatchObject(c.numeros);

      expect(
        kpisDasMetas({ meta: meta.meta, taxa, fundosAtual: fundos.atual, poupado12m }, eur).map(
          ({ rotulo, valor }) => ({ rotulo, valor }),
        ),
      ).toEqual(c.kpis);

      const selo = seloDaMeta(meta, c.mes, MES_REAL);
      expect({
        titulo: tituloDaMeta(c.mes),
        selo: selo.texto,
        icone: selo.icone,
        saldo: eur(meta.saldo),
        sub: subDaMeta(meta, eur),
        receitas: eur(meta.receitas),
        despesas: eur(meta.despesas),
        ok: selo.ok,
      }).toEqual(c.cartao);

      expect(tituloDosFundos(fundos, c.fundos.length, eur)).toBe(c.fundosTitulo);
      expect(c.fundos.length === 0).toBe(c.fundosVazio);
      if (c.fundosVazio) expect(TEXTO_SEM_FUNDOS).toBe("Ainda não há fundos");
      expect(
        c.fundos.map((f) => {
          const p = progressoDoFundo(f, HOJE_PLANEAMENTO);
          return {
            nome: f.nome,
            atual: eur(f.atual),
            alvo: `/ ${eur(f.alvo)}`,
            pct: `${p.pct}%`,
            emFalta: p.atingido ? null : textoEmFalta(p, eur),
            atingido: p.atingido,
            projecao: textoDaProjecao(p, eur),
            falta: p.falta,
            pctNumero: p.pct,
            projecaoCentimos: p.projecaoMensal,
          };
        }),
      ).toEqual(c.fundosLinhas);
    });
  }
});

describe("Resumo dos meses: a lógica dá as células e os totais escritos à mão", () => {
  for (const c of CASOS_RESUMO) {
    test(c.nome, () => {
      const celulas = celulasDoResumo(conta, c.meses, c.ate, MES_REAL, HOJE_PLANEAMENTO);
      expect(celulas.map((x) => [x.rotulo, x.texto])).toEqual(c.celulas);
      const totais = totaisDoResumo(celulas);
      expect(totais).toEqual(c.totais);
      expect(partesDoRodape(totais, eur).map((p) => `${p.rotulo} ${p.valor}`)).toEqual(c.rodape);
      expect(partesDoRodape(totais, eur)[2].tom).toBe(c.saldoNegativo ? "vermelho" : "verde");
    });
  }

  test("o tom de cada célula: futura, positiva, negativa ou neutra (a zero)", () => {
    const tons = celulasDoResumo(conta, 6, "2026-09", MES_REAL, HOJE_PLANEAMENTO).map((x) => x.tom);
    expect(tons).toEqual(["neutra", "positiva", "positiva", "positiva", "futura", "futura"]);
    expect(celulasDoResumo(conta, 1, "2026-03", MES_REAL, HOJE_PLANEAMENTO)[0].tom).toBe(
      "negativa",
    );
  });

  test("a leitura de cada célula: valor, modo discreto, sem saldo e futuro", () => {
    const l = celulasDoResumo(conta, 6, "2026-09", MES_REAL, HOJE_PLANEAMENTO);
    expect(l.map((c) => leituraDaCelula(c, false))).toEqual([
      "Abr: sem saldo",
      "Mai: +1.500,00",
      "Jun: +1.520,00",
      "Jul: +1.740,00",
      "Ago: ainda não chegou",
      "Set: ainda não chegou",
    ]);
    expect(leituraDaCelula(l[1], true)).toBe("Mai: valor oculto");
  });

  test("só as células com saldo diferente de zero, e já acontecidas, têm um valor em euros", () => {
    const tem = celulasDoResumo(conta, 6, "2026-09", MES_REAL, HOJE_PLANEAMENTO).map(
      (x) => x.temValor,
    );
    expect(tem).toEqual([false, true, true, true, false, false]);
  });
});

describe("Pormenores que os casos não apanham", () => {
  test("mês corrente no último dia já é veredicto (Atingido ou Não atingido), não «Na meta»", () => {
    expect(seloDaMeta({ fechado: true, atingiu: true }, "2026-07", "2026-07")).toEqual({
      texto: "Atingido",
      icone: "atingido",
      ok: true,
    });
  });

  test("um fundo sem prazo não tem data nem projeção", () => {
    const p = progressoDoFundo(
      { id: "x", nome: "Sem prazo", alvo: 1000, atual: 100 },
      "2026-07-15",
    );
    expect(p).toMatchObject({
      prazoCurto: null,
      projecaoMensal: null,
      falta: 900,
      atingido: false,
    });
    expect(textoEmFalta(p, eur)).toBe("Em falta: € 9,00");
  });

  test("com o prazo hoje não há projeção (0 dias), com o prazo amanhã falta tudo num mês", () => {
    const base = { id: "x", nome: "N", alvo: 1000, atual: 0 };
    expect(
      progressoDoFundo({ ...base, prazo: "2026-07-15" }, "2026-07-15").projecaoMensal,
    ).toBeNull();
    expect(progressoDoFundo({ ...base, prazo: "2026-07-16" }, "2026-07-15").projecaoMensal).toBe(
      1000,
    );
  });

  test("meses de 30 dias, arredondados para cima: 31 dias são 2 meses", () => {
    const base = { id: "x", nome: "N", alvo: 1001, atual: 0 };
    // 31 dias: 31 / 30 = 1,03 → 2 meses → 1001 / 2 = 500,5 → 501.
    expect(progressoDoFundo({ ...base, prazo: "2026-08-15" }, "2026-07-15").projecaoMensal).toBe(
      501,
    );
  });
});
