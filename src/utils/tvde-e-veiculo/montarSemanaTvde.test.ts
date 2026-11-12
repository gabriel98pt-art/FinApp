import { describe, expect, it } from "vitest";
import { TVDE_CFG_PADRAO } from "../../constants/tvdePadrao";
import type { DadosTvde, SemanaTvde } from "../../types";
import {
  CAMPOS_DINHEIRO_SEMANA,
  semanaPodeApagar,
  semanaPodeGuardar,
  montarDespesaTvde,
  montarSegMes,
  montarSemana,
  proximaSemanaFalta,
  receitaParaLancar,
  valoresIniciaisDaSemana,
  type CamposSemana,
} from "./montarSemanaTvde";

const CFG = { aluguel: 26000, pctFrota: 6 };

const SEMANA: SemanaTvde = {
  fat: 48000,
  port: 1500,
  alu: 26000,
  recF: 0,
  extra: 1000,
  gorj: 500,
  recP: 0,
  horas: 21,
  viag: 42,
  pct: 12.5,
  teste: true,
};

const vazios = (): CamposSemana["valores"] => ({
  fat: null,
  port: null,
  alu: null,
  recF: null,
  extra: null,
  gorj: null,
  recP: null,
});
const campos = (parte: Partial<CamposSemana> = {}): CamposSemana => ({
  valores: vazios(),
  horas: "",
  viag: "",
  pct: "6",
  teste: false,
  ...parte,
});

describe("valoresIniciaisDaSemana", () => {
  it("uma semana nova traz o aluguel da configuração, a recarga sugerida e a % da configuração", () => {
    const v = valoresIniciaisDaSemana(undefined, CFG, 1234);
    expect(v.valores).toEqual({ ...vazios(), alu: 26000, recP: 1234 });
    expect(v).toMatchObject({ horas: "", viag: "", pct: "6", teste: false });
  });

  it("uma semana guardada manda: o 0 guardado fica vazio e não volta a ser o aluguel nem a sugestão", () => {
    const v = valoresIniciaisDaSemana({ ...SEMANA, alu: 0, recP: 0 }, CFG, 9999);
    expect(v.valores.alu).toBeNull();
    expect(v.valores.recP).toBeNull();
    expect(v.valores.fat).toBe(48000);
    expect(v.teste).toBe(true);
  });

  it("um recP em falta numa semana antiga leva a sugestão; um valor guardado não se substitui", () => {
    const semRecP: Partial<SemanaTvde> = { ...SEMANA };
    delete semRecP.recP;
    expect(valoresIniciaisDaSemana(semRecP as SemanaTvde, CFG, 777).valores.recP).toBe(777);
    expect(valoresIniciaisDaSemana({ ...SEMANA, recP: 500 }, CFG, 777).valores.recP).toBe(500);
  });

  it("com o veículo por carregar (null) não há sugestão e o campo começa vazio", () => {
    expect(valoresIniciaisDaSemana(undefined, CFG, null).valores.recP).toBeNull();
    expect(valoresIniciaisDaSemana(undefined, CFG, 0).valores.recP).toBeNull();
  });

  it("horas e % saem com vírgula; viagens como número", () => {
    const v = valoresIniciaisDaSemana({ ...SEMANA, horas: 7.5, pct: 12.5 }, CFG, 0);
    expect([v.horas, v.viag, v.pct]).toEqual(["7,5", "42", "12,5"]);
    expect(valoresIniciaisDaSemana(undefined, { ...CFG, pctFrota: 12.5 }, 0).pct).toBe("12,5");
  });

  it("uma semana antiga sem % usa a da configuração; horas e viagens a 0 ficam vazias", () => {
    const semPct: Partial<SemanaTvde> = { ...SEMANA, horas: 0, viag: 0 };
    delete semPct.pct;
    const v = valoresIniciaisDaSemana(semPct as SemanaTvde, CFG, 0);
    expect([v.pct, v.horas, v.viag]).toEqual(["6", "", ""]);
  });
});

describe("proximaSemanaFalta", () => {
  it("segue a última registada, ou a semana de hoje se não há nenhuma", () => {
    expect(proximaSemanaFalta([3, 5, 20], 25)).toBe(21);
    expect(proximaSemanaFalta([], 25)).toBe(25);
  });
});

