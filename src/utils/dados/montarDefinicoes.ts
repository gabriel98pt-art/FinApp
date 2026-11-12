// As escolhas de Definições › Geral e Registo que a app nativa valida antes de gravar (P9a):
// moeda, início da semana e tipo de veículo. As listas são as de `pages/Definicoes.tsx`; a web
// continua com as suas cópias e o `Seletor` só oferece estes valores, por isso aqui a recusa serve
// de guarda para um valor que não veio da lista (uma chamada direta, uma versão antiga da app).
import { TIPOS_VEICULO } from "../../constants/veiculoPadrao";
import type { Currency, Theme, TipoVeiculo } from "../../types";

export const MOEDAS: { valor: Currency; rotulo: string }[] = [
  { valor: "EUR", rotulo: "Euro (€)" },
  { valor: "BRL", rotulo: "Real (R$)" },
  { valor: "USD", rotulo: "Dólar ($)" },
  { valor: "GBP", rotulo: "Libra (£)" },
];

/** Nomes por extenso, na ordem de `Date#getDay()` (0 = domingo). */
export const DIAS_SEMANA_NOMES = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export const OPCOES_TEMA: { valor: Theme; rotulo: string }[] = [
  { valor: "system", rotulo: "Sistema" },
  { valor: "dark", rotulo: "Escuro" },
  { valor: "light", rotulo: "Claro" },
];

export const MSG_VALOR_INVALIDO = "Valor inválido.";

export type ResultadoDefinicao<T> = { ok: true; valor: T } | { ok: false; erro: string };

/** A moeda tem de ser uma das quatro da lista. */
export function montarMoeda(valor: unknown): ResultadoDefinicao<Currency> {
  const moeda = MOEDAS.find((m) => m.valor === valor);
  return moeda ? { ok: true, valor: moeda.valor } : { ok: false, erro: MSG_VALOR_INVALIDO };
}

/** O dia de início da semana: inteiro de 0 (domingo) a 6 (sábado), como número ou como texto
 *  («1»), que é o que o `Seletor` devolve. «01», « 1» ou «1.0» recusam-se. */
export function montarInicioSemana(valor: unknown): ResultadoDefinicao<number> {
  const dia = typeof valor === "string" && /^[0-6]$/.test(valor) ? Number(valor) : valor;
  return typeof dia === "number" && Number.isInteger(dia) && dia >= 0 && dia <= 6
    ? { ok: true, valor: dia }
    : { ok: false, erro: MSG_VALOR_INVALIDO };
}

/** O tipo de veículo tem de ser um dos três da lista. */
export function montarTipoVeiculo(valor: unknown): ResultadoDefinicao<TipoVeiculo> {
  const tipo = TIPOS_VEICULO.find((t) => t.valor === valor);
  return tipo ? { ok: true, valor: tipo.valor } : { ok: false, erro: MSG_VALOR_INVALIDO };
}
