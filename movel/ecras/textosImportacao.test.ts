import { analisarExtrato } from "@partilhado/utils/importacao/analisarExtrato";
import { parseExtratoCsv } from "@partilhado/utils/importacao/importacaoParser";
import { CASO_ANALISE } from "@partilhado/testes/casosImportacao";
import {
  cfgExemplo,
  despesasExemplo,
  fixasExemplo,
  parcelasExemplo,
  receitasExemplo,
  transferenciasExemplo,
  veiculoExemplo,
} from "@partilhado/testes/contaExemplo";
import type { LinhaAnalisada } from "@partilhado/types";
import type { CodigoErroLeitor } from "../pdf/erroLeitor";
import { LINHA_PAGAMENTO_FATURA, linhaDe } from "@partilhado/testes/casosImportacaoEscrita";
import {
  contarStatusNativo,
  detalheDaLinha,
  mensagemDeErroPdf,
  pendenciasNativas,
  reconhecimentoDaLinha,
  statusNativo,
  MSG_FALHA_PDF,
  ROTULO_ESTADO,
  sugestaoDaLinha,
} from "./textosImportacao";

const r = analisarExtrato(parseExtratoCsv(CASO_ANALISE.texto), {
  cfg: cfgExemplo,
  receitas: receitasExemplo,
  despesas: despesasExemplo,
  parcelas: parcelasExemplo,
  cargas: veiculoExemplo.cargas,
  despesasVeiculo: veiculoExemplo.despesas,
  transferencias: transferenciasExemplo,
  despesasFixas: fixasExemplo,
});
if (!r.ok) throw new Error(r.erro);
const [duplicada, cinema, desconhecida] = r.linhas;

describe("sugestaoDaLinha", () => {
  it("a categoria sugerida, ou «Sem categoria»", () => {
    expect(sugestaoDaLinha(duplicada)).toBe("Alimentação");
    expect(sugestaoDaLinha(cinema)).toBe("Lazer");
    expect(sugestaoDaLinha(desconhecida)).toBe("Sem categoria");
  });

  it("uma receita sem fonte diz «Sem fonte»", () => {
    expect(sugestaoDaLinha({ ...desconhecida, tipoEscolhido: "receita" })).toBe("Sem fonte");
    expect(
      sugestaoDaLinha({ ...cinema, tipoEscolhido: "receita", categoriaEscolhida: "Salário" }),
    ).toBe("Salário");
  });

  it("os destinos especiais têm o seu nome", () => {
    const com = (destino: LinhaAnalisada["destino"]) => ({ ...cinema, destino });
    expect(sugestaoDaLinha(com("carga"))).toBe("Recarga elétrica");
    expect(sugestaoDaLinha(com("transferencia_cartao"))).toBe("Transferência");
    expect(sugestaoDaLinha(com("pagamento_fatura"))).toBe("Pagamento de fatura");
  });
});

describe("detalheDaLinha", () => {
  it("o que falta, ou com que registo se parece", () => {
    expect(detalheDaLinha(duplicada, true)).toBe("Já registado: Mercado Alimentação");
    expect(detalheDaLinha(cinema, true)).toBe("Falta conta");
    expect(detalheDaLinha(desconhecida, true)).toBe("Falta conta · Sem categoria");
    expect(detalheDaLinha(cinema, false)).toBe("");
  });
});

it("os quatro estados têm rótulo", () => {
  expect(ROTULO_ESTADO).toEqual({
    atencao: "Atenção",
    duplicata: "Duplicata",
    novo: "Novo",
    pronto: "Pronto",
  });
});

