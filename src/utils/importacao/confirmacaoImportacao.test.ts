import { describe, expect, it, vi } from "vitest";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getDatabase, goOffline, push, ref } from "firebase/database";
import type { DespesaFixa, ExistenteParaDedup, LinhaAnalisada } from "../../types";
import { aplicarPacoteImportacao } from "../../testes/aplicarPacoteImportacao";
import {
  CASOS_ESCRITA,
  CASO_EXISTENTE_LIGADO,
  CONTA_D,
  DP1,
  DX1,
  LINHA_PAGAMENTO_FATURA,
  RX1,
  cfgImportacao,
  contaDeImportacao,
  duplicataDe,
  estadoEsperado,
  idN,
  linhaDe,
  linhasEnormes,
} from "../../testes/casosImportacaoEscrita";
import { aplicarContaATodas } from "./importacao";
import {
  AVISO_EXISTENTE_LIGADO,
  ErroImportacao,
  existentesAApagar,
  incompletas,
  montarPacoteImportacao,
  origemDoRegisto,
  podeApagarExistente,
  suspeitasDe,
  type DominioNovoId,
} from "./confirmacaoImportacao";

vi.mock("../../services/firebase", () => ({ db: {}, auth: {} }));

/** Nenhum valor do pacote, a qualquer profundidade, é `undefined` (o RTDB recusava o `update` inteiro).
 *  `JSON.stringify` não serve: omite as chaves `undefined` em silêncio. */
function semUndefined(valor: unknown): boolean {
  if (valor === undefined) return false;
  if (valor === null || typeof valor !== "object") return true;
  return Object.values(valor).every(semUndefined);
}

/** Um `novoId` que conta desde 1 e regista o domínio de cada pedido. */
function contador() {
  const pedidos: DominioNovoId[] = [];
  return {
    pedidos,
    novoId: (d: DominioNovoId) => {
      pedidos.push(d);
      return idN(pedidos.length);
    },
  };
}

const temContasDe = (c: (typeof CASOS_ESCRITA)[number]) =>
  (cfgImportacao(c.cfg).contasCartoes ?? []).length > 0;

/** O que a pessoa fez no caso, passo a passo (a «Conta de todas» e as duplicatas a apagar). */
function prepararCaso(c: (typeof CASOS_ESCRITA)[number]) {
  const linhas = c.contaEmMassa ? aplicarContaATodas(c.linhas, c.contaEmMassa) : c.linhas;
  const naFolha = suspeitasDe(linhas.filter((l) => l.acao === "import"));
  const marcadas = new Set((c.apagarNaFolha ?? []).map((p) => naFolha[p].id));
  return { linhas, apagar: existentesAApagar(linhas, marcadas) };
}

describe("confirmação: o pacote único de cada caso é o escrito à mão", () => {
  for (const c of CASOS_ESCRITA) {
    it(c.nome, () => {
      const { linhas, apagar } = prepararCaso(c);
      const conta = contaDeImportacao();
      const { pedidos, novoId } = contador();
      const r = montarPacoteImportacao({
        linhas,
        apagar,
        despesasFixas: conta.fixas,
        despesas: conta.despesas,
        temContas: temContasDe(c),
        novoId,
      });
      // Byte a byte: as chaves e os valores, pela mesma ordem.
      expect(JSON.stringify(r.pacote)).toBe(JSON.stringify(c.pacote));
      expect(r.total).toBe(c.total);
      // Um id por registo novo, pela ordem em que aparecem no pacote.
      expect(pedidos).toHaveLength(c.total);
      // O pacote não tem `undefined` (o RTDB rejeitava-o), nem sequer numa chave que o JSON omite.
      expect(semUndefined(r.pacote)).toBe(true);
      // E aplicado à conta de partida dá o estado final escrito à mão.
      expect(aplicarPacoteImportacao(conta, r.pacote)).toEqual(estadoEsperado(c.efeito));
      // Linhas de fora: as que não entram.
      expect(linhas.filter((l) => l.acao !== "import")).toHaveLength(c.deFora);
    });
  }

  it("os ids pedem-se pela ordem da web: lançamentos, depois cargas, depois transferências", () => {
    const conta = contaDeImportacao();
    const { pedidos, novoId } = contador();
    montarPacoteImportacao({
      linhas: [
        linhaDe({
          id: 0,
          descricao: "T",
          valor: -100,
          destino: "transferencia_cartao",
          contaOrigem: CONTA_D,
          contaDestino: "Visa A",
        }),
        linhaDe({ id: 1, descricao: "C", valor: -200, destino: "carga", localCarga: "Ionity A1" }),
        linhaDe({ id: 2, descricao: "R", valor: 300, contaEscolhida: CONTA_D }),
        linhaDe({ id: 3, descricao: "D", valor: -400, contaEscolhida: CONTA_D }),
      ],
      apagar: [],
      despesasFixas: conta.fixas,
      despesas: conta.despesas,
      temContas: true,
      novoId,
    });
    expect(pedidos).toEqual(["receitas", "despesasCorrentes", "veiculo/cargas", "transferencias"]);
  });
});

