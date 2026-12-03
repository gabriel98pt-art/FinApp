// Lançamentos agendados (F5): uma despesa ou receita que a pessoa sabe que vai acontecer num dia
// futuro. Vivem em `users/{uid}/fin_v5/agendadas/{id}`, um caminho que só a nativa lê (a web
// ignora-o, por isso os totais dela não mudam). No dia, o sino pede «Confirmar»; confirmar cria o
// lançamento normal e apaga o agendado num só pacote. Aqui só há lógica pura (testada ao lado).
import type { Cents, ConfigConta, Currency, Id, IsoDate } from "@partilhado/types";
import { semIndefinidos } from "@partilhado/utils/dados/semIndefinidos";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { diasEntre } from "@partilhado/utils/lancamentos/calculos";
import {
  dataValida,
  etiquetaOuOutros,
  montarRegisto,
  validarCampos,
  type EntradaRegisto,
} from "@partilhado/utils/lancamentos/montarRegisto";

export interface Agendada {
  id: Id;
  tipo: "despesa" | "receita";
  descricao: string;
  /** Cêntimos inteiros, sempre positivos (o sinal vem do `tipo`). */
  valor: Cents;
  data: IsoDate;
  /** Categoria (despesa) ou fonte (receita). */
  etiqueta: string;
  /** Conta ou cartão; vazio = não escolhido. */
  conta: string;
  criadoEm: number;
}

export type DadosAgendada = Omit<Agendada, "id">;

export type ResultadoAgendada = { ok: true; dados: DadosAgendada } | { ok: false; erro: string };

/** Quantos avisos locais se agendam: o iOS aceita 64 por app. */
export const LIMITE_DE_AVISOS = 60;
/** A hora local a que o aviso do dia toca. */
export const HORA_DO_AVISO = 9;

/** Valida o que o formulário preencheu (as mesmas regras do registo normal) e monta o que se grava.
 *  Nunca devolve `undefined`: a conta vazia grava-se como texto vazio. */
export function montarAgendada(e: EntradaRegisto, criadoEm: number): ResultadoAgendada {
  const v = validarCampos(e);
  if ("erro" in v) return { ok: false, erro: v.erro };
  return {
    ok: true,
    dados: semIndefinidos({
      tipo: e.tipo,
      descricao: e.descricao,
      valor: v.valor,
      data: e.data,
      etiqueta: etiquetaOuOutros(e.etiqueta, e.opcoes),
      conta: e.conta,
      criadoEm,
    }),
  };
}

/** O que o banco devolve (`{id: dados}`) como lista, deixando de fora o que não tem a forma certa:
 *  um valor estranho nunca chega ao ecrã nem ao aviso. */
export function agendadasDoBanco(bruto: unknown): Agendada[] {
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) return [];
  const lista: Agendada[] = [];
  for (const [id, d] of Object.entries(bruto)) {
    const x = d as Partial<Record<keyof DadosAgendada, unknown>> | null;
    if (
      !x ||
      (x.tipo !== "despesa" && x.tipo !== "receita") ||
      typeof x.descricao !== "string" ||
      typeof x.valor !== "number" ||
      !Number.isInteger(x.valor) ||
      x.valor <= 0 ||
      typeof x.data !== "string" ||
      !dataValida(x.data) ||
      typeof x.etiqueta !== "string" ||
      typeof x.conta !== "string" ||
      typeof x.criadoEm !== "number"
    ) {
      continue;
    }
    lista.push({
      id,
      tipo: x.tipo,
      descricao: x.descricao,
      valor: x.valor,
      data: x.data,
      etiqueta: x.etiqueta,
      conta: x.conta,
      criadoEm: x.criadoEm,
    });
  }
  return lista;
}

const porDataECriacao = (a: Agendada, b: Agendada) =>
  a.data.localeCompare(b.data) || a.criadoEm - b.criadoEm;

/** As de hoje e as atrasadas, da mais antiga para a mais nova: ficam no sino até serem
 *  confirmadas ou descartadas. */
export function agendadasParaConfirmar(lista: Agendada[], hoje: IsoDate): Agendada[] {
  return lista.filter((a) => a.data <= hoje).sort(porDataECriacao);
}

/** As que ainda não chegaram ao dia, da mais próxima para a mais distante. */
export function agendadasFuturas(lista: Agendada[], hoje: IsoDate): Agendada[] {
  return lista.filter((a) => a.data > hoje).sort(porDataECriacao);
}