describe("mensagemDeErroPdf", () => {
  const todos: CodigoErroLeitor[] = [
    "invalido",
    "paginas",
    "itens",
    "tempo",
    "processo",
    "arranque",
    "cancelado",
    "entrada",
    "ocupado",
  ];

  it("cada motivo tem a sua frase (cancelar não diz nada)", () => {
    expect(mensagemDeErroPdf("invalido")).toBe("Não foi possível processar este PDF.");
    expect(mensagemDeErroPdf("arranque")).toBe(
      "O leitor de PDF não arrancou. Feche e volte a abrir a app.",
    );
    expect(mensagemDeErroPdf("paginas")).toBe("O PDF tem páginas demais (máximo 60).");
    expect(mensagemDeErroPdf("tempo")).toBe("O PDF demorou demais a ler. Tente de novo.");
    expect(mensagemDeErroPdf("processo")).toBe("Este PDF é pesado demais para o telemóvel.");
    expect(mensagemDeErroPdf("itens")).toBe("Este PDF é pesado demais para o telemóvel.");
    expect(mensagemDeErroPdf("cancelado")).toBe("");
    expect(mensagemDeErroPdf("ocupado")).toBe(MSG_FALHA_PDF);
  });

  it("nenhuma frase tem aspas «»", () => {
    for (const c of todos) expect(mensagemDeErroPdf(c)).not.toMatch(/[«»]/);
  });
});

describe("pendências da nativa: um pagamento de fatura marcado já não trava", () => {
  it("completo (cartão, conta e mês escolhidos): sem pendências, importa-se", () => {
    expect(pendenciasNativas(LINHA_PAGAMENTO_FATURA, true)).toEqual([]);
    expect(statusNativo(LINHA_PAGAMENTO_FATURA, true)).toBe("novo");
    expect(detalheDaLinha(LINHA_PAGAMENTO_FATURA, true)).toBe("");
  });

  it("incompleto: só as pendências da web (falta cartão)", () => {
    const p = pendenciasNativas({ ...LINHA_PAGAMENTO_FATURA, fatCartaoEscolhido: "" }, true);
    expect(p.map((x) => x.campo)).toEqual(["cartaoFatura"]);
    expect(p[0].bloqueia).toBe(true);
  });

  it("desmarcado não tem pendências; os outros destinos ficam como na web", () => {
    expect(pendenciasNativas({ ...LINHA_PAGAMENTO_FATURA, acao: "skip" }, true)).toEqual([]);
    const l = linhaDe({
      id: 1,
      descricao: "x",
      valor: -1,
      contaEscolhida: "Conta D",
      categoriaEscolhida: "Lazer",
    });
    expect(pendenciasNativas(l, true)).toEqual([]);
  });

  it("os contadores contam o pagamento completo como qualquer outra linha", () => {
    const ok = linhaDe({
      id: 2,
      descricao: "ok",
      valor: -1,
      contaEscolhida: "Conta D",
      categoriaEscolhida: "Lazer",
    });
    expect(contarStatusNativo([LINHA_PAGAMENTO_FATURA, ok], true)).toEqual({
      atencao: 0,
      duplicata: 0,
      novo: 2,
      pronto: 0,
    });
  });
});

describe("reconhecimentoDaLinha", () => {
  const base = linhaDe({ id: 0, descricao: "DEBITO DIRETO", destino: "lancamento", valor: -3000 });
  it("diz a fixa, a parcela e o pagamento de fatura; vazio sem nada", () => {
    expect(reconhecimentoDaLinha(base)).toBe("");
    expect(
      reconhecimentoDaLinha({
        ...base,
        sugestaoFixa: { id: "f1", descricao: "Ginasio", mes: "2026-12" },
      }),
    ).toBe("Parece a fixa Ginasio de dezembro");
    expect(
      reconhecimentoDaLinha({
        ...base,
        classificacao: { ...base.classificacao, motivo: "parcela (valor do mês): Frigorifico" },
      }),
    ).toBe("Parece a parcela Frigorifico");
    const fatura = { ...base, destino: "pagamento_fatura" as const };
    expect(
      reconhecimentoDaLinha({
        ...fatura,
        sugestaoFatura: { tipo: "total", cartao: "Cartao A", mes: "2026-12" },
      }),
    ).toBe("Parece pagamento total da fatura de Cartao A");
    expect(
      reconhecimentoDaLinha({
        ...fatura,
        sugestaoFatura: { tipo: "parcial", cartao: null, mes: null },
      }),
    ).toBe("Parece pagamento parcial de fatura");
  });
});
