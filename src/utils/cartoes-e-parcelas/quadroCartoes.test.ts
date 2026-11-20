import { describe, expect, test } from "vitest";
import {
  cfgCartoes,
  CASOS_CARTOES,
  despesasCartoes,
  fixasCartoes,
  HOJE_CARTOES,
  parcelasCartoes,
  receitasCartoes,
  transferenciasCartoes,
  veiculoCartoes,
} from "../../testes/casosCartoes";
import { montarDadosFatura } from "./fatura";
import type { DadosContas } from "./contas";
import { linhasDosCartoes } from "./quadroCartoes";

const dados = montarDadosFatura({
  despesas: despesasCartoes,
  despesasFixas: fixasCartoes,
  transferencias: transferenciasCartoes,
  parcelas: parcelasCartoes,
  veiculo: veiculoCartoes,
  receitas: receitasCartoes,
});
const dadosContas: DadosContas = {
  receitas: receitasCartoes,
  despesasCorrentes: despesasCartoes,
  despesasFixas: fixasCartoes,
  despesasFixasVeiculo: veiculoCartoes.despesasFixas,
  transferencias: transferenciasCartoes,
  cargas: veiculoCartoes.cargas,
  despesasVeiculo: veiculoCartoes.despesas,
  parcelas: parcelasCartoes,
};

describe("linhasDosCartoes: a conta fixa de casosCartoes, mês a mês", () => {
  for (const caso of CASOS_CARTOES) {
    test(caso.mes, () => {
      const linhas = linhasDosCartoes({
        cfg: cfgCartoes,
        dados,
        dadosContas,
        mes: caso.mes,
        hoje: HOJE_CARTOES,
      });
      expect(linhas.map((l) => l.id)).toEqual(caso.contas.map((c) => c.id));
      for (const [i, e] of caso.contas.entries()) {
        const l = linhas[i];
        expect(l.nome).toBe(e.nome);
        expect(l.tipo).toBe(e.tipo);
        expect(l.valor).toBe(e.valor);
        expect(l.estado).toBe(e.estado);
        expect(l.despesasMes).toBe(e.despesas);
        expect(l.receitasMes).toBe(e.receitas);
        expect(l.vencimentoDoMes).toBe(e.vencimento);
        expect(l.seguinteEmFormacao).toBe(caso.emFormacao);
        expect(
          l.pagamentos.map((p) => ({
            data: p.data.slice(8) + "/" + p.data.slice(5, 7),
            valor: p.valor,
          })),
        ).toEqual(e.pagamentos.map((p) => ({ data: p.data, valor: p.valor })));
        if (e.fatura === null) {
          expect(l.fatura).toBeNull();
          expect(l.faturaSeguinte).toBeNull();
        } else {
          expect(l.fatura?.devido).toBe(e.fatura.devido);
          expect(l.fatura?.pago).toBe(e.fatura.pago);
          expect(l.fatura?.restante).toBe(e.fatura.falta);
          expect(l.fatura?.overrideManual !== null).toBe(e.fatura.manual);
          expect(l.faturaSeguinte?.devido).toBe(e.fatura.seguinte);
        }
      }
    });
  }

  test("o fecho e o vencimento vêm da configuração; sem dia, nulos", () => {
    const [a, b, c, d] = linhasDosCartoes({
      cfg: cfgCartoes,
      dados,
      dadosContas,
      mes: "2026-07",
      hoje: HOJE_CARTOES,
    });
    expect([a.diaFecho, a.diaVencimento]).toEqual([10, 25]);
    expect([b.diaFecho, b.diaVencimento]).toEqual([null, 8]);
    expect([c.diaFecho, c.diaVencimento]).toEqual([null, 20]);
    expect([d.diaFecho, d.diaVencimento]).toEqual([null, null]);
  });

  test("a fatura seguinte só está em formação do mês de hoje em diante", () => {
    const de = (mes: string) =>
      linhasDosCartoes({ cfg: cfgCartoes, dados, dadosContas, mes, hoje: HOJE_CARTOES })[0]
        .seguinteEmFormacao;
    expect([de("2026-06"), de("2026-07"), de("2026-08")]).toEqual([false, true, true]);
  });

  test("sem contas, não há linhas", () => {
    expect(
      linhasDosCartoes({
        cfg: { ...cfgCartoes, contasCartoes: [] },
        dados,
        dadosContas,
        mes: "2026-07",
        hoje: HOJE_CARTOES,
      }),
    ).toEqual([]);
  });
  // Amex C (id "Amex C"), julho: fatura de 8000 (a compra de 80,00 de junho).
  const linhaC = (faturasPagas: object, faturaManual?: object) =>
    linhasDosCartoes({
      cfg: {
        ...cfgCartoes,
        faturasPagas: { "Amex C": { "2026-07": faturasPagas } } as never,
        ...(faturaManual ? { faturaManual: faturaManual as never } : {}),
      },
      dados,
      dadosContas,
      mes: "2026-07",
      hoje: HOJE_CARTOES,
    }).find((l) => l.id === "Amex C")!;

  test("pagamento maior que o devido: Pago, falta 0 e o pago fica como foi", () => {
    // 5000 + 3000 + 2500 = 10500 pago para 8000 devido.
    const l = linhaC({
      pagamentos: [
        { id: "a", data: "2026-07-05", valor: 5000, de: "Conta D" },
        { id: "b", data: "2026-07-12", valor: 3000, de: "Conta D" },
        { id: "c", data: "2026-07-13", valor: 2500, de: "Conta D" },
      ],
    });
    expect([l.fatura?.devido, l.fatura?.pago, l.fatura?.restante]).toEqual([8000, 10500, 0]);
    // A fatura de julho (o mês de hoje) está paga: a lista passa à de agosto, e só a de agosto.
    expect(l.estado).toBe("Pago");
    expect(l.listaNaSeguinte).toBe(true);
    expect(l.valor).toBe(l.faturaSeguinte?.restante);
    expect(l.estadoNaLista).not.toBe("Pago");
  });

  test("fatura paga de um mês que não é o de hoje: a lista não avança", () => {
    const l = linhasDosCartoes({
      cfg: {
        ...cfgCartoes,
        faturasPagas: {
          "Amex C": {
            "2026-06": { pagamentos: [{ id: "a", data: "2026-06-05", valor: 99999999 }] },
          },
        } as never,
      },
      dados,
      dadosContas,
      mes: "2026-06",
      hoje: HOJE_CARTOES,
    }).find((x) => x.id === "Amex C")!;
    expect(l.listaNaSeguinte).toBe(false);
  });

  test("devido negativo: A pagar sem nada em falta (como a web)", () => {
    const l = linhaC({ pagamentos: [] }, { "Amex C": { "2026-07": -2000 } });
    expect([l.fatura?.devido, l.fatura?.pago, l.fatura?.restante]).toEqual([-2000, 0, 0]);
    expect([l.estado, l.valor]).toEqual(["A pagar", 0]);
  });

  test("pagamento do formato antigo sem data: data vazia, valor em cêntimos", () => {
    const l = linhaC({ payments: [{ val: 50, from: "Conta D" }] });
    expect(l.pagamentos).toEqual([{ id: "legado-0", data: "", valor: 5000, de: "Conta D" }]);
    expect([l.estado, l.valor]).toEqual(["Parcial", 3000]);
  });
});
