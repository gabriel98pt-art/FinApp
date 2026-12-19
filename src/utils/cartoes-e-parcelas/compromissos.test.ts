import { describe, expect, test } from "vitest";
import {
  cfgExemplo,
  despesasExemplo,
  eventosExemplo,
  fixasExemplo,
  HOJE_EXEMPLO,
  MES_EXEMPLO,
  parcelasExemplo,
  receitasExemplo,
  transferenciasExemplo,
  veiculoExemplo,
} from "../../testes/contaExemplo";
import { calcularFatura, montarDadosFatura } from "./fatura";
import {
  foraDaFatura,
  porDia,
  totalAVencer,
  vencimentosDeFaturas,
  vencimentosDeFixas,
  vencimentosDeParcelas,
} from "./vencimentos";
import {
  aPagarEsteMes,
  resumoDoCalendario,
  rotuloDoVencimento,
  vencimentosDoMes,
} from "./compromissos";

const dados = montarDadosFatura({
  despesas: despesasExemplo,
  despesasFixas: fixasExemplo,
  transferencias: transferenciasExemplo,
  parcelas: parcelasExemplo,
  veiculo: veiculoExemplo,
  receitas: receitasExemplo,
});

/** A conta tal como `pages/Calendario.tsx` a faz, escrita à parte para a conferir. */
function vencimentosComoNaWeb(ym: string) {
  const restantePorCartao = cfgExemplo.contasCartoes
    .filter((c) => cfgExemplo.tipoCartao[c] === "credit")
    .map((c) => ({
      cartao: c,
      nome: c,
      restante: calcularFatura(c, ym, dados, cfgExemplo).restante,
    }));
  const proprios = foraDaFatura(
    [...fixasExemplo, ...veiculoExemplo.despesasFixas],
    parcelasExemplo,
    cfgExemplo.tipoCartao,
  );
  return [
    ...vencimentosDeFixas(proprios.fixas, ym, MES_EXEMPLO, HOJE_EXEMPLO),
    ...vencimentosDeParcelas(
      proprios.parcelas,
      ym,
      cfgExemplo.diaVencimentoFatura,
      MES_EXEMPLO,
      HOJE_EXEMPLO,
    ),
    ...vencimentosDeFaturas(restantePorCartao, ym, cfgExemplo.diaVencimentoFatura),
  ];
}

describe("vencimentosDoMes", () => {
  test("é a mesma composição do Calendário da web", () => {
    expect(vencimentosDoMes(MES_EXEMPLO, dados, cfgExemplo, MES_EXEMPLO, HOJE_EXEMPLO)).toEqual(
      vencimentosComoNaWeb(MES_EXEMPLO),
    );
  });

  test("a renda já paga e a fixa e a parcela de cartão de crédito ficam de fora", () => {
    const v = vencimentosDoMes(MES_EXEMPLO, dados, cfgExemplo, MES_EXEMPLO, HOJE_EXEMPLO);
    const titulos = v.map((x) => x.titulo);
    expect(titulos).toContain("Ginásio");
    expect(titulos).not.toContain("Renda");
    expect(titulos).not.toContain("Streaming");
    expect(titulos).not.toContain("Sofá");
  });
});

describe("aPagarEsteMes", () => {
  test("o em atraso vem primeiro, depois o mês e os próximos dias, por ordem de data", () => {
    const r = aPagarEsteMes(dados, cfgExemplo, MES_EXEMPLO, HOJE_EXEMPLO);
    const dias = r.vencimentos.map((v) => v.dia);
    expect(dias).toEqual([...dias].sort());
    expect(r.total).toBe(totalAVencer(r.vencimentos));
    // Tudo o que o mês tem por pagar continua lá.
    for (const v of vencimentosComoNaWeb(MES_EXEMPLO)) {
      expect(r.vencimentos).toContainEqual(expect.objectContaining(v));
    }
    for (const v of r.vencimentos) expect(Boolean(v.atrasado)).toBe(v.dia < HOJE_EXEMPLO);
    expect(r.vencimentos.length).toBeGreaterThan(0);
  });
});

describe("resumoDoCalendario", () => {
  const r = resumoDoCalendario({
    mes: MES_EXEMPLO,
    eventos: eventosExemplo,
    dados,
    cfg: cfgExemplo,
    mesReal: MES_EXEMPLO,
    hoje: HOJE_EXEMPLO,
  });

  test("a pagar no mês: vencimentos mais eventos com valor", () => {
    const v = vencimentosComoNaWeb(MES_EXEMPLO);
    expect(r.vencimentos).toEqual(v);
    // Só o dentista (6000) tem valor em julho; o IRS é de agosto.
    expect(r.aPagarNoMes).toBe(totalAVencer(v) + 6000);
    expect(r.qtdNoMes).toBe(v.length + 1);
  });

  test("a janela de 7 dias parte de hoje", () => {
    expect(r.limite7).toBe("2026-07-22");
    const naJanela = vencimentosComoNaWeb(MES_EXEMPLO).filter(
      (v) => v.dia >= HOJE_EXEMPLO && v.dia <= "2026-07-22",
    );
    expect(r.aPagar7).toBe(totalAVencer(naJanela) + 6000);
    expect(r.qtd7).toBe(naJanela.length + 1);
  });

  test("próximos 7 dias: vencimentos e eventos por ordem de dia", () => {
    const datas = r.itens7.map((i) => i.data);
    expect(datas).toEqual([...datas].sort());
    expect(r.itens7.map((i) => i.titulo)).toContain("Dentista");
    expect(r.itens7.map((i) => i.titulo)).toContain("Aniversário");
  });

  test("a grelha traz os vencimentos dos meses vizinhos e os dias com evento", () => {
    const esperado = porDia([
      ...vencimentosComoNaWeb("2026-06"),
      ...vencimentosComoNaWeb(MES_EXEMPLO),
      ...vencimentosComoNaWeb("2026-08"),
    ]);
    expect([...r.vencimentosPorDia.keys()].sort()).toEqual([...esperado.keys()].sort());
    expect([...r.diasComEvento].sort()).toEqual(["2026-07-17", "2026-07-20", "2026-08-02"]);
  });

  test("outro mês: a janela de hoje continua a olhar para o mês real e o seguinte", () => {
    const agosto = resumoDoCalendario({
      mes: "2026-08",
      eventos: eventosExemplo,
      dados,
      cfg: cfgExemplo,
      mesReal: MES_EXEMPLO,
      hoje: HOJE_EXEMPLO,
    });
    expect(agosto.aPagar7).toBe(r.aPagar7);
    expect(agosto.aPagarNoMes).toBe(totalAVencer(agosto.vencimentos) + 12000);
  });
});

describe("rotuloDoVencimento", () => {
  test("hoje e amanhã ficam perto; os outros dias são «dia mês»", () => {
    expect(rotuloDoVencimento("2026-07-15", "2026-07-15")).toEqual({ texto: "hoje", perto: true });
    expect(rotuloDoVencimento("2026-07-16", "2026-07-15")).toEqual({
      texto: "amanhã",
      perto: true,
    });
    expect(rotuloDoVencimento("2026-07-30", "2026-07-15")).toEqual({
      texto: "30 jul",
      perto: false,
    });
    // Amanhã atravessa a virada do mês.
    expect(rotuloDoVencimento("2026-08-01", "2026-07-31").texto).toBe("amanhã");
  });
});