/** A montagem da web (`guardar` de `FormSemana`), copiada à letra para provar que dá o mesmo. */
function montagemDaWeb(c: CamposSemana): SemanaTvde {
  const semana: SemanaTvde = {
    fat: 0,
    port: 0,
    alu: 0,
    recF: 0,
    extra: 0,
    gorj: 0,
    recP: 0,
    horas: parseFloat(c.horas.replace(",", ".")) || 0,
    viag: parseInt(c.viag, 10) || 0,
    pct: parseFloat(c.pct.replace(",", ".")) || 0,
    teste: c.teste,
  };
  for (const [k] of CAMPOS_DINHEIRO_SEMANA) {
    const v = c.valores[k];
    if (v != null) semana[k] = v;
  }
  return semana;
}

describe("montarSemana: para entradas válidas dá o que a web dá", () => {
  const ENTRADAS: [string, CamposSemana][] = [
    ["tudo vazio com a % da configuração", campos()],
    [
      "uma semana cheia",
      campos({
        valores: { ...vazios(), fat: 48000, port: 1500, alu: 26000, extra: 1000, gorj: 500 },
        horas: "21",
        viag: "42",
      }),
    ],
    ["% com vírgula", campos({ pct: "12,5" })],
    ["% com ponto", campos({ pct: "12.5" })],
    ["horas com vírgula", campos({ horas: "7,5" })],
    ["horas com ponto", campos({ horas: "7.5" })],
    ["horas a 0", campos({ horas: "0" })],
    ["viagens a 0", campos({ viag: "0" })],
    ["% a 0", campos({ pct: "0" })],
    ["% a 100", campos({ pct: "100" })],
    ["de teste", campos({ teste: true })],
    ["1 cêntimo", campos({ valores: { ...vazios(), fat: 1 } })],
    ["%, horas e viagens com zeros à frente", campos({ pct: "06", horas: "007,50", viag: "007" })],
  ];
  it.each(ENTRADAS)("%s", (_nome, c) => {
    const r = montarSemana(c);
    expect(r).toEqual({ ok: true, semana: montagemDaWeb(c) });
  });

  it("guarda o 12,5 como número decimal, sem arredondar, e `teste` sempre (também false)", () => {
    const r = montarSemana(campos({ pct: "12,5", horas: "7,5" }));
    expect(r.ok && r.semana.pct).toBe(12.5);
    expect(r.ok && r.semana.horas).toBe(7.5);
    expect(r.ok && Object.keys(r.semana).sort()).toEqual(
      [...CAMPOS_DINHEIRO_SEMANA.map(([k]) => k), "horas", "viag", "pct", "teste"].sort(),
    );
    expect(r.ok && r.semana.teste).toBe(false);
  });
});

describe("montarSemana: recusas (a nativa é mais estrita que a web)", () => {
  const erro = (c: CamposSemana) => {
    const r = montarSemana(c);
    return r.ok ? null : r.erro;
  };

  it("% frota vazia recusa (a web grava 0 %)", () => {
    expect(erro(campos({ pct: "" }))).toBe("Escreva a % frota.");
    expect(erro(campos({ pct: "   " }))).toBe("Escreva a % frota.");
  });

  it("% frota acima de 100, negativa ou com lixo recusa", () => {
    expect(erro(campos({ pct: "100,1" }))).toBe("A % frota vai de 0 a 100.");
    expect(erro(campos({ pct: "101" }))).toBe("A % frota vai de 0 a 100.");
    for (const lixo of ["12abc", "1e2", "-5", "abc", "1.234,5", "1,2,3", "12 5"]) {
      expect(erro(campos({ pct: lixo }))).toBe("% frota inválida.");
    }
  });

  it("horas com lixo, negativas ou com mais de 10 caracteres recusam", () => {
    for (const lixo of ["12abc", "1e2", "-1", "7,5h", "00000000007"]) {
      expect(erro(campos({ horas: lixo }))).toBe("Horas inválidas.");
    }
  });

  it("viagens só aceitam algarismos", () => {
    for (const lixo of ["7,5", "7.5", "-1", "12abc", "1e2", "00000000007"]) {
      expect(erro(campos({ viag: lixo }))).toBe("Viagens inválidas.");
    }
  });

  it("dinheiro negativo, fração ou fora do seguro recusa", () => {
    for (const fat of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(erro(campos({ valores: { ...vazios(), fat } }))).toBe("Valor inválido.");
    }
  });

  it("um erro não devolve semana", () => {
    expect(montarSemana(campos({ pct: "abc" }))).toEqual({ ok: false, erro: "% frota inválida." });
  });
});

