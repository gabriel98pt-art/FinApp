import { describe, expect, test } from "vitest";
import type { Abastecimento, DadosVeiculo, DespesaVeiculo, RegistroKm } from "../../types";
import {
  ABAS_VEICULO,
  abaDeVeiculo,
  cargasDaVista,
  compararPorDataDesc,
  detalheCarga,
  detalheCargaNoResumo,
  detalheDespesa,
  detalheFixa,
  detalheKm,
  formatarKm,
  kmDoMes,
  kpisDoVeiculo,
  linhasDoVeiculo,
  nomeCargaNoResumo,
  nomeDespesa,
  nomeKm,
  notaDoTipoVeiculo,
  porDataDesc,
  rotuloQuantidade,
  totalCargasVisiveis,
  vazioDeAbastecimentos,
  vazioDeDespesas,
  vazioDeFixas,
  vazioDeKm,
  vazioDoResumo,
  vazioParaLeitura,
} from "./textosVeiculo";

const euros = (c: number) => `€ ${(c / 100).toFixed(2).replace(".", ",")}`;
const carga = (extra: Partial<Abastecimento>): Abastecimento => ({
  id: "c",
  data: "2026-07-03",
  custo: 1000,
  local: "Casa",
  ...extra,
});
const despesa = (extra: Partial<DespesaVeiculo>): DespesaVeiculo => ({
  id: "d",
  data: "2026-07-09",
  valor: 1200,
  categoria: "Veículo",
  ...extra,
});

describe("formatarKm (o formato da web: toLocaleString pt-PT)", () => {
  test("1234 sem separador, 12345 com o espaço sem quebra, 12,5 com vírgula", () => {
    expect(formatarKm(1234)).toBe("1234");
    expect(formatarKm(12345)).toBe("12 345");
    expect(formatarKm(12.5)).toBe("12,5");
  });
  test("zero, decimais e milhões", () => {
    expect(formatarKm(0)).toBe("0");
    expect(formatarKm(13579.5)).toBe("13 579,5");
    expect(formatarKm(1234567)).toBe("1 234 567");
  });
});

describe("rotuloQuantidade", () => {
  test("a unidade vem do que o registo tem, kWh primeiro", () => {
    expect(rotuloQuantidade(carga({ kwh: 12.5 }))).toBe("12,50 kWh");
    expect(rotuloQuantidade(carga({ litros: 34.2 }))).toBe("34,20 L");
    expect(rotuloQuantidade(carga({ kwh: 5, litros: 10 }))).toBe("5,00 kWh");
    expect(rotuloQuantidade(carga({}))).toBe("");
  });
});

describe("despesas do veículo", () => {
  test("o título é a descrição, ou (registos antigos) a categoria", () => {
    expect(nomeDespesa(despesa({ descricao: "Revisão" }))).toBe("Revisão");
    expect(nomeDespesa(despesa({ categoria: "Seguro" }))).toBe("Seguro");
    expect(nomeDespesa(despesa({ descricao: "", categoria: "Seguro" }))).toBe("Seguro");
  });
  test("a categoria só entra na linha de baixo quando há descrição e não é «Veículo»", () => {
    expect(detalheDespesa(despesa({ descricao: "A28", categoria: "Portagens" }))).toBe(
      "Portagens · 09/07",
    );
    expect(detalheDespesa(despesa({ descricao: "A28" }))).toBe("09/07");
    // Sem descrição o título já é a categoria: não se repete.
    expect(detalheDespesa(despesa({ categoria: "Seguro" }))).toBe("09/07");
    expect(detalheDespesa(despesa({ descricao: "Revisão", nota: "óleo" }))).toBe("óleo · 09/07");
  });
});