describe("confirmação: o que se recusa (e então não se pede nenhum id)", () => {
  const conta = contaDeImportacao();
  const base = {
    apagar: [] as ExistenteParaDedup[],
    despesasFixas: conta.fixas,
    despesas: conta.despesas,
    temContas: true,
  };

  function recusa(linhas: LinhaAnalisada[], codigo: ErroImportacao["codigo"], extra = {}) {
    const { pedidos, novoId } = contador();
    let erro: unknown;
    try {
      montarPacoteImportacao({ ...base, ...extra, linhas, novoId });
    } catch (e) {
      erro = e;
    }
    expect(erro).toBeInstanceOf(ErroImportacao);
    expect((erro as ErroImportacao).codigo).toBe(codigo);
    return { pedidos, erro: erro as ErroImportacao };
  }

  it("um pagamento de fatura marcado para importar, sem o contexto das faturas", () => {
    const { pedidos, erro } = recusa(
      [
        linhaDe({ id: 1, descricao: "OK", valor: -100, contaEscolhida: CONTA_D }),
        LINHA_PAGAMENTO_FATURA,
      ],
      "pagamento_fatura",
    );
    expect(pedidos).toEqual([]);
    expect(erro.message).toBe(
      "Não foi possível importar o pagamento de fatura: faltam os dados das faturas. Tente de novo daqui a pouco.",
    );
  });

  it("um pagamento de fatura desmarcado não trava nada", () => {
    const { novoId } = contador();
    const r = montarPacoteImportacao({
      ...base,
      linhas: [
        { ...LINHA_PAGAMENTO_FATURA, acao: "skip" },
        linhaDe({ id: 1, descricao: "OK", valor: -100, contaEscolhida: CONTA_D }),
      ],
      novoId,
    });
    expect(Object.keys(r.pacote)).toEqual([idN(1)].map((i) => `despesasCorrentes/${i}`));
  });

  it("uma linha incompleta: lançamento sem conta (havendo contas), carga sem local, transferência sem destino", () => {
    expect(recusa([linhaDe({ id: 0, descricao: "S", valor: -100 })], "incompleta").pedidos).toEqual(
      [],
    );
    recusa([linhaDe({ id: 0, descricao: "C", valor: -100, destino: "carga" })], "incompleta");
    recusa(
      [
        linhaDe({
          id: 0,
          descricao: "T",
          valor: -100,
          destino: "transferencia_cartao",
          contaOrigem: CONTA_D,
        }),
      ],
      "incompleta",
    );
  });

  it("um caminho que seria antepassado de outro (o RTDB rejeitaria o update inteiro)", () => {
    const ex = (id: string): ExistenteParaDedup => ({
      id,
      data: "2026-07-10",
      valor: -1,
      descricao: "x",
      origem: "transferencia",
    });
    recusa([linhaDe({ id: 0, descricao: "OK", valor: -100, contaEscolhida: CONTA_D })], "caminho", {
      apagar: [ex("tX1"), ex("tX1/x")],
    });
  });

  it("apagar o mesmo caminho que se acabou de criar", () => {
    recusa([linhaDe({ id: 0, descricao: "OK", valor: -100, contaEscolhida: CONTA_D })], "caminho", {
      apagar: [{ id: idN(1), data: "2026-07-10", valor: -1, descricao: "x", origem: "despesa" }],
    });
  });
});