describe("montarSegMes", () => {
  it("vazio recusa; 0 apaga (null); um valor passa tal e qual", () => {
    expect(montarSegMes({ mes: "2026-07", valor: null })).toEqual({
      ok: false,
      erro: "Escreva o valor.",
    });
    expect(montarSegMes({ mes: "2026-07", valor: 0 })).toEqual({
      ok: true,
      mes: "2026-07",
      valor: null,
    });
    expect(montarSegMes({ mes: "2026-07", valor: 12050 })).toEqual({
      ok: true,
      mes: "2026-07",
      valor: 12050,
    });
  });

  it("mês mal formado, negativo e fração recusam", () => {
    expect(montarSegMes({ mes: "2026-13", valor: 100 })).toEqual({
      ok: false,
      erro: "Escolha um mês válido.",
    });
    expect(montarSegMes({ mes: "", valor: 100 }).ok).toBe(false);
    expect(montarSegMes({ mes: "2026-07", valor: -1 })).toEqual({
      ok: false,
      erro: "Valor inválido.",
    });
    expect(montarSegMes({ mes: "2026-07", valor: 1.5 }).ok).toBe(false);
  });
});

describe("montarDespesaTvde", () => {
  const hoje = "2026-07-15";
  it("apara a descrição e põe a data de hoje", () => {
    expect(montarDespesaTvde({ valor: 1250, descricao: "  Lavagem  ", hoje })).toEqual({
      ok: true,
      dados: { data: hoje, descricao: "Lavagem", valor: 1250 },
    });
  });

  it("valor vazio, zero ou fração recusam («Valor inválido.»)", () => {
    for (const valor of [null, 0, -5, 1.5]) {
      expect(montarDespesaTvde({ valor, descricao: "x", hoje })).toEqual({
        ok: false,
        erro: "Valor inválido.",
      });
    }
  });

  it("descrição vazia ou só com espaços recusa; mais de 120 também", () => {
    for (const descricao of ["", "   "]) {
      expect(montarDespesaTvde({ valor: 100, descricao, hoje })).toEqual({
        ok: false,
        erro: "Descrição obrigatória.",
      });
    }
    expect(montarDespesaTvde({ valor: 100, descricao: "a".repeat(121), hoje }).ok).toBe(false);
    expect(montarDespesaTvde({ valor: 100, descricao: "a".repeat(120), hoje }).ok).toBe(true);
  });

  it("o valor é verificado antes da descrição, como na web", () => {
    expect(montarDespesaTvde({ valor: 0, descricao: "", hoje })).toEqual({
      ok: false,
      erro: "Valor inválido.",
    });
  });
});

describe("semanaPodeGuardar e semanaPodeApagar (a conta como está agora)", () => {
  const dados = { semanas: { "16": SEMANA, "17": SEMANA }, lancamentos: { "17": "recA" } };

  it("criar recusa uma semana que já existe; editar recusa uma que já não existe", () => {
    expect(semanaPodeGuardar(dados, 16, "criar")).toBe(
      "A semana 16 já foi registada. Abra-a para editar.",
    );
    expect(semanaPodeGuardar(dados, 20, "criar")).toBeNull();
    expect(semanaPodeGuardar(dados, 16, "editar")).toBeNull();
    expect(semanaPodeGuardar(dados, 20, "editar")).toBe("Esta semana já não existe.");
  });

  it("um número que não é semana nunca se guarda", () => {
    for (const n of [0, -1, 1.5, Number.NaN]) {
      expect(semanaPodeGuardar(dados, n, "criar")).toBe("Esta semana já não existe.");
    }
  });

  it("apagar recusa uma semana que já não existe e uma registada nas finanças", () => {
    expect(semanaPodeApagar(dados, 16)).toBeNull();
    expect(semanaPodeApagar(dados, 17)).toBe("Desfaça o lançamento antes de apagar a semana.");
    expect(semanaPodeApagar(dados, 20)).toBe("Esta semana já não existe.");
  });
});

