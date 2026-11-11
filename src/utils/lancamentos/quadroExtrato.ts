// O extrato de Transações de um mês, para a app nativa: o feed já filtrado, o texto de cada linha
// e os blocos de um dia com o total do dia. A web (`pages/Transacoes.tsx`) junta estas contas
// dentro do componente; a nativa não pode importar componentes, por isso a junção vive aqui, com
// teste e sem nada de interface. NÃO há cálculo novo: só `transacoesDoMes`, `filtrarTransacoes`,
// `entraDinheiro` e `agruparPorDia`, chamados como a página os chama. A web continua com a sua cópia.
//
// Uma diferença de propósito: o total do dia é o do dia INTEIRO. A web agrupa só as linhas da
// página que está a mostrar, por isso um dia partido entre duas páginas de 15 mostra em cada uma
// o total só das suas linhas; aqui o «Ver mais» não pode mudar um total que já estava à vista.

import type { Cents, IsoDate, YearMonth } from "../../types";
import { agruparPorDia, rotuloDoDia } from "./agruparPorDia";
import {
  entraDinheiro,
  filtrarTransacoes,
  transacoesDoMes,
  type DadosTransacoes,
  type Transacao,
} from "./transacoes";

export interface FiltrosExtrato {
  /** «», «Receita», «Despesa», «Transferência interna» ou o nome de uma categoria de despesa. */
  categoria: string;
  /** O id da conta ou cartão; «» é todas. */
  conta: string;
  busca: string;
  de: IsoDate | "";
  ate: IsoDate | "";
}

export const FILTROS_VAZIOS: FiltrosExtrato = {
  categoria: "",
  conta: "",
  busca: "",
  de: "",
  ate: "",
};

/** Há algum filtro em uso? Uma busca só com espaços não conta. */
export function filtroAtivo(f: FiltrosExtrato): boolean {
  return (
    f.categoria !== "" || f.conta !== "" || f.busca.trim() !== "" || f.de !== "" || f.ate !== ""
  );
}

/** Quantos dos três botões do painel (categoria, conta, período) estão em uso. A busca não conta:
 *  tem o seu campo à vista. */
export function filtrosDoPainel(f: FiltrosExtrato): number {
  return (f.categoria ? 1 : 0) + (f.conta ? 1 : 0) + (f.de || f.ate ? 1 : 0);
}

export interface Extrato {
  /** O mês inteiro, sem filtro. */
  todas: Transacao[];
  /** O que passa nos filtros, pela mesma ordem (mais recente primeiro). */
  filtradas: Transacao[];
}

export function extratoDoMes(p: {
  dados: DadosTransacoes;
  mes: YearMonth;
  mesAtual: YearMonth;
  hoje: IsoDate;
  nomeDaConta: (id: string) => string;
  filtros: FiltrosExtrato;
}): Extrato {
  const { dados, mes, mesAtual, hoje, nomeDaConta, filtros } = p;
  const todas = transacoesDoMes(dados, mes, mesAtual, hoje, nomeDaConta);
  // O período só vale dentro do mês mostrado: ao mudar de mês, datas do mês anterior deixam de
  // contar em vez de esvaziarem a lista sem explicação.
  const de = filtros.de.slice(0, 7) === mes ? filtros.de : "";
  const ate = filtros.ate.slice(0, 7) === mes ? filtros.ate : "";
  return {
    todas,
    filtradas: filtrarTransacoes(todas, filtros.categoria, filtros.conta, {
      busca: filtros.busca,
      de,
      ate,
    }),
  };
}

/** A segunda linha de uma linha do extrato: «Categoria · nota · conta», sem partes vazias. */
export function detalheDaTransacao(t: Transacao, nomeDaConta: (id: string) => string): string {
  return [
    t.pagamentoFatura ? "Pagamento de fatura" : t.combustivel ? "Carga" : t.categoria,
    t.nota,
    t.conta ? nomeDaConta(t.conta) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export interface LinhaDoExtrato {
  chave: string;
  refId: string;
  origem: Transacao["origem"];
  titulo: string;
  detalhe: string;
  categoria?: string;
  /** O dinheiro entrou (um reembolso conta como entrada). */
  entrada: boolean;
  /** Sempre positivo: o sinal é da `entrada`. */
  valor: Cents;
  /** Receita ou despesa corrente: as únicas com Editar e Apagar. */
  editavel: boolean;
  transacao: Transacao;
}

export interface DiaDoExtrato {
  dia: IsoDate;
  /** «Sexta, 24 out». */
  rotulo: string;
  /** O que entrou menos o que saiu no dia INTEIRO (positivo entrou mais). */
  liquido: Cents;
  /** Com um movimento só, o total repetiria o valor da linha. */
  mostrarTotal: boolean;
  linhas: LinhaDoExtrato[];
}

const liquidoDe = (itens: Transacao[]): Cents =>
  itens.reduce((s, t) => s + (entraDinheiro(t) ? 1 : -1) * Math.abs(t.valor), 0);

/** Os primeiros `limite` movimentos, em blocos de um dia. */
export function diasDoExtrato(
  filtradas: Transacao[],
  limite: number,
  nomeDaConta: (id: string) => string,
): DiaDoExtrato[] {
  const doDia = new Map<IsoDate, Transacao[]>();
  for (const t of filtradas) doDia.set(t.data, [...(doDia.get(t.data) ?? []), t]);
  return agruparPorDia(filtradas.slice(0, limite)).map((g) => {
    const inteiro = doDia.get(g.dia) ?? g.itens;
    return {
      dia: g.dia,
      rotulo: rotuloDoDia(g.dia),
      liquido: liquidoDe(inteiro),
      mostrarTotal: inteiro.length >= 2,
      linhas: g.itens.map((t) => ({
        chave: t.chave,
        refId: t.refId,
        origem: t.origem,
        titulo: t.titulo,
        detalhe: detalheDaTransacao(t, nomeDaConta),
        categoria: t.categoria,
        entrada: entraDinheiro(t),
        valor: Math.abs(t.valor),
        editavel: t.origem === "receita" || t.origem === "despesa",
        transacao: t,
      })),
    };
  });
}
