import type { Cents, DespesaCorrente, IsoDate, OrigemLancamento, Receita } from "../../types";

// Do que a pessoa preenche ao registar (ou editar) uma despesa ou receita simples ao que se grava. É a
// lógica de `guardar` em `layout/RegistroRapido.tsx` (sem reembolso nem parcelas), em função pura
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

export type ResultadoEdicao =
  | { ok: true; tipo: "despesa"; registo: DespesaCorrente }
  | { ok: true; tipo: "receita"; registo: Receita }
  | { ok: false; erro: string };

/** Fatura e parcela têm uma frase por ação: o verbo tem de encaixar no que a pessoa tentou. */
export const MSG_BLOQUEIO_EDITAR_CARTOES = "Isto edita-se em Cartões. Por agora, use a versão web.";
export const MSG_BLOQUEIO_APAGAR_CARTOES = "Isto apaga-se em Cartões. Por agora, use a versão web.";
export const MSG_BLOQUEIO_REEMBOLSO =
  "Reembolso — a edição ainda não está nesta app. Use a versão web.";

/** O que NÃO se edita nem apaga a partir de uma linha da lista (texto a mostrar), ou `null` se
 *  pode. Pagamentos de fatura e de parcela pertencem a Cartões: mexer-lhes aqui desalinharia o
 *  que os gerou (a web trava-os da mesma maneira; ali o de parcela deixa trocar o cartão, o que
 *  aqui espera por Cartões). Reembolso (valor negativo, `origem` e `reembolsoDeId`) só se edita
 *  quando a nativa tiver o seu seletor (P4d). Apagar reembolso e ajuste `recon` pode-se, como na
 *  web. O texto de fatura e parcela é honesto: Cartões da nativa ainda é «Em breve» (P5). */
export function bloqueioDeAcao(
  item: { origem?: OrigemLancamento },
  acao: "editar" | "apagar",
): string | null {
  if (item.origem === "fat" || item.origem === "parc") {
    return acao === "editar" ? MSG_BLOQUEIO_EDITAR_CARTOES : MSG_BLOQUEIO_APAGAR_CARTOES;
  }
  if (acao === "editar" && item.origem === "reemb") return MSG_BLOQUEIO_REEMBOLSO;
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
  // Sem reembolso (travado em `bloqueioDeAcao`) não há `reembolsoDeId`; a web limpa-o na mesma.
  return {
    ok: true,
    tipo: "despesa",
    registo: { ...editando, ...r.dados, reembolsoDeId: undefined },
  };
}
