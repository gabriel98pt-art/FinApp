import { describe, expect, test } from "vitest";
import type { Abastecimento, DadosVeiculo, DespesaFixa, DespesaVeiculo } from "../../types";
import {
  contribuicaoFixasVeiculoMes,
  dadosDespesaDaCarga,
  kwhPeloCusto,
  litrosPeloCusto,
  montarMoverCarga,
  precoKwhDoLocal,
  precoLitroDoLocal,
  totalCargasMes,
  totalDespesasVeiculoMes,
  totalVeiculoGeral,
  totalVeiculoMes,
} from "./veiculo";

function carga(extra: Partial<Abastecimento> = {}): Abastecimento {
  return {
    id: "c1",
    data: "2026-07-10",
    kwh: 40,
    precoKwh: 25,
    custo: 1000,
    local: "Casa",
    ...extra,
  };
}

/** Abastecimento a combustível (item B1) — mesmo molde de `carga`, mas com
 *  litros/precoLitro em vez de kwh/precoKwh. */
function combustivel(extra: Partial<Abastecimento> = {}): Abastecimento {
  return {
    id: "b1",
    data: "2026-07-10",
    litros: 40,
    precoLitro: 165,
    custo: 6600,
    local: "Galp",
    ...extra,
  };
}

function despesa(extra: Partial<DespesaVeiculo> = {}): DespesaVeiculo {
  return { id: "d1", data: "2026-07-05", valor: 5000, categoria: "Manutenção", ...extra };
}

function fixa(extra: Partial<DespesaFixa> = {}): DespesaFixa {
  return {
    id: "f1",
    descricao: "Seguro",
    valor: 4500,
    categoria: "Seguro",
    pagoPorMes: {},
    ...extra,
  };
}

function veiculo(extra: Partial<DadosVeiculo> = {}): DadosVeiculo {
  return { cargas: [], despesas: [], despesasFixas: [], quilometragem: [], ...extra };
}

describe("totalCargasMes / totalDespesasVeiculoMes", () => {
  test("soma só o mês pedido", () => {
    const v = veiculo({
      cargas: [carga({ custo: 1000 }), carga({ custo: 500, data: "2026-06-01" })],
      despesas: [despesa({ valor: 3000 }), despesa({ valor: 999, data: "2026-08-01" })],
    });
    expect(totalCargasMes(v, "2026-07")).toBe(1000);
    expect(totalDespesasVeiculoMes(v, "2026-07")).toBe(3000);
  });
});

describe("recarga da frota fica fora do gasto", () => {
  test("não entra no total do mês nem no acumulado", () => {
    const v = veiculo({
      cargas: [carga({ id: "a", custo: 1000 }), carga({ id: "b", custo: 4000, frota: true })],
    });
    expect(totalCargasMes(v, "2026-07")).toBe(1000);
    expect(totalVeiculoGeral(v)).toBe(1000);
  });
});

describe("contribuicaoFixasVeiculoMes — corrente parcial vs fechado total", () => {
  test("mês corrente: só conta fixas marcadas pagas", () => {
    const v = veiculo({
      despesasFixas: [
        fixa({ id: "f1", valor: 4500, pagoPorMes: { "2026-07": true } }),
        fixa({ id: "f2", valor: 2000, pagoPorMes: {} }), // ativa mas não paga
      ],
    });
    expect(contribuicaoFixasVeiculoMes(v, "2026-07", "2026-07")).toBe(4500);
  });

  test("mês corrente: fixa do veículo em débito direto conta sem marcação", () => {
    const v = veiculo({
      despesasFixas: [fixa({ valor: 4500, contaCartao: "AB Gold (C)", autoDebit: true })],
    });
    expect(contribuicaoFixasVeiculoMes(v, "2026-07", "2026-07")).toBe(4500);
  });

  test("com `hoje`, débito direto só entra depois do dia de vencimento", () => {
    const v = veiculo({
      despesasFixas: [
        fixa({ valor: 4500, contaCartao: "AB Gold (C)", autoDebit: true, diaVencimento: 27 }),
      ],
    });
    expect(contribuicaoFixasVeiculoMes(v, "2026-07", "2026-07", "2026-07-08")).toBe(0);
    expect(contribuicaoFixasVeiculoMes(v, "2026-07", "2026-07", "2026-07-27")).toBe(4500);
  });

  test("mês fechado (passado): conta o total cheio, pago ou não", () => {
    const v = veiculo({
      despesasFixas: [
        fixa({ id: "f1", valor: 4500, pagoPorMes: {} }),
        fixa({ id: "f2", valor: 2000, pagoPorMes: {} }),
      ],
    });
    // mesReal é agosto, ym é julho → julho já fechou
    expect(contribuicaoFixasVeiculoMes(v, "2026-07", "2026-08")).toBe(6500);
  });

  test("respeita a janela inicio/fim mesmo em mês fechado", () => {
    const v = veiculo({
      despesasFixas: [fixa({ valor: 4500, inicio: "2026-08" })],
    });
    expect(contribuicaoFixasVeiculoMes(v, "2026-07", "2026-08")).toBe(0);
  });
});

