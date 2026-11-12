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
import {
  detalheDaLinha,
  mensagemDeErroPdf,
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
