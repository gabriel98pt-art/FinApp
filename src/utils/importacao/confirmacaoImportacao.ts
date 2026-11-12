// Confirmar uma importação em função pura, para a app nativa: o que falta completar, o que passa
// pela folha de duplicatas, o que se apaga e, sobretudo, o PACOTE único que a confirmação grava.
// `incompletas`, `suspeitasDe` e `existentesAApagar` são cópias exatas das de
// `pages/importar/useImportacao.ts`, e `montarPacoteImportacao` põe num só `update` o que
// `confirmarImportacao` e `apagarExistentes` (`services/importacaoService.ts`) gravam em vários.
// A web NÃO as usa (anotado em `PENDENCIAS.md`); `src/testes/casosImportacaoEscrita.ts` prova que
// o pacote dá o MESMO estado final na conta.
//
// Onde a nativa difere da web, de propósito:
//  - uma despesa fixa apanhada em dois meses apaga os dois: grava só a folha `pagoPorMes/{mês}`
//    de cada um (a web reescreve o nó inteiro duas vezes a partir da mesma cópia e o segundo mês
//    volta a pôr o primeiro como pago);
//  - o pagamento de fatura NÃO se importa (é a P6d): um pacote com uma linha dessas é recusado;
//  - tudo vai num só pacote e os ids vêm de fora (`novoId`), pela mesma ordem de pedido da web.

import {
  dadosDaCarga,
  dadosDaTransferencia,
  pagamentoDaLinha,
} from "../../services/importacaoService";
import type {
  Abastecimento,
  DespesaCorrente,
  DespesaFixa,
  ExistenteParaDedup,
  LinhaAnalisada,
  Receita,
  Transferencia,
} from "../../types";
import { semIndefinidos } from "../dados/semIndefinidos";

/** As linhas marcadas para importar a que ainda falta um dado obrigatório (travam a confirmação). */
export function incompletas(linhas: LinhaAnalisada[] | null, temContas: boolean): LinhaAnalisada[] {
  return (
    linhas?.filter(
      (l) =>
        l.acao === "import" &&
        ((l.destino === "carga" && dadosDaCarga(l) === null) ||
          (l.destino === "transferencia_cartao" && dadosDaTransferencia(l) === null) ||
          (l.destino === "pagamento_fatura" && pagamentoDaLinha(l) === null) ||
          (l.destino === "lancamento" && temContas && !l.contaEscolhida.trim())),
    ) ?? []
  );
}

/** As linhas que vão entrar e se parecem com algo já registado: passam pela folha de duplicatas
 *  antes de qualquer gravação. */
export function suspeitasDe(aImportar: LinhaAnalisada[]): LinhaAnalisada[] {
  return aImportar.filter(
    (l) =>
      (l.decisao === "duplicata_provavel" || l.decisao === "revisao") &&
      l.duplicata.correspondencia,
  );
}

/** Os registos já existentes que vão ser apagados ao gravar: só os que a pessoa confirmou na folha
 *  de duplicatas (`marcadas`: ids de linha), e só de linhas que continuam marcadas para importar. */
export function existentesAApagar(
  linhas: LinhaAnalisada[] | null,
  marcadas: ReadonlySet<number>,
): ExistenteParaDedup[] {
  return (
    linhas
      ?.filter((l) => l.acao === "import" && marcadas.has(l.id) && l.duplicata.correspondencia)
      .map((l) => l.duplicata.correspondencia!) ?? []
  );
}

/** Dito à pessoa, dentro da folha de duplicatas, antes de apagar um registo ligado a outro. */
export const AVISO_EXISTENTE_LIGADO =
  "Este registo está ligado a uma parcela, fatura ou despesa fixa. Apagá-lo pode deixar essa parcela, fatura ou despesa marcada como paga. Apagar mesmo assim?";

/** Dito à pessoa quando o existente é o lançamento-espelho de uma despesa fixa paga (`origem`
 *  `fixa`): apagá-lo deixa a fixa marcada como paga, sem lançamento. */
export const AVISO_ESPELHO_DE_FIXA =
  "Este registo é o lançamento de uma despesa fixa paga. Apagá-lo deixa a despesa fixa marcada como paga, sem lançamento. Apagar mesmo assim?";

