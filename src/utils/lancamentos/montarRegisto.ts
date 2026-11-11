import type { Cents, DespesaCorrente, Id, IsoDate, OrigemLancamento, Receita } from "../../types";

// Do que a pessoa preenche ao registar (ou editar) uma despesa ou receita simples ao que se grava. É a
// lógica de `guardar` em `layout/RegistroRapido.tsx` (com reembolso, sem parcelas), em função pura
// para a app nativa. A web não a usa: continua com a sua cópia (passar a usá-la é um passo à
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
  /** Só despesa: «isto é dinheiro que voltou». Grava o valor NEGATIVO com `origem: "reemb"` (o
   *  campo continua a pedir um número positivo; a negação acontece aqui, como na web). */
  reembolso?: boolean;
  /** Só num reembolso: a despesa que ele reduz. Opcional (um estorno solto não tem origem). */
  reembolsoDeId?: Id;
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

/** O que a despesa, a receita e a compra parcelada validam do mesmo modo: devolve o valor já
 *  garantido ou o erro. Número inteiro e positivo: zero não é um registo, e NaN ou fração nunca vêm
 *  do campo de dinheiro. Todo lançamento sai de algum lugar: quem ainda não cadastrou nenhuma conta
 *  não tem o que escolher. */
export function validarCampos(e: {
  valor: Cents | null;
  descricao: string;
  data: IsoDate;
  conta: string;
  contasCartoes: string[];
}): { valor: Cents } | { erro: string } {
  if (e.valor === null || !Number.isInteger(e.valor) || e.valor <= 0) {
    return { erro: "Valor inválido — use por exemplo 12,50." };
  }
  if (e.descricao.trim() === "") return { erro: "Escreva uma descrição." };
  if (!dataValida(e.data)) return { erro: "Escolha uma data válida." };
  if (e.contasCartoes.length > 0 && !e.conta) return { erro: "Escolha o cartão ou conta." };
  return { valor: e.valor };
}

/** Sem escolha cai em «Outros» pelo NOME, não pela posição: as criadas em Definições entram no fim. */
export function etiquetaOuOutros(etiqueta: string, opcoes: string[]): string {
  return etiqueta || opcoes.find((o) => o === "Outros") || opcoes[0] || "Outros";
}

/** Valida e monta os dados a gravar. `conta` vazia fica `undefined` (quem grava tira-o com
 *  `semIndefinidos`: o RTDB não aceita `undefined`). A descrição vai como foi escrita, como na web.
 *  Diferença para a web: ali o campo `required` do HTML barra a descrição vazia; aqui barra-se
 *  também a que só tem espaços. */
export function montarRegisto(e: EntradaRegisto): ResultadoRegisto {
  const v = validarCampos(e);
  if ("erro" in v) return { ok: false, erro: v.erro };
  const etiqueta = etiquetaOuOutros(e.etiqueta, e.opcoes);
  const conta = e.conta || undefined;
  if (e.tipo === "receita") {
    return {
      ok: true,
      tipo: "receita",
      dados: { descricao: e.descricao, valor: v.valor, data: e.data, fonte: etiqueta, conta },
    };
  }
  return {
    ok: true,
    tipo: "despesa",
    dados: {
      descricao: e.descricao,
      valor: e.reembolso ? -v.valor : v.valor,
      data: e.data,
      categoria: etiqueta,
      contaCartao: conta,
      // Sem reembolso as duas chaves nem existem: quem edita decide a `origem` (ver `montarEdicao`).
      ...(e.reembolso
        ? { origem: "reemb" as const, reembolsoDeId: e.reembolsoDeId || undefined }
        : {}),
    },
  };
}

export type ResultadoEdicao =
  | { ok: true; tipo: "despesa"; registo: DespesaCorrente }
  | { ok: true; tipo: "receita"; registo: Receita }
  | { ok: false; erro: string };

/** Pagamento de fatura: desde a P5d gere-se na folha do cartão, em Cartões (apagar o pagamento ou
 *  reabrir a fatura). A web diz «gerencie no ecrã Cartões». */