describe("totalVeiculoMes — soma as 3 fontes (Parte A)", () => {
  test("cargas + despesas + fixas do mês corrente (só pagas)", () => {
    const v = veiculo({
      cargas: [carga({ custo: 1000 })],
      despesas: [despesa({ valor: 3000 })],
      despesasFixas: [fixa({ valor: 4500, pagoPorMes: { "2026-07": true } })],
    });
    expect(totalVeiculoMes(v, "2026-07", "2026-07")).toBe(1000 + 3000 + 4500);
  });

  test("veículo vazio dá zero", () => {
    expect(totalVeiculoMes(veiculo(), "2026-07", "2026-07")).toBe(0);
  });
});

describe("totalVeiculoGeral — acumulado de todos os tempos", () => {
  test("fixa conta valor × meses marcados pagos", () => {
    const v = veiculo({
      cargas: [carga({ custo: 1000 }), carga({ custo: 500, data: "2026-01-01" })],
      despesas: [despesa({ valor: 3000 })],
      despesasFixas: [
        fixa({ valor: 4500, pagoPorMes: { "2026-06": true, "2026-07": true } }), // 2 meses
        fixa({ valor: 2000, pagoPorMes: { "2026-07": false } }), // nunca marcada paga
      ],
    });
    expect(totalVeiculoGeral(v)).toBe(1000 + 500 + 3000 + 4500 * 2);
  });

  test("veículo vazio dá zero", () => {
    expect(totalVeiculoGeral(veiculo())).toBe(0);
  });

  // Ninguém marca uma fixa em débito automático — mesmo tratamento de
  // totalFixasGeral (utils/despesasFixas.ts).
  test("sem mesReferencia, débito direto não conta — comportamento antigo", () => {
    const v = veiculo({
      despesasFixas: [fixa({ valor: 4500, contaCartao: "AB Gold (C)", autoDebit: true })],
    });
    expect(totalVeiculoGeral(v)).toBe(0);
  });

  test("com mesReferencia, débito direto conta todos os meses ativos até lá", () => {
    const v = veiculo({
      despesasFixas: [
        fixa({ valor: 4500, contaCartao: "AB Gold (C)", autoDebit: true, inicio: "2026-06" }),
      ],
    });
    // junho, julho, agosto = 3 meses
    expect(totalVeiculoGeral(v, "2026-08")).toBe(4500 * 3);
  });

  test("mês marcado à mão que também é automático não conta duas vezes", () => {
    const v = veiculo({
      despesasFixas: [
        fixa({
          valor: 4500,
          contaCartao: "AB Gold (C)",
          autoDebit: true,
          inicio: "2026-07",
          pagoPorMes: { "2026-07": true },
        }),
      ],
    });
    // julho e agosto, não julho duas vezes
    expect(totalVeiculoGeral(v, "2026-08")).toBe(4500 * 2);
  });

  test("sem inicio não há por onde começar — fica só o marcado à mão", () => {
    const v = veiculo({
      despesasFixas: [
        fixa({
          valor: 4500,
          contaCartao: "AB Gold (C)",
          autoDebit: true,
          pagoPorMes: { "2026-07": true },
        }),
      ],
    });
    expect(totalVeiculoGeral(v, "2026-08")).toBe(4500);
  });

  // O bug: o mês corrente (mesReferencia) contava sempre como já saído, mesmo
  // antes do dia de vencimento — mesma precisão de dia que
  // contribuicaoFixasVeiculoMes já tinha, mas que faltava aqui.
  test("com `hoje`, o mês corrente só entra depois do dia de vencimento", () => {
    const v = veiculo({
      despesasFixas: [
        fixa({
          valor: 4500,
          contaCartao: "AB Gold (C)",
          autoDebit: true,
          inicio: "2026-06",
          diaVencimento: 27,
        }),
      ],
    });
    // junho, julho já fechados; agosto (corrente) ainda não venceu
    expect(totalVeiculoGeral(v, "2026-08", "2026-08-08")).toBe(4500 * 2);
    // agosto já venceu
    expect(totalVeiculoGeral(v, "2026-08", "2026-08-27")).toBe(4500 * 3);
  });
});