describe("abastecimentos", () => {
  test("a linha de baixo: data, quantidade, preço, sessão e frota", () => {
    expect(detalheCarga(carga({ kwh: 28.4, precoKwh: 25, sessao: "S1" }), euros)).toBe(
      "03/07 · 28,40 kWh · € 0,25/kWh · S1",
    );
    expect(detalheCarga(carga({ litros: 40.25, precoLitro: 172 }), euros)).toBe(
      "03/07 · 40,25 L · € 1,72/L",
    );
    expect(detalheCarga(carga({ kwh: 5, precoKwh: 0, frota: true }), euros)).toBe(
      "03/07 · 5,00 kWh · € 0,00/kWh · frota",
    );
    // Sem nenhum preço, 0; o preço por litro de um registo misto leva a unidade kWh (como a web).
    expect(detalheCarga(carga({ kwh: 5, litros: 10, precoLitro: 170 }), euros)).toBe(
      "03/07 · 5,00 kWh · € 1,70/kWh",
    );
    expect(detalheCarga(carga({ litros: 1 }), euros)).toBe("03/07 · 1,00 L · € 0,00/L");
  });
  test("o preço passa pelo formatador (o modo discreto troca-o)", () => {
    expect(detalheCarga(carga({ kwh: 1, precoKwh: 25 }), () => "••••")).toBe(
      "03/07 · 1,00 kWh · ••••/kWh",
    );
  });
  test("o Resumo mistura abastecimentos e despesas", () => {
    expect(nomeCargaNoResumo(carga({ local: "Galp" }))).toBe("Abastecimento · Galp");
    expect(detalheCargaNoResumo(carga({ litros: 3 }))).toBe("03/07 · 3,00 L");
  });
  test("o total próprio deixa a frota de fora", () => {
    expect(
      totalCargasVisiveis([carga({ custo: 100 }), carga({ custo: 900, frota: true }), carga({})]),
    ).toBe(1100);
    expect(totalCargasVisiveis([])).toBe(0);
  });
  test("a vista Semana usa as datas da semana (mesmo de outro mês); a do mês só o mês", () => {
    const cargas = [
      carga({ id: "a", data: "2026-06-30" }),
      carga({ id: "b", data: "2026-07-03" }),
      carga({ id: "c", data: "2026-07-20" }),
    ];
    const semana = { inicio: "2026-06-29", fim: "2026-07-05" };
    expect(cargasDaVista(cargas, "2026-07", "semana", semana).map((c) => c.id)).toEqual(["a", "b"]);
    expect(cargasDaVista(cargas, "2026-07", "mes", semana).map((c) => c.id)).toEqual(["b", "c"]);
    // Sem semana (mês sem semanas) a vista Semana cai no mês.
    expect(cargasDaVista(cargas, "2026-07", "semana", undefined).map((c) => c.id)).toEqual([
      "b",
      "c",
    ]);
  });
});

describe("fixas e km", () => {
  test("a linha de baixo da fixa leva o dia só quando existe", () => {
    const base = { id: "f", descricao: "x", valor: 1, categoria: "Veículo", pagoPorMes: {} };
    expect(detalheFixa({ ...base, diaVencimento: 5 })).toBe("Veículo · dia 5");
    expect(detalheFixa(base)).toBe("Veículo");
  });
  test("os km: título com o separador do português e a data com a nota", () => {
    const k = (extra: Partial<RegistroKm>): RegistroKm => ({
      id: "k",
      data: "2026-07-04",
      km: 12345.5,
      ...extra,
    });
    expect(nomeKm(k({}))).toBe("12 345,5 km");
    expect(nomeKm(k({ km: 1234 }))).toBe("1234 km");
    expect(detalheKm(k({ nota: "Lisboa" }))).toBe("04/07 · Lisboa");
    expect(detalheKm(k({}))).toBe("04/07");
  });
  test("kmDoMes soma só os registos do mês", () => {
    const km: RegistroKm[] = [
      { id: "1", data: "2026-07-04", km: 1234 },
      { id: "2", data: "2026-07-11", km: 12345.5 },
      { id: "3", data: "2026-06-15", km: 800 },
    ];
    expect(kmDoMes(km, "2026-07")).toBe(13579.5);
    expect(kmDoMes(km, "2026-06")).toBe(800);
    expect(kmDoMes(km, "2026-08")).toBe(0);
  });
});

