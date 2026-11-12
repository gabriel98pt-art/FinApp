// Paridade do ecrã Veículo, lado da lógica: `kpisDoVeiculo` e `linhasDoVeiculo` (as funções de
// `textosVeiculo.ts` que a app nativa desenha) dão, byte a byte, os quadros e as linhas escritos à
// mão em `testes/casosVeiculo.ts`. A web (`pages/VeiculoParidade.test.tsx`) e a app nativa
// (`movel/ecras/EcraVeiculo.test.tsx`) leem os mesmos casos.
import { describe, expect, test } from "vitest";
import {
  CASOS_DISCRETO,
  CASOS_VEICULO,
  CONTA_VEICULO,
  CONTA_VEICULO_VAZIA,
  HOJE_VEICULO,
  cfgVeiculo,
  type CasoVeiculo,
} from "../../testes/casosVeiculo";
import { indiceDaSemana, semanasDoMes } from "../datas-e-semanas/semanas";
import { formatMoney } from "../dinheiro/money";
import { mesDe } from "../lancamentos/calculos";
import {
  kpisDoVeiculo,
  linhasDoVeiculo,
  notaDoTipoVeiculo,
  vazioParaLeitura,
} from "./textosVeiculo";

/** O dinheiro como a web o escreve; o modo discreto troca-o por `••••`. */
function formatadores(discreto: boolean) {
  const ver = (c: number) => (discreto ? "••••" : formatMoney(c, "EUR"));
  const ler = (c: number) => (discreto ? "valor oculto" : formatMoney(c, "EUR"));
  return { ver, ler };
}

function calcular(c: CasoVeiculo, discreto = false) {
  const dados = c.conta === "vazia" ? CONTA_VEICULO_VAZIA : CONTA_VEICULO;
  const cfg = { ...cfgVeiculo, ...c.cfg };
  const semanas = semanasDoMes(c.mes, cfg.diaInicioSemana);
  const idx = indiceDaSemana(semanas, HOJE_VEICULO) - (c.semanasParaTras ?? 0);
  const visao = c.visao ?? "mes";
  const semana = visao === "semana" ? semanas[idx] : undefined;
  const f = formatadores(discreto);
  const kpis = kpisDoVeiculo({
    dados,
    mes: c.mes,
    mesReal: mesDe(HOJE_VEICULO),
    hoje: HOJE_VEICULO,
    formatar: f.ver,
    // O segundo quadro só acompanha a semana na aba Abastecimentos.
    semana: c.aba === "cargas" ? semana : undefined,
  });
  const { linhas, vazio } = linhasDoVeiculo({
    aba: c.aba,
    dados,
    mes: c.mes,
    mesReal: mesDe(HOJE_VEICULO),
    hoje: HOJE_VEICULO,
    visao,
    semana,
    formatadores: f,
  });
  return { kpis, linhas, vazio, semana, cfg };
}

function conferir(c: CasoVeiculo, discreto = false) {
  const r = calcular(c, discreto);
  expect(r.kpis.map((k) => ({ rotulo: k.rotulo, valor: k.valor, sub: k.sub }))).toEqual(
    c.kpis.map((k) => ({ rotulo: k.rotulo, valor: k.valor, sub: k.sub })),
  );
  expect(
    r.linhas.map((l) => ({
      nome: l.nome,
      detalhe: l.detalhe,
      valor: l.valor,
      selo: l.paga === undefined ? undefined : l.paga ? "Pago" : "A pagar",
    })),
  ).toEqual(
    c.linhas.map((l) => ({ nome: l.nome, detalhe: l.detalhe, valor: l.valor, selo: l.selo })),
  );
  // Só se diz «vazio» quando não há linhas.
  if (c.vazio) {
    expect(r.vazio).toEqual(c.vazio);
    // O que a app nativa diz (só leitura): igual, menos as duas frases da web que mandam usar botões.
    expect(vazioParaLeitura(r.vazio)).toEqual(c.vazioNativa ?? c.vazio);
  }
  if (c.nota) expect(notaDoTipoVeiculo(r.cfg.tipoVeiculo)).toBe(c.nota);
}

describe("o Veículo dá os quadros e as linhas escritos à mão", () => {
  test.each(CASOS_VEICULO.map((c) => [c.nome, c] as const))("%s", (_nome, c) => conferir(c));

  test("o modo discreto esconde os euros e deixa km, kWh, litros e datas à vista", () => {
    for (const c of CASOS_DISCRETO) conferir(c, true);
  });

  test("a conta cobre o que a prova de paridade promete", () => {
    expect(CASOS_VEICULO.length).toBeGreaterThanOrEqual(20);
    const abas = new Set(CASOS_VEICULO.map((c) => c.aba));
    expect([...abas].sort()).toEqual(["cargas", "despesas", "fixas", "km", "resumo"]);
    expect(new Set(CASOS_VEICULO.map((c) => c.mes))).toEqual(
      new Set(["2026-06", "2026-07", "2026-08"]),
    );
  });
});

describe("a leitura do intervalo da semana", () => {
  test("o rótulo da semana do caso é o que o seletor mostra", () => {
    for (const c of [...CASOS_VEICULO].filter((x) => x.semana)) {
      const r = calcular(c);
      const s = r.semana!;
      const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
      expect(`${ddmm(s.inicio)} – ${ddmm(s.fim)}`).toBe(c.semana);
    }
  });
});