describe("receitaParaLancar", () => {
  const CONTAS = ["conta-azul", "conta-verde"];
  // pct 50 e sem mais custos: a receita é metade da faturação; o aluguel tira o resto.
  const sem = (fat: number, alu = 0, pct = 50): SemanaTvde => ({
    ...SEMANA,
    fat,
    port: 0,
    alu,
    recF: 0,
    pct,
  });
  const dados = (
    semana: SemanaTvde | undefined,
    parte: Partial<DadosTvde> = {},
    conta: string = "conta-azul",
  ): Pick<DadosTvde, "semanas" | "lancamentos" | "cfg"> => ({
    semanas: semana ? { "5": semana } : {},
    lancamentos: {},
    cfg: { ...TVDE_CFG_PADRAO, contaReceita: conta },
    ...parte,
  });

  it("devolve a RECEITA arredondada (não o lucro): 480,00 com 12,5 % e 260,00 de aluguel", () => {
    // 48000 - 6000 (12,5 %) - 1500 portagens - 26000 aluguel = 14500; o lucro leva ainda o extra
    expect(receitaParaLancar(dados(SEMANA), CONTAS, 5)).toEqual({ ok: true, valor: 14500 });
  });

  it("arredonda como `Math.round`: ,5 sobe, ,4 desce", () => {
    expect(receitaParaLancar(dados(sem(201)), CONTAS, 5)).toEqual({ ok: true, valor: 101 }); // 100,5
    expect(receitaParaLancar(dados(sem(10001, 0, 60)), CONTAS, 5)).toEqual({
      ok: true,
      valor: 4000, // 4000,4
    });
  });

  it("valor 0 ou negativo depois de arredondar recusa, com a mesma frase", () => {
    const frase = "Esta semana não tem receita para registar.";
    for (const [fat, alu] of [
      [0, 0], // 0
      [1, 1], // -0,5: Math.round dá -0
      [1, 2], // -1,5: dá -1
      [1, 13], // -12,5: dá -12
      [1, 0], // 0,5: sobe para 1 (não recusa)
    ] as const) {
      const r = receitaParaLancar(dados(sem(fat, alu)), CONTAS, 5);
      if (fat === 1 && alu === 0) expect(r).toEqual({ ok: true, valor: 1 });
      else expect(r).toEqual({ ok: false, erro: frase });
    }
  });

  it("recusa, por esta ordem: já registada, inexistente, sem conta, conta fora da lista", () => {
    const jaLancada = dados(sem(0), { lancamentos: { "5": "recA" } });
    expect(receitaParaLancar(jaLancada, CONTAS, 5)).toEqual({
      ok: false,
      erro: "Semana já registada nas finanças.",
    });
    // Já registada manda mesmo sem semana, sem conta e sem receita.
    expect(
      receitaParaLancar(dados(undefined, { lancamentos: { "5": "recA" } }, ""), [], 5),
    ).toEqual({ ok: false, erro: "Semana já registada nas finanças." });
    expect(receitaParaLancar(dados(undefined, {}, ""), CONTAS, 5)).toEqual({
      ok: false,
      erro: "Semana inexistente.",
    });
    expect(receitaParaLancar(dados(sem(0), {}, ""), CONTAS, 5)).toEqual({
      ok: false,
      erro: "Configure a conta destino da receita (aba Extras) antes de registar.",
    });
    expect(receitaParaLancar(dados(sem(0), {}, "conta-velha"), CONTAS, 5)).toEqual({
      ok: false,
      erro: "A conta destino já não existe. Escolha outra na aba Extras.",
    });
  });

  it("dados estragados (infinito, que dá NaN) não passam por receita positiva", () => {
    const r = receitaParaLancar(dados({ ...SEMANA, fat: Infinity }), CONTAS, 5);
    expect(r).toEqual({ ok: false, erro: "Esta semana não tem receita para registar." });
  });
});