describe("a ordem das listas (a da web, com o desempate explícito)", () => {
  test("a data mais recente primeiro, sem alterar a lista original", () => {
    const original = [{ data: "2026-07-02" }, { data: "2026-07-09" }, { data: "2026-07-05" }];
    expect(porDataDesc(original).map((i) => i.data)).toEqual([
      "2026-07-09",
      "2026-07-05",
      "2026-07-02",
    ]);
    expect(original.map((i) => i.data)).toEqual(["2026-07-02", "2026-07-09", "2026-07-05"]);
  });
  test("datas iguais saem pela ordem inversa da entrada (o desempate pelo índice)", () => {
    const entrada = [
      { id: "a", data: "2026-07-09" },
      { id: "b", data: "2026-07-02" },
      { id: "c", data: "2026-07-09" },
      { id: "d", data: "2026-07-09" },
      { id: "e", data: "2026-07-02" },
    ];
    expect(porDataDesc(entrada).map((x) => x.id)).toEqual(["d", "c", "a", "e", "b"]);
    expect(compararPorDataDesc({ data: "2026-07-02", i: 0 }, { data: "2026-07-09", i: 1 })).toBe(1);
    expect(compararPorDataDesc({ data: "2026-07-09", i: 1 }, { data: "2026-07-02", i: 0 })).toBe(
      -1,
    );
    expect(compararPorDataDesc({ data: "2026-07-09", i: 3 }, { data: "2026-07-09", i: 1 })).toBe(
      -2,
    );
  });
  test("dá a mesma ordem que o `sort` da web em listas aleatórias com muitas datas iguais", () => {
    // O comparador da web, tal como está em `pages/Veiculo.tsx`.
    const daWeb = <T extends { data: string }>(l: T[]) =>
      [...l].sort((a, b) => (a.data < b.data ? 1 : -1));
    let semente = 12345;
    const aleatorio = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let rodada = 0; rodada < 200; rodada++) {
      const tamanho = Math.floor(aleatorio() * 30);
      const lista = Array.from({ length: tamanho }, (_, k) => ({
        id: String(k),
        data: `2026-07-0${1 + Math.floor(aleatorio() * 4)}`,
      }));
      expect(porDataDesc(lista).map((x) => x.id)).toEqual(daWeb(lista).map((x) => x.id));
    }
  });
});

describe("vazioParaLeitura (a nativa só lê)", () => {
  test("tira «as abas acima» e «o botão acima» e deixa o resto como está", () => {
    expect(
      vazioParaLeitura(
        vazioDoResumo(
          { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
          "2026-07",
        ),
      ),
    ).toEqual({
      mensagem: "Nenhum registo do veículo ainda",
    });
    expect(vazioParaLeitura(vazioDeDespesas("2026-07"))).toEqual({
      mensagem: "Nenhuma despesa do veículo em julho 2026",
      sub: "Manutenção, seguro, portagens.",
    });
    const cargas = vazioDeAbastecimentos("2026-07", "mes", undefined);
    expect(vazioParaLeitura(cargas)).toEqual(cargas);
    expect(cargas.sub).toBe("Toque em + para registar.");
    expect(vazioParaLeitura(vazioDeKm("2026-07"))).toEqual(vazioDeKm("2026-07"));
  });
});

describe("as frases dos estados vazios (as da web)", () => {
  const vazia: DadosVeiculo = { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] };
  test("o Resumo diz «ainda» só se a conta não tem abastecimentos nem despesas", () => {
    expect(vazioDoResumo(vazia, "2026-07")).toEqual({
      mensagem: "Nenhum registo do veículo ainda",
      sub: "Use as abas acima para registar km, abastecimentos e despesas.",
    });
    expect(vazioDoResumo({ ...vazia, cargas: [carga({})] }, "2026-08").mensagem).toBe(
      "Nenhum registo do veículo em agosto 2026",
    );
    // Só km ou só fixas não contam: continua «ainda» (como a web).
    expect(
      vazioDoResumo(
        { ...vazia, quilometragem: [{ id: "k", data: "2026-07-01", km: 1 }] },
        "2026-07",
      ).mensagem,
    ).toBe("Nenhum registo do veículo ainda");
  });
  test("as outras abas", () => {
    expect(vazioDeAbastecimentos("2026-08", "mes", undefined)).toEqual({
      mensagem: "Nenhum abastecimento em agosto 2026",
      sub: "Toque em + para registar.",
    });
    expect(
      vazioDeAbastecimentos("2026-07", "semana", { inicio: "2026-07-27", fim: "2026-08-02" })
        .mensagem,
    ).toBe("Nenhum abastecimento em 27/07 – 02/08");
    expect(vazioDeDespesas("2026-06")).toEqual({
      mensagem: "Nenhuma despesa do veículo em junho 2026",
      sub: "Manutenção, seguro, portagens — registe com o botão acima.",
    });
    expect(vazioDeFixas("2026-06")).toEqual({
      mensagem: "Nenhuma despesa fixa do veículo em junho 2026",
      sub: "As já criadas começam ou terminam em outros meses.",
    });
    expect(vazioDeKm("2026-06")).toEqual({
      mensagem: "Nenhum registo de km em junho 2026",
      sub: "Anote os km de cada viagem ou semana.",
    });
  });
});