export const MSG_BLOQUEIO_EDITAR_CARTOES =
  "Pagamento de fatura — gerencie na folha do cartão, em Cartões.";
export const MSG_BLOQUEIO_APAGAR_CARTOES = MSG_BLOQUEIO_EDITAR_CARTOES;
/** Pagamento de parcela: o formulário não o edita (só se muda o cartão, noutra folha) e apaga-se
 *  pela parcela, na aba Parcelas de Cartões (a web diz «no ecrã Parcelas»). */
export const MSG_BLOQUEIO_EDITAR_PARCELA = "O pagamento de uma parcela só deixa mudar o cartão.";
export const MSG_BLOQUEIO_APAGAR_PARCELA =
  "Lançamento de parcela — gerencie na aba Parcelas, em Cartões.";

/** O que NÃO se edita nem apaga a partir de uma linha da lista (texto a mostrar), ou `null` se
 *  pode. Pagamentos de fatura e de parcela pertencem a Cartões: mexer-lhes aqui desalinharia o
 *  que os gerou (a web trava-os da mesma maneira). O de parcela só deixa trocar o cartão, como na
 *  web: quem chama `editar` trata esse caso à parte (`registo/acoesLancamento.ts`); o texto de
 *  editar fica para o formulário, que nunca o edita. Reembolso e ajuste `recon` editam-se e
 *  apagam-se, como na web. O pagamento de fatura gere-se na folha do cartão (P5d). */
export function bloqueioDeAcao(
  item: { origem?: OrigemLancamento },
  acao: "editar" | "apagar",
): string | null {
  if (item.origem === "fat") {
    return acao === "editar" ? MSG_BLOQUEIO_EDITAR_CARTOES : MSG_BLOQUEIO_APAGAR_CARTOES;
  }
  if (item.origem === "parc") {
    return acao === "editar" ? MSG_BLOQUEIO_EDITAR_PARCELA : MSG_BLOQUEIO_APAGAR_PARCELA;
  }
  return null;
}

/** O registo inteiro a gravar quando se edita `editando`: o que o formulário mostra vem de
 *  `montarRegisto`; tudo o resto (`origem`, `nota`, `recorrente`, ids de ligação à fixa, parcela,
 *  fatura…) é do registo guardado e mantém-se, como no `{ ...editando, ...dados }` da web. Em
 *  particular a `origem` não se toca: pô-la a `undefined` apagava-a (o ajuste `recon` perdia a
 *  exclusão dos totais só por ser editado). `conta` vazia fica `undefined` e sai do registo. */
export function montarEdicao(
  editando: DespesaCorrente | Receita,
  e: EntradaRegisto,
): ResultadoEdicao {
  const bloqueio = bloqueioDeAcao(editando, "editar");
  if (bloqueio) return { ok: false, erro: bloqueio };
  const r = montarRegisto(e);
  if (!r.ok) return r;
  const ehReceita = "fonte" in editando;
  if (r.tipo === "receita") {
    if (!ehReceita) return { ok: false, erro: "Este lançamento não é uma receita." };
    return { ok: true, tipo: "receita", registo: { ...editando, ...r.dados } };
  }
  if (ehReceita) return { ok: false, erro: "Este lançamento não é uma despesa." };
  // A `origem` tem três casos, e não dois (como na web): pô-la a `undefined` sempre que não é
  // reembolso apagava a que estivesse guardada (um ajuste `recon` perdia a exclusão dos totais só
  // por ser editado). Só se mexe nela quando é deste formulário: virou reembolso, ou deixou de o ser.
  const reembolso = e.reembolso === true;
  const eraReembolso = editando.origem === "reemb";
  const origem = reembolso ? ("reemb" as const) : eraReembolso ? undefined : editando.origem;
  return {
    ok: true,
    tipo: "despesa",
    registo: {
      ...editando,
      ...r.dados,
      origem,
      reembolsoDeId: reembolso ? e.reembolsoDeId || undefined : undefined,
    },
  };
}
