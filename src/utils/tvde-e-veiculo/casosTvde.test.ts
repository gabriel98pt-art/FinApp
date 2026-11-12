// Paridade do ecrã TVDE, lado da lógica: as funções de `textosTvde.ts` que a app nativa desenha
// dão, byte a byte, os textos escritos à mão em `testes/casosTvde.ts`. A web
// (`pages/TvdeParidade.test.tsx`) e a app nativa (`movel/ecras/EcraTvde.test.tsx`) leem os mesmos
// casos.
import { describe, expect, test } from "vitest";
import {
  CASOS_DISCRETO_TVDE,
  CASOS_TVDE,
  COLUNAS_MESES,
  COLUNAS_PERIODOS,
  HOJE_TVDE,
  INSTITUICOES_TVDE,
  TEXTOS_TVDE,
  cfgContaTvde,
  type CasoTvde,
} from "../../testes/casosTvde";
import {
  FORMATADORES_TVDE,
  destaqueDoTvde,
  extrasDoTvde,
  hojeComoData,
  kpisDoTvde,
  linhasDasSemanas,
  linhasDosMeses,
  linhasDosPeriodos,
  type Formatadores,
} from "./textosTvde";

const DISCRETO: Formatadores = { ver: () => "••••", ler: () => "valor oculto" };

function conferir(c: CasoTvde, f: Formatadores) {
  const hoje = hojeComoData(c.hoje ?? HOJE_TVDE);
  const mes = c.mes ?? "2026-07";

  const d = destaqueDoTvde(c.dados, hoje, f);
  expect(d && { rotulo: d.rotulo, valor: d.valor, chips: d.chips }).toEqual(c.destaque);

  expect(kpisDoTvde(c.dados, f.ver).map((k) => ({ rotulo: k.rotulo, valor: k.valor }))).toEqual(
    c.kpis,
  );

  if (c.semanas) {
    const r = linhasDasSemanas({ dados: c.dados, hoje, formatadores: f, visiveis: 15 });
    const bruto = (l: (typeof r.linhas)[number]) => ({
      nome: l.nome,
      ...(l.teste ? { teste: true } : {}),
      detalhe: l.detalhe,
      valor: l.valor,
    });
    expect(r.linhas.map(bruto)).toEqual(c.semanas);
    expect(r.vazio).toBeNull();
    if (c.semanasDepoisDeVerMais) {
      expect(r.total).toBe(c.totalSemanas);
      const mais = linhasDasSemanas({ dados: c.dados, hoje, formatadores: f, visiveis: 30 });
      expect(mais.linhas.map(bruto)).toEqual(c.semanasDepoisDeVerMais);
    }
  }
  if (c.semanasVazio) {
    const r = linhasDasSemanas({ dados: c.dados, hoje, formatadores: f, visiveis: 15 });
    expect(r.linhas).toEqual([]);
    expect(r.vazio).toEqual(c.semanasVazio);
  }

  if (c.meses) {
    const linhas = linhasDosMeses(c.dados, f, mes);
    expect(
      linhas.map((l) => ({
        nome: l.nome,
        ...(l.destacada ? { destacada: true } : {}),
        valores: l.colunas.map((x) => x.valor),
      })),
    ).toEqual(c.meses);
    for (const l of linhas) expect(l.colunas.map((x) => x.rotulo)).toEqual([...COLUNAS_MESES]);
  }
  if (c.periodos) {
    const linhas = linhasDosPeriodos(c.dados, f);
    expect(linhas.map((l) => ({ nome: l.nome, valores: l.colunas.map((x) => x.valor) }))).toEqual(
      c.periodos,
    );
    for (const l of linhas) expect(l.colunas.map((x) => x.rotulo)).toEqual([...COLUNAS_PERIODOS]);
  }

  if (c.extras) {
    const e = extrasDoTvde({
      dados: c.dados,
      cfgConta: {
        contasCartoes: c.cfgConta?.contasCartoes ?? cfgContaTvde.contasCartoes,
        instituicoes: c.cfgConta?.instituicoes ?? cfgContaTvde.instituicoes,
      },
      formatadores: f,
    });
    const esperada = c.extras.conta;
    if ("aviso" in esperada) {
      expect(e.conta.aviso).toBe(esperada.aviso);
      expect(e.conta.valor).toBeUndefined();
    } else {
      expect(e.conta.valor).toBe(esperada.valor);
      expect(e.conta.aviso).toBeUndefined();
    }
    expect(e.fonte.valor).toBe(c.extras.fonte);
    expect(e.segSocial.itens.map((i) => [i.nome, i.valor])).toEqual(c.extras.segSocial);
    expect(e.despesas.itens.map((i) => [i.nome, i.valor])).toEqual(c.extras.despesas);
    expect([e.conta.titulo, e.fonte.titulo, e.segSocial.titulo, e.despesas.titulo]).toEqual([
      ...TEXTOS_TVDE.titulosExtras,
    ]);
    expect([e.conta.nota, e.fonte.nota, e.segSocial.nota, e.despesas.nota]).toEqual([
      ...TEXTOS_TVDE.notasExtras,
    ]);
  }
}

describe("o TVDE dá o destaque, os quadros e as listas escritos à mão", () => {
  test.each(CASOS_TVDE.map((c) => [c.nome, c] as const))("%s", (_nome, c) =>
    conferir(c, FORMATADORES_TVDE),
  );

  test("o modo discreto esconde todos os euros e deixa horas, viagens, datas e o «—»", () => {
    for (const c of CASOS_DISCRETO_TVDE) conferir(c, DISCRETO);
  });

  test("a conta cobre o que a prova de paridade promete", () => {
    expect(new Set(CASOS_TVDE.map((c) => c.aba))).toEqual(
      new Set(["semanas", "meses", "periodos", "extras"]),
    );
    // Três semanas em destaque diferentes, a mudança de hora e a conta vazia.
    expect(CASOS_TVDE.filter((c) => c.nome.startsWith("semana em destaque")).length).toBe(3);
    expect(CASOS_TVDE.filter((c) => c.nome.startsWith("mudança de hora")).length).toBe(2);
    expect(CASOS_TVDE.filter((c) => c.nome.startsWith("conta vazia")).length).toBe(3);
    expect(CASOS_TVDE.filter((c) => c.nome.startsWith("frações")).length).toBe(5);
    expect(CASOS_DISCRETO_TVDE.length).toBeGreaterThanOrEqual(2);
  });

  test("os nomes atuais das contas dependem das instituições (o id nunca é o nome)", () => {
    expect(INSTITUICOES_TVDE.flatMap((i) => i.metodos.map((m) => m.id))).toEqual([
      "conta-azul",
      "cartao-verde",
      "conta-verde",
    ]);
  });
});