describe("dadosDespesaDaCarga — recarga que afinal não era recarga", () => {
  test("leva dinheiro, data, local e como se pagou", () => {
    const c = carga({
      data: "2026-08-03",
      custo: 4287,
      local: "Continente",
      contaCartao: "AB Gold (C)",
      nota: "Compras da semana",
    });
    expect(dadosDespesaDaCarga(c, "Supermercado")).toEqual({
      descricao: "Continente",
      valor: 4287,
      data: "2026-08-03",
      categoria: "Supermercado",
      contaCartao: "AB Gold (C)",
      nota: "Compras da semana",
    });
  });

  test("sem categoria escolhida cai em Outros", () => {
    expect(dadosDespesaDaCarga(carga(), "").categoria).toBe("Outros");
    expect(dadosDespesaDaCarga(carga(), "  ").categoria).toBe("Outros");
  });

  // O kWh e o preço/kWh ficam pelo caminho de propósito: a compra nunca teve
  // nenhum dos dois, foram invenção do reconhecimento automático.
  test("não leva kwh nem preço por kWh", () => {
    const d = dadosDespesaDaCarga(carga({ kwh: 40, precoKwh: 25 }), "Supermercado");
    expect(d).not.toHaveProperty("kwh");
    expect(d).not.toHaveProperty("precoKwh");
  });

  test("carga sem conta nem nota não inventa campos", () => {
    const d = dadosDespesaDaCarga(carga({ contaCartao: undefined, nota: undefined }), "Outros");
    expect(d.contaCartao).toBeUndefined();
    expect(d.nota).toBeUndefined();
  });
});

describe("montarMoverCarga — o pacote único", () => {
  test("cria a despesa no id novo e apaga a carga, na raiz da conta", () => {
    const c = carga({
      id: "cX",
      data: "2026-08-03",
      custo: 4287,
      local: "Continente",
      contaCartao: "AB Gold (C)",
      nota: "Compras",
    });
    expect(montarMoverCarga(c, "Supermercado", "ID_1")).toEqual({
      "despesasCorrentes/ID_1": {
        descricao: "Continente",
        valor: 4287,
        data: "2026-08-03",
        categoria: "Supermercado",
        contaCartao: "AB Gold (C)",
        nota: "Compras",
      },
      "veiculo/cargas/cX": null,
    });
  });

  test("sem conta e sem nota não há chaves undefined", () => {
    const p = montarMoverCarga(carga({ contaCartao: undefined, nota: undefined }), "Outros", "N1");
    const despesa = p["despesasCorrentes/N1"] as Record<string, unknown>;
    expect(Object.keys(despesa).sort()).toEqual(["categoria", "data", "descricao", "valor"]);
    expect(Object.values(p).includes(undefined)).toBe(false);
  });

  test("categoria só com espaços cai em Outros; não leva kwh, preço nem a marca da frota", () => {
    const p = montarMoverCarga(carga({ frota: true }), "   ", "N1");
    const despesa = p["despesasCorrentes/N1"] as Record<string, unknown>;
    expect(despesa.categoria).toBe("Outros");
    for (const chave of ["kwh", "precoKwh", "frota", "custo", "local"]) {
      expect(despesa).not.toHaveProperty(chave);
    }
  });

  test("tem exatamente duas chaves", () => {
    expect(Object.keys(montarMoverCarga(carga(), "Outros", "N1"))).toHaveLength(2);
  });
});