/** «hoje», «há 1 dia» ou «há N dias» (o mesmo tom dos lembretes do sino). */
export function detalheDaAgendada(a: Agendada, hoje: IsoDate): string {
  const dias = diasEntre(a.data, hoje);
  if (dias <= 0) return "hoje";
  return dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}

/** «DD/MM» de uma data ISO, para os avisos e o detalhe das futuras. */
export const diaEMes = (iso: IsoDate) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** O formulário de registo que o agendado preenche: a conta atual dá as listas de categorias e
 *  contas. Serve para confirmar tal como está e para abrir «Editar e confirmar». */
export function entradaDaAgendada(
  a: Agendada,
  cfg: Pick<ConfigConta, "categoriasDespesa" | "fontesReceita" | "contasCartoes">,
): EntradaRegisto {
  return {
    tipo: a.tipo,
    descricao: a.descricao,
    valor: a.valor,
    data: a.data,
    etiqueta: a.etiqueta,
    conta: a.conta,
    opcoes: a.tipo === "receita" ? cfg.fontesReceita : cfg.categoriasDespesa,
    contasCartoes: cfg.contasCartoes,
  };
}

export type ResultadoConfirmacao =
  | {
      ok: true;
      tipo: "despesa" | "receita";
      /** Caminhos relativos a `users/{uid}/fin_v5`: o lançamento novo e o agendado a `null`. */
      patch: Record<string, unknown>;
    }
  | { ok: false; erro: string };

/** O pacote que confirma `agendadaId` com o que o formulário tem agora: cria o lançamento (os
 *  mesmos `dados` que o registo normal, via `montarRegisto`) e apaga o agendado, num só `update`.
 *  `novoId` já tem de existir (nasce no telemóvel: reenviar o pacote nunca duplica). */
export function montarConfirmacaoDeEntrada(
  agendadaId: Id,
  entrada: EntradaRegisto,
  novoId: Id,
): ResultadoConfirmacao {
  const r = montarRegisto(entrada);
  if (!r.ok) return r;
  const dominio = r.tipo === "receita" ? "receitas" : "despesasCorrentes";
  return {
    ok: true,
    tipo: r.tipo,
    patch: {
      [`${dominio}/${novoId}`]: semIndefinidos(r.dados),
      [`agendadas/${agendadaId}`]: null,
    },
  };
}

export const MSG_CONTA_JA_NAO_EXISTE =
  "O cartão ou a conta deste agendado já não existe. Toque em Editar e confirmar.";

/** Confirma `a` tal como está (a data agendada fica a do lançamento). Um cartão ou conta que
 *  entretanto foi apagado não se confirma às cegas: devolve o erro e quem chama abre «Editar e
 *  confirmar». */
export function montarConfirmacao(
  a: Agendada,
  cfg: Pick<ConfigConta, "categoriasDespesa" | "fontesReceita" | "contasCartoes">,
  novoId: Id,
): ResultadoConfirmacao {
  if (a.conta && !cfg.contasCartoes.includes(a.conta)) {
    return { ok: false, erro: MSG_CONTA_JA_NAO_EXISTE };
  }
  return montarConfirmacaoDeEntrada(a.id, entradaDaAgendada(a, cfg), novoId);
}

export interface AvisoPlanificado {
  /** `agendada-{id}`: o identificador da notificação local. */
  identificador: string;
  quando: Date;
  titulo: string;
  corpo: string;
}

export const TITULO_DO_AVISO = "Confirmar lançamento";

/** Os avisos a ter agendados no sistema: as 60 mais próximas, às 9h locais do dia. Uma de hoje que
 *  já passou das 9h não se agenda (já está no sino); as atrasadas também não. `agora` é a hora
 *  local de agora. */
export function planoDeAvisos(
  lista: Agendada[],
  hoje: IsoDate,
  agora: Date,
  moeda: Currency = "EUR",
): AvisoPlanificado[] {
  const plano: AvisoPlanificado[] = [];
  for (const a of lista.filter((x) => x.data >= hoje).sort(porDataECriacao)) {
    const [ano, mes, dia] = a.data.split("-").map(Number);
    const quando = new Date(ano, mes - 1, dia, HORA_DO_AVISO, 0, 0);
    if (quando.getTime() <= agora.getTime()) continue;
    plano.push({
      identificador: `agendada-${a.id}`,
      quando,
      titulo: TITULO_DO_AVISO,
      corpo: `Hoje: ${a.descricao}, ${formatMoney(a.valor, moeda)}. Aconteceu? Abra a app para confirmar.`,
    });
    if (plano.length === LIMITE_DE_AVISOS) break;
  }
  return plano;
}
