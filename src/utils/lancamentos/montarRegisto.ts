import type { Cents, DespesaCorrente, IsoDate, Receita } from "../../types";

// Do que a pessoa preenche ao registar uma despesa ou receita simples ao que se grava. É a lógica de
// `guardar` em `layout/RegistroRapido.tsx` (sem reembolso, parcelas, veículo nem edição), em função
// pura para a app nativa. A web não a usa: continua com a sua cópia (passar a usá-la é um passo à
// parte). `src/testes/casosRegisto.ts` prova que as duas dão o mesmo pacote.

export interface EntradaRegisto {
  tipo: "despesa" | "receita";
  descricao: string;
  /** Cêntimos, ou null se o campo está vazio. */
  valor: Cents | null;
  data: IsoDate;
  /** Categoria (despesa) ou fonte (receita); vazio cai em «Outros». */
  etiqueta: string;
  /** Conta ou cartão; vazio = não escolhido. */
  conta: string;
  /** As categorias (despesa) ou fontes (receita) da configuração, para o «Outros». */
  opcoes: string[];
  /** Contas e cartões da configuração: com pelo menos uma, escolher é obrigatório. */
  contasCartoes: string[];
}

export type DadosDespesa = Omit<DespesaCorrente, "id">;
export type DadosReceita = Omit<Receita, "id">;

export type ResultadoRegisto =
  | { ok: true; tipo: "despesa"; dados: DadosDespesa }
  | { ok: true; tipo: "receita"; dados: DadosReceita }
  | { ok: false; erro: string };

/** Uma data «AAAA-MM-DD» que existe no calendário (30 de fevereiro não passa). */
export function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(`${data}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}

/** Valida e monta os dados a gravar. `conta` vazia fica `undefined` (quem grava tira-o com
 *  `semIndefinidos`: o RTDB não aceita `undefined`). A descrição vai como foi escrita, como na web.
 *  Diferença para a web: ali o campo `required` do HTML barra a descrição vazia; aqui barra-se
 *  também a que só tem espaços. */
export function montarRegisto(e: EntradaRegisto): ResultadoRegisto {
  // Número inteiro e positivo: zero não é um registo, e NaN ou fração nunca vêm do campo de dinheiro.
  if (e.valor === null || !Number.isInteger(e.valor) || e.valor <= 0) {
    return { ok: false, erro: "Valor inválido — use por exemplo 12,50." };
  }
  if (e.descricao.trim() === "") return { ok: false, erro: "Escreva uma descrição." };
  if (!dataValida(e.data)) return { ok: false, erro: "Escolha uma data válida." };
  // Todo lançamento sai de algum lugar: quem ainda não cadastrou nenhuma conta não tem o que escolher.
  if (e.contasCartoes.length > 0 && !e.conta) {
    return { ok: false, erro: "Escolha o cartão ou conta." };
  }
  // Sem escolha cai em «Outros» pelo NOME, não pela posição: as criadas em Definições entram no fim.
  const etiqueta = e.etiqueta || e.opcoes.find((o) => o === "Outros") || e.opcoes[0] || "Outros";
  const conta = e.conta || undefined;
  if (e.tipo === "receita") {
    return {
      ok: true,
      tipo: "receita",
      dados: { descricao: e.descricao, valor: e.valor, data: e.data, fonte: etiqueta, conta },
    };
  }
  return {
    ok: true,
    tipo: "despesa",
    dados: {
      descricao: e.descricao,
      valor: e.valor,
      data: e.data,
      categoria: etiqueta,
      contaCartao: conta,
    },
  };
}