/** Dito à pessoa quando o existente é o mês pago de uma despesa fixa: desmarcá-lo deixa a fixa por
 *  pagar ao lado da despesa nova, e o planeamento pode contá-la duas vezes. */
export const AVISO_FIXA_POR_PAGAR =
  "Isto desmarca como pago o mês da despesa fixa que já está registado. A despesa fixa fica por pagar ao lado da despesa nova e pode contar duas vezes no planeamento. Não dá para desfazer só por aqui.";

/** O campo `origem` do registo (despesa ou receita) a que o existente aponta; os outros domínios e
 *  um id que já não existe não têm. */
export function origemDoRegisto(
  ex: ExistenteParaDedup,
  despesas: DespesaCorrente[],
  receitas: Receita[],
): string | undefined {
  const registo =
    ex.origem === "despesa"
      ? despesas.find((d) => d.id === ex.id)
      : ex.origem === "receita"
        ? receitas.find((r) => r.id === ex.id)
        : undefined;
  return registo?.origem;
}

/** Um registo existente que nasceu de uma parcela, de uma fatura, de uma despesa fixa, de um ajuste
 *  de reconciliação ou de um reembolso (`origem`) está ligado a esse outro registo. A web deixa
 *  apagá-lo sem avisar; a nativa pede uma confirmação explícita (não bloqueia). `true` = pode apagar
 *  sem aviso. Só despesas e receitas têm `origem`; os outros domínios não se ligam. */
export function podeApagarExistente(
  ex: ExistenteParaDedup,
  despesas: DespesaCorrente[],
  receitas: Receita[],
): boolean {
  return origemDoRegisto(ex, despesas, receitas) === undefined;
}

export type CodigoErroImportacao = "pagamento_fatura" | "incompleta" | "caminho";

/** Um motivo para NÃO gravar nada. A mensagem é para a pessoa. */
export class ErroImportacao extends Error {
  readonly codigo: CodigoErroImportacao;
  constructor(codigo: CodigoErroImportacao, mensagem: string) {
    super(mensagem);
    this.name = "ErroImportacao";
    this.codigo = codigo;
  }
}

export const MSG_PAGAMENTO_FATURA =
  "Pagamentos de fatura ainda não se importam na app: desmarque a linha e registe o pagamento em Cartões.";
export const MSG_LINHA_INCOMPLETA = "Há linhas por completar. Complete-as antes de importar.";
export const MSG_CAMINHO_REPETIDO =
  "Não foi possível montar a importação: dois registos apontam para o mesmo sítio.";

/** O domínio de cada id que a confirmação pede (relativo a `users/{uid}/fin_v5`). */
export type DominioNovoId = "receitas" | "despesasCorrentes" | "veiculo/cargas" | "transferencias";

export interface EntradaPacote {
  /** Todas as linhas do rascunho; entram as marcadas `import`. */
  linhas: LinhaAnalisada[];
  /** Os registos existentes a apagar (ver `existentesAApagar`). */
  apagar: ExistenteParaDedup[];
  despesasFixas: DespesaFixa[];
  despesas: DespesaCorrente[];
  /** Há contas ou cartões configurados: então cada lançamento tem de ter a sua (`incompletas`). */
  temContas: boolean;
  /** Pede um id novo no domínio. É chamado pela ordem da web: os lançamentos pela ordem das
   *  linhas, depois as cargas, depois as transferências. */
  novoId: (dominio: DominioNovoId) => string;
}

export interface PacoteImportacao {
  /** Caminhos relativos a `users/{uid}/fin_v5`; `null` apaga. */
  pacote: Record<string, unknown>;
  /** Quantos registos novos entram (um por linha marcada). */
  total: number;
}

/** Um pacote cujo caminho é antepassado de outro o RTDB rejeita por inteiro (`update`). */
function haCaminhoAntepassado(chaves: Set<string>): boolean {
  for (const chave of chaves) {
    const partes = chave.split("/");
    for (let n = 1; n < partes.length; n++) {
      if (chaves.has(partes.slice(0, n).join("/"))) return true;
    }
  }
  return false;
}

/** O pacote único da confirmação. Não grava nada e recusa (lança `ErroImportacao`) antes de pedir
 *  qualquer id: um pagamento de fatura marcado, uma linha incompleta, ou um caminho que seria
 *  antepassado de outro. */