describe("abas e notas", () => {
  test("as 5 abas pela ordem da web e a leitura do parâmetro de rota", () => {
    expect(ABAS_VEICULO.map(([id]) => id)).toEqual(["resumo", "cargas", "despesas", "fixas", "km"]);
    expect(ABAS_VEICULO.map(([, nome]) => nome)).toEqual([
      "Resumo",
      "Abastecimentos",
      "Despesas",
      "Fixas",
      "Km",
    ]);
    expect(abaDeVeiculo("cargas")).toBe("cargas");
    expect(abaDeVeiculo("despesas")).toBe("despesas");
    expect(abaDeVeiculo("xpto")).toBeUndefined();
    expect(abaDeVeiculo(undefined)).toBeUndefined();
  });
  test("a nota do tipo de veículo", () => {
    expect(notaDoTipoVeiculo("eletrico")).toBe("Veículo elétrico — mude em Definições › Veículo.");
    expect(notaDoTipoVeiculo("combustao")).toBe(
      "Veículo combustão — mude em Definições › Veículo.",
    );
    expect(notaDoTipoVeiculo("hibrido")).toBe("Veículo híbrido — mude em Definições › Veículo.");
  });
});

describe("quadros e linhas", () => {
  const dados: DadosVeiculo = {
    cargas: [carga({ id: "a", data: "2026-07-03", kwh: 1, precoKwh: 10, custo: 300 })],
    despesas: [],
    despesasFixas: [],
    quilometragem: [],
  };
  const f = { ver: euros, ler: (c: number) => `lido ${euros(c)}` };
  test("o segundo quadro só acompanha a semana quando há semana", () => {
    const base = { dados, mes: "2026-07", mesReal: "2026-07", hoje: "2026-07-15", formatar: euros };
    expect(kpisDoVeiculo(base)[1]).toEqual({
      rotulo: "Abastecimentos",
      valor: "€ 3,00",
      sub: undefined,
    });
    expect(
      kpisDoVeiculo({ ...base, semana: { inicio: "2026-07-20", fim: "2026-07-26" } })[1],
    ).toEqual({
      rotulo: "Abastecimentos",
      valor: "€ 0,00",
      sub: "20/07 – 26/07",
    });
  });
  test("os km sem registos são «0» e o quadro é «sem euros»", () => {
    const km = kpisDoVeiculo({
      dados,
      mes: "2026-07",
      mesReal: "2026-07",
      hoje: "2026-07-15",
      formatar: euros,
    })[3];
    expect(km).toEqual({ rotulo: "Km no mês", valor: "0", semEuros: true });
  });
  test("cada linha leva o texto que se vê e o que o leitor de ecrã diz", () => {
    const r = linhasDoVeiculo({
      aba: "cargas",
      dados,
      mes: "2026-07",
      mesReal: "2026-07",
      hoje: "2026-07-15",
      visao: "mes",
      semana: undefined,
      formatadores: f,
    });
    expect(r.linhas).toEqual([
      {
        id: "a",
        tipo: "carga",
        nome: "Casa",
        detalhe: "03/07 · 1,00 kWh · € 0,10/kWh",
        detalheLido: "03/07 · 1,00 kWh · lido € 0,10/kWh",
        valor: "€ 3,00",
        valorLido: "lido € 3,00",
      },
    ]);
  });
});
