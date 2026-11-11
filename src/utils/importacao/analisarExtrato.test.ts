import { describe, expect, test, vi } from "vitest";
import {
  CASO_ANALISE,
  CASOS_IMPORTACAO,
  bytesDoCaso,
  extratoComLinhas,
  MSG_LINHAS_DEMAIS_CASOS,
  MSG_NENHUMA_LINHA_CASOS,
} from "../../testes/casosImportacao";
import {
  cfgExemplo,
  despesasExemplo,
  fixasExemplo,
  parcelasExemplo,
  receitasExemplo,
  transferenciasExemplo,
  veiculoExemplo,
} from "../../testes/contaExemplo";
import { contarStatus, statusDaLinha } from "../../pages/importar/agrupamento";
import { analisarExtrato, type ContaParaAnalise } from "./analisarExtrato";
import { decodificarTexto } from "./ficheiroImportacao";
import { parseExtratoCsv } from "./importacaoParser";

// O serviço de importação (de onde vem `construirExistentes`) importa o Firebase: não é preciso aqui.
vi.mock("../../services/firebase", () => ({ db: {}, auth: {} }));

const conta: ContaParaAnalise = {
  cfg: cfgExemplo,
  receitas: receitasExemplo,
  despesas: despesasExemplo,
  parcelas: parcelasExemplo,
  cargas: veiculoExemplo.cargas,
  despesasVeiculo: veiculoExemplo.despesas,
  transferencias: transferenciasExemplo,
  despesasFixas: fixasExemplo,
};

describe("decodificar e ler: os extratos fictícios dão as linhas escritas à mão", () => {
  for (const c of CASOS_IMPORTACAO) {
    test(c.nome, () => {
      expect(parseExtratoCsv(decodificarTexto(bytesDoCaso(c)))).toEqual(c.esperado);
    });
  }
});

describe("analisarExtrato", () => {
  test("sem nenhuma linha, devolve a frase de sempre", () => {
    expect(analisarExtrato([], conta)).toEqual({ ok: false, erro: MSG_NENHUMA_LINHA_CASOS });
    for (const c of CASOS_IMPORTACAO.filter((x) => x.esperado.length === 0)) {
      const r = analisarExtrato(parseExtratoCsv(decodificarTexto(bytesDoCaso(c))), conta);
      expect(r).toEqual({ ok: false, erro: MSG_NENHUMA_LINHA_CASOS });
    }
  });

  test("2000 linhas passam, 2001 não", () => {
    const ate = (n: number) => parseExtratoCsv(extratoComLinhas(n));
    const r = analisarExtrato(ate(2000), conta);
    expect(r.ok && r.linhas.length).toBe(2000);
    expect(analisarExtrato(ate(2001), conta)).toEqual({ ok: false, erro: MSG_LINHAS_DEMAIS_CASOS });
  });

  test(CASO_ANALISE.nome, () => {
    const r = analisarExtrato(parseExtratoCsv(CASO_ANALISE.texto), conta);
    if (!r.ok) throw new Error(r.erro);
    expect(r.linhas.map((l) => l.id)).toEqual([0, 1, 2]);
    CASO_ANALISE.linhas.forEach((esperada, i) => {
      const l = r.linhas[i];
      expect(l.descricao).toBe(esperada.descricao);
      expect(l.valor).toBe(esperada.valor);
      expect(l.decisao).toBe(esperada.decisao);
      expect(l.acao).toBe(esperada.acao);
      expect(l.categoriaEscolhida).toBe(esperada.categoriaEscolhida);
      expect(l.duplicata.status).toBe(esperada.duplicataStatus);
      expect(statusDaLinha(l, true)).toBe(esperada.estado);
    });
    expect(contarStatus(r.linhas, true)).toEqual({
      atencao: 2,
      duplicata: 1,
      novo: 0,
      pronto: 0,
    });
    expect(contarStatus(r.linhas, false)).toEqual(CASO_ANALISE.contagemSemContas);
  });

  test("é só leitura: não altera a conta recebida", () => {
    const antes = JSON.stringify(conta);
    analisarExtrato(parseExtratoCsv(CASO_ANALISE.texto), conta);
    expect(JSON.stringify(conta)).toBe(antes);
  });
});