export function montarPacoteImportacao(entrada: EntradaPacote): PacoteImportacao {
  const { linhas, apagar, despesasFixas, despesas, temContas, novoId } = entrada;
  const aImportar = linhas.filter((l) => l.acao === "import");
  if (aImportar.some((l) => l.destino === "pagamento_fatura")) {
    throw new ErroImportacao("pagamento_fatura", MSG_PAGAMENTO_FATURA);
  }
  if (incompletas(aImportar, temContas).length > 0) {
    throw new ErroImportacao("incompleta", MSG_LINHA_INCOMPLETA);
  }

  const pacote: Record<string, unknown> = {};

  // Os lançamentos pela ordem das linhas (`confirmarImportacao`, ~277-309).
  for (const linha of aImportar) {
    if (linha.destino !== "lancamento") continue;
    if (linha.tipoEscolhido === "receita") {
      const receita: Omit<Receita, "id"> = {
        descricao: linha.descricao,
        valor: Math.abs(linha.valor),
        data: linha.data,
        fonte: linha.categoriaEscolhida || "Outros",
        conta: linha.contaEscolhida || undefined,
        nota: linha.notaEscolhida || undefined,
      };
      pacote[`receitas/${novoId("receitas")}`] = semIndefinidos(receita);
    } else {
      const despesa: Omit<DespesaCorrente, "id"> = {
        descricao: linha.descricao,
        valor: Math.abs(linha.valor),
        data: linha.data,
        categoria: linha.categoriaEscolhida || "Outros",
        contaCartao: linha.contaEscolhida || undefined,
        nota: linha.notaEscolhida || undefined,
      };
      pacote[`despesasCorrentes/${novoId("despesasCorrentes")}`] = semIndefinidos(despesa);
    }
  }
  // Depois as cargas e as transferências, também pela ordem das linhas.
  for (const linha of aImportar) {
    if (linha.destino !== "carga") continue;
    const dados = dadosDaCarga(linha) as Omit<Abastecimento, "id">;
    pacote[`veiculo/cargas/${novoId("veiculo/cargas")}`] = semIndefinidos(dados);
  }
  for (const linha of aImportar) {
    if (linha.destino !== "transferencia_cartao") continue;
    const dados = dadosDaTransferencia(linha) as Omit<Transferencia, "id">;
    pacote[`transferencias/${novoId("transferencias")}`] = semIndefinidos(dados);
  }

  // O que se apaga: cada caminho uma só vez (uma transferência aparece com os dois sinais e o mesmo
  // registo pode bater em mais do que uma linha).
  const apagarCaminho = (caminho: string, valor: null | false) => {
    if (caminho in pacote && pacote[caminho] !== valor) {
      throw new ErroImportacao("caminho", MSG_CAMINHO_REPETIDO);
    }
    pacote[caminho] = valor;
  };
  for (const ex of apagar) {
    switch (ex.origem) {
      case "receita":
        apagarCaminho(`receitas/${ex.id}`, null);
        break;
      case "despesa":
        apagarCaminho(`despesasCorrentes/${ex.id}`, null);
        break;
      case "carga":
        apagarCaminho(`veiculo/cargas/${ex.id}`, null);
        break;
      case "despesaVeiculo":
        apagarCaminho(`veiculo/despesas/${ex.id}`, null);
        break;
      case "transferencia":
        apagarCaminho(`transferencias/${ex.id}`, null);
        break;
      case "despesaFixa": {
        const fixa = despesasFixas.find((f) => f.id === ex.id);
        if (!fixa || !ex.mes) break;
        // Só a folha do mês: dois meses da mesma fixa não se pisam.
        apagarCaminho(`despesasFixas/${fixa.id}/pagoPorMes/${ex.mes}`, false);
        for (const espelho of despesas.filter(
          (d) => d.origem === "fixa" && d.fixaId === fixa.id && d.fixaMes === ex.mes,
        )) {
          apagarCaminho(`despesasCorrentes/${espelho.id}`, null);
        }
        break;
      }
    }
  }

  if (haCaminhoAntepassado(new Set(Object.keys(pacote)))) {
    throw new ErroImportacao("caminho", MSG_CAMINHO_REPETIDO);
  }
  return { pacote, total: aImportar.length };
}