describe("incompletas, suspeitasDe e existentesAApagar", () => {
  const dup = duplicataDe(
    { id: "dX1", data: "2026-07-02", valor: -2500, descricao: "x", origem: "despesa" },
    { id: 7, descricao: "D", valor: -2500, contaEscolhida: CONTA_D },
  );
  const semCorrespondencia = {
    ...linhaDe({ id: 8, descricao: "R", valor: -1 }),
    decisao: "revisao" as const,
  };

  it("incompletas: sem linhas dá lista vazia e sem contas o lançamento não pede conta", () => {
    expect(incompletas(null, true)).toEqual([]);
    const l = linhaDe({ id: 0, descricao: "S", valor: -100 });
    expect(incompletas([l], true)).toEqual([l]);
    expect(incompletas([l], false)).toEqual([]);
    expect(incompletas([{ ...l, acao: "skip" }], true)).toEqual([]);
  });

  it("suspeitasDe: só duplicata provável ou revisão COM correspondência", () => {
    expect(
      suspeitasDe([dup, semCorrespondencia, linhaDe({ id: 9, descricao: "N", valor: -1 })]),
    ).toEqual([dup]);
  });

  it("existentesAApagar: só as marcadas e ainda a importar", () => {
    expect(existentesAApagar([dup], new Set([7]))).toEqual([dup.duplicata.correspondencia]);
    expect(existentesAApagar([dup], new Set())).toEqual([]);
    expect(existentesAApagar([{ ...dup, acao: "skip" }], new Set([7]))).toEqual([]);
    expect(existentesAApagar(null, new Set([7]))).toEqual([]);
  });
});

describe("podeApagarExistente: um registo ligado a parcela, fatura ou fixa pede confirmação", () => {
  const conta = contaDeImportacao();
  const exDe = (origem: ExistenteParaDedup["origem"], id: string): ExistenteParaDedup => ({
    id,
    data: "2026-07-01",
    valor: -1,
    descricao: "x",
    origem,
  });

  it("uma despesa ou receita sem origem apaga-se sem aviso", () => {
    expect(podeApagarExistente(exDe("despesa", DX1.id), conta.despesas, conta.receitas)).toBe(true);
    expect(podeApagarExistente(exDe("receita", RX1.id), conta.despesas, conta.receitas)).toBe(true);
  });

  it("cada origem liga o registo a outro", () => {
    for (const origem of ["parc", "fat", "fixa", "recon", "reemb"] as const) {
      const despesas = [{ ...DX1, origem }];
      const receitas = [{ ...RX1, origem }];
      expect(podeApagarExistente(exDe("despesa", DX1.id), despesas, [])).toBe(false);
      expect(podeApagarExistente(exDe("receita", RX1.id), [], receitas)).toBe(false);
    }
    expect(podeApagarExistente(exDe("despesa", DP1.id), conta.despesas, conta.receitas)).toBe(
      false,
    );
  });

  it("os outros domínios e um id que já não existe não pedem aviso", () => {
    for (const origem of ["carga", "despesaVeiculo", "transferencia", "despesaFixa"] as const) {
      expect(podeApagarExistente(exDe(origem, "tX1"), conta.despesas, conta.receitas)).toBe(true);
    }
    expect(podeApagarExistente(exDe("despesa", "nenhum"), conta.despesas, conta.receitas)).toBe(
      true,
    );
  });

  it("origemDoRegisto: o espelho de uma fixa diz fixa; uma despesa simples e os outros domínios não dizem nada", () => {
    expect(origemDoRegisto(exDe("despesa", "dF7"), conta.despesas, conta.receitas)).toBe("fixa");
    expect(origemDoRegisto(exDe("despesa", DP1.id), conta.despesas, conta.receitas)).toBe("parc");
    expect(origemDoRegisto(exDe("despesa", DX1.id), conta.despesas, conta.receitas)).toBe(
      undefined,
    );
    expect(origemDoRegisto(exDe("transferencia", "tX1"), conta.despesas, conta.receitas)).toBe(
      undefined,
    );
  });

  it("o aviso é o que a folha diz", () => {
    expect(AVISO_EXISTENTE_LIGADO).toBe(
      "Este registo está ligado a uma parcela, fatura ou despesa fixa. Apagá-lo pode deixar essa parcela, fatura ou despesa marcada como paga. Apagar mesmo assim?",
    );
  });

  it("o caso do existente ligado: sem apagar não toca no dP1, com apagar acrescenta o null", () => {
    const { linhas, pacoteSemApagar, pacoteComApagar } = CASO_EXISTENTE_LIGADO;
    const conta2 = contaDeImportacao();
    const comum = {
      linhas: [...linhas],
      despesasFixas: conta2.fixas,
      despesas: conta2.despesas,
      temContas: true,
    };
    expect(
      montarPacoteImportacao({ ...comum, apagar: [], novoId: contador().novoId }).pacote,
    ).toEqual(pacoteSemApagar);
    expect(
      montarPacoteImportacao({
        ...comum,
        apagar: existentesAApagar(comum.linhas, new Set([0])),
        novoId: contador().novoId,
      }).pacote,
    ).toEqual(pacoteComApagar);
  });
});