describe("precoKwhDoLocal / kwhPeloCusto — adivinhar os kWh pelo custo", () => {
  test("usa o preço do carregamento MAIS RECENTE naquele local", () => {
    const cargas = [
      carga({ id: "c1", local: "Ionity", data: "2026-05-01", precoKwh: 50 }),
      carga({ id: "c2", local: "Ionity", data: "2026-07-01", precoKwh: 60 }),
      carga({ id: "c3", local: "Ionity", data: "2026-06-01", precoKwh: 55 }),
    ];
    expect(precoKwhDoLocal(cargas, "Ionity")).toBe(60);
  });

  test("local sem histórico, local vazio e lista vazia não dão preço nenhum", () => {
    const cargas = [carga({ local: "Casa", precoKwh: 24 })];
    expect(precoKwhDoLocal(cargas, "Ionity")).toBeUndefined();
    expect(precoKwhDoLocal(cargas, "   ")).toBeUndefined();
    expect(precoKwhDoLocal([], "Casa")).toBeUndefined();
  });

  test("preço zero não serve de referência", () => {
    expect(precoKwhDoLocal([carga({ local: "Casa", precoKwh: 0 })], "Casa")).toBeUndefined();
  });

  test("o kWh sai com vírgula e duas casas", () => {
    expect(kwhPeloCusto(768, 24)).toBe("32,00");
    expect(kwhPeloCusto(1000, 33)).toBe("30,30");
  });

  // Um posto pode servir os dois tipos (veículo híbrido) — o preço por kWh
  // não pode vir de um abastecimento que só tem litros.
  test("ignora abastecimentos sem precoKwh (só litros) no mesmo local", () => {
    const cargas = [
      combustivel({ id: "b1", local: "Posto Misto", data: "2026-07-01", precoLitro: 170 }),
      carga({ id: "c1", local: "Posto Misto", data: "2026-06-01", precoKwh: 45 }),
    ];
    expect(precoKwhDoLocal(cargas, "Posto Misto")).toBe(45);
  });
});

describe("precoLitroDoLocal / litrosPeloCusto — item B1, mesma lógica pro combustível", () => {
  test("usa o preço do abastecimento MAIS RECENTE naquele local", () => {
    const cargas = [
      combustivel({ id: "b1", local: "Galp", data: "2026-05-01", precoLitro: 150 }),
      combustivel({ id: "b2", local: "Galp", data: "2026-07-01", precoLitro: 170 }),
      combustivel({ id: "b3", local: "Galp", data: "2026-06-01", precoLitro: 160 }),
    ];
    expect(precoLitroDoLocal(cargas, "Galp")).toBe(170);
  });

  test("local sem histórico, local vazio e lista vazia não dão preço nenhum", () => {
    const cargas = [combustivel({ local: "Repsol", precoLitro: 155 })];
    expect(precoLitroDoLocal(cargas, "Galp")).toBeUndefined();
    expect(precoLitroDoLocal(cargas, "   ")).toBeUndefined();
    expect(precoLitroDoLocal([], "Galp")).toBeUndefined();
  });

  test("preço zero não serve de referência", () => {
    expect(
      precoLitroDoLocal([combustivel({ local: "Galp", precoLitro: 0 })], "Galp"),
    ).toBeUndefined();
  });

  // O espelho do teste de precoKwhDoLocal: um abastecimento só de kWh não
  // pode emprestar preço pro combustível no mesmo posto.
  test("ignora abastecimentos sem precoLitro (só kWh) no mesmo local", () => {
    const cargas = [
      carga({ id: "c1", local: "Posto Misto", data: "2026-07-01", precoKwh: 45 }),
      combustivel({ id: "b1", local: "Posto Misto", data: "2026-06-01", precoLitro: 170 }),
    ];
    expect(precoLitroDoLocal(cargas, "Posto Misto")).toBe(170);
  });

  test("os litros saem com vírgula e duas casas", () => {
    expect(litrosPeloCusto(6600, 165)).toBe("40,00");
    expect(litrosPeloCusto(5000, 172)).toBe("29,07");
  });
});