describe("tamanho e ids", () => {
  it("2000 linhas com descrições de 200 caracteres: o pacote fica abaixo de 2 MB (o limite do SDK é 16 MB)", () => {
    const conta = contaDeImportacao();
    const { novoId } = contador();
    const { pacote, total } = montarPacoteImportacao({
      linhas: linhasEnormes(2000),
      apagar: [],
      despesasFixas: conta.fixas,
      despesas: conta.despesas,
      temContas: true,
      novoId,
    });
    expect(total).toBe(2000);
    expect(Object.keys(pacote)).toHaveLength(2000);
    const bytes = new TextEncoder().encode(JSON.stringify(pacote)).length;
    expect(bytes).toBeLessThan(2 * 1024 * 1024);
  });

  it("os ids do push do SDK são de 20 caracteres [-0-9A-Za-z_] (as regras só validam o dono)", () => {
    const app = getApps().length
      ? getApp()
      : initializeApp({
          databaseURL: "https://teste-default-rtdb.firebaseio.com",
          projectId: "teste",
        });
    const bd = getDatabase(app);
    goOffline(bd);
    const ids = Array.from({ length: 50 }, () => push(ref(bd, "users/u/fin_v5/receitas")).key!);
    for (const id of ids) expect(id).toMatch(/^[-0-9A-Za-z_]{20}$/);
    expect(new Set(ids).size).toBe(50);
  });
});

describe("despesa fixa: só a folha do mês", () => {
  it("uma fixa que já não existe não produz caminhos", () => {
    const { novoId } = contador();
    const fixas: DespesaFixa[] = [];
    const conta = contaDeImportacao();
    const r = montarPacoteImportacao({
      linhas: [],
      apagar: [
        {
          id: "fx1",
          data: "2026-07-05",
          valor: -3500,
          descricao: "x",
          origem: "despesaFixa",
          mes: "2026-07",
        },
      ],
      despesasFixas: fixas,
      despesas: conta.despesas,
      temContas: true,
      novoId,
    });
    expect(r.pacote).toEqual({});
  });
});

describe("linha confirmada como despesa fixa", () => {
  const fixa: DespesaFixa = {
    id: "f1",
    descricao: "Ginasio",
    valor: 3000,
    categoria: "Saúde",
    pagoPorMes: {},
    diaVencimento: 10,
  };
  const linha = (extra: Partial<LinhaAnalisada> = {}): LinhaAnalisada => ({
    ...linhaDe({
      id: 0,
      descricao: "DEBITO DIRETO",
      destino: "lancamento",
      valor: -3000,
      data: "2026-12-11",
    }),
    sugestaoFixa: { id: "f1", descricao: "Ginasio", mes: "2026-12" },
    ...extra,
  });
  const montar = (l: LinhaAnalisada, fixas = [fixa]) =>
    montarPacoteImportacao({
      linhas: [l],
      apagar: [],
      despesasFixas: fixas,
      despesas: [],
      temContas: false,
      novoId: contador().novoId,
    }).pacote;

  it("marca o mês como pago e grava só o lançamento-espelho", () => {
    const p = montar(linha({ fixaMarcada: true }));
    expect(p["despesasFixas/f1/pagoPorMes/2026-12"]).toBe(true);
    const espelhos = Object.entries(p).filter(([k]) => k.startsWith("despesasCorrentes/"));
    expect(espelhos).toHaveLength(1);
    expect(espelhos[0][1]).toMatchObject({
      origem: "fixa",
      fixaId: "f1",
      fixaMes: "2026-12",
      data: "2026-12-11",
      valor: 3000,
    });
    expect(semUndefined(p)).toBe(true);
  });
  it("só sugerida, sem a pessoa marcar, grava a despesa normal", () => {
    const p = montar(linha());
    expect(Object.keys(p).some((k) => k.startsWith("despesasFixas/"))).toBe(false);
    expect(Object.values(p)[0]).not.toHaveProperty("origem");
  });
  it("mês já pago entretanto: cai na despesa normal", () => {
    const p = montar(linha({ fixaMarcada: true }), [{ ...fixa, pagoPorMes: { "2026-12": true } }]);
    expect(Object.keys(p).some((k) => k.startsWith("despesasFixas/"))).toBe(false);
  });
});
