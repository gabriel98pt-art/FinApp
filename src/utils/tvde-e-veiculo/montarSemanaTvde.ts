import type {
  Cents,
  ConfigTvde,
  DadosTvde,
  DespesaTvde,
  IsoDate,
  SemanaTvde,
  YearMonth,
} from "../../types";
import { FORMATO_QUANTIDADE, MAX_CARACTERES_QUANTIDADE } from "./montarVeiculo";
import { calcularSemana } from "./tvde";

// Registar, editar e apagar o que o TVDE guarda (P8e), em funções puras para a app nativa: a
// semana, a Segurança Social por mês e as despesas do TVDE. É a lógica de `FormSemana` e dos
// formulários dos Extras de `pages/Tvde.tsx`, que NÃO usa este ficheiro e mantém as suas cópias
// (ver `PENDENCIAS.md`). `testes/casosTvdeEscrita.ts` prova que dão o mesmo pacote. A fórmula
// (`calcularSemana`) não se toca: aqui só se guardam as ENTRADAS (cêntimos inteiros, horas e % como
// número decimal); as frações de cêntimo só nascem ao calcular e só se arredondam ao mostrar.
//
// Diferenças de propósito para a web, a favor da conta (a web aceita o que aqui se recusa):
//  - horas, viagens e % frota só aceitam um número escrito normalmente («12abc» e «1e2» recusam-se;
//    a web lê 12 e 100), no máximo 10 caracteres, sem negativos;
//  - viagens só aceitam algarismos («7,5» a web grava 7);
//  - a % frota vazia recusa (a web grava 0 %, o que muda o dinheiro em silêncio) e acima de 100
//    também;
//  - a Segurança Social vazia recusa e uma despesa só com espaços na descrição recusa (a web grava
//    a descrição sem a aparar).

/** Os sete campos de euros de uma semana, pela ordem e com os nomes da web. */
export const CAMPOS_DINHEIRO_SEMANA = [
  ["fat", "Faturação"],
  ["port", "Portagens"],
  ["alu", "Aluguel"],
  ["recF", "Recarga frota"],
  ["extra", "Extra"],
  ["gorj", "Gorjetas (não entram no lucro)"],
  ["recP", "Recarga própria"],
] as const;

export type CampoDinheiroSemana = (typeof CAMPOS_DINHEIRO_SEMANA)[number][0];

/** O que a folha da semana mostra: dinheiro em cêntimos (`null` = campo vazio) e três textos. */
export interface CamposSemana {
  valores: Record<CampoDinheiroSemana, Cents | null>;
  horas: string;
  viag: string;
  pct: string;
  teste: boolean;
}

export const MSG_SEMANA_JA_NAO_EXISTE = "Esta semana já não existe.";
export const MSG_SEMANA_LANCADA = "Desfaça o lançamento antes de apagar a semana.";
export const msgSemanaJaRegistada = (n: number) =>
  `A semana ${n} já foi registada. Abra-a para editar.`;

/** Pode guardar-se a semana `n`? Olha para a conta como está NESTE instante: «criar» recusa se a
 *  semana já existe (outro aparelho a registou entretanto: nunca se pisa), «editar» recusa se já não
 *  existe (não se ressuscita). Devolve a frase da recusa, ou `null`. */
export function semanaPodeGuardar(
  dados: Pick<DadosTvde, "semanas">,
  n: number,
  modo: "criar" | "editar",
): string | null {
  if (!Number.isInteger(n) || n < 1) return MSG_SEMANA_JA_NAO_EXISTE;
  const existe = dados.semanas[String(n)] !== undefined;
  if (modo === "criar" && existe) return msgSemanaJaRegistada(n);
  if (modo === "editar" && !existe) return MSG_SEMANA_JA_NAO_EXISTE;
  return null;
}

/** Pode apagar-se a semana `n`? Não, se já não existe ou se a receita dela está registada nas
 *  finanças (a receita ficaria sem semana: primeiro desfaz-se o lançamento, como na web). Devolve a
 *  frase da recusa, ou `null`. */
export function semanaPodeApagar(
  dados: Pick<DadosTvde, "semanas" | "lancamentos">,
  n: number,
): string | null {
  if (dados.semanas[String(n)] === undefined) return MSG_SEMANA_JA_NAO_EXISTE;
  if (dados.lancamentos[String(n)]) return MSG_SEMANA_LANCADA;
  return null;
}

export const MSG_SEMANA_JA_REGISTADA = "Semana já registada nas finanças.";
export const MSG_SEMANA_INEXISTENTE = "Semana inexistente.";
export const MSG_SEM_CONTA_DESTINO =
  "Configure a conta destino da receita (aba Extras) antes de registar.";
export const MSG_CONTA_DESTINO_JA_NAO_EXISTE =
  "A conta destino já não existe. Escolha outra na aba Extras.";
export const MSG_SEM_RECEITA = "Esta semana não tem receita para registar.";

export type ResultadoReceita = { ok: true; valor: Cents } | { ok: false; erro: string };

/** Pode registar-se a receita da semana `n` nas finanças, e de quanto? O valor é o da web
 *  (`lancarReceitaSemana`): `Math.round(calcularSemana(...).receita)`, a RECEITA e não o lucro.
 *  Recusa, por esta ordem: já registada, semana inexistente, sem conta destino, conta destino que
 *  já não está em `contasCartoes` (a receita ficaria numa conta que não existe) e valor que, depois
 *  de arredondado, é 0 ou negativo (a web lança-o na mesma, e um valor negativo tira dinheiro aos
 *  totais: pergunta 41). `Math.round` tal e qual: -0,5 dá -0 (recusa, a web grava 0), -1,5 dá -1 e
 *  100,5 dá 101. Olha para a conta como está NESTE instante; quem chama confirma depois. */
export function receitaParaLancar(
  dados: Pick<DadosTvde, "semanas" | "lancamentos" | "cfg">,
  contasCartoes: readonly string[],
  n: number,
): ResultadoReceita {
  if (dados.lancamentos[String(n)]) return { ok: false, erro: MSG_SEMANA_JA_REGISTADA };
  const semana = dados.semanas[String(n)];
  if (!semana) return { ok: false, erro: MSG_SEMANA_INEXISTENTE };
  const conta = dados.cfg.contaReceita;
  if (!conta) return { ok: false, erro: MSG_SEM_CONTA_DESTINO };
  if (!contasCartoes.includes(conta)) return { ok: false, erro: MSG_CONTA_DESTINO_JA_NAO_EXISTE };
  const valor = Math.round(calcularSemana(semana, dados.cfg.pctFrota).receita);
  // `!(valor > 0)` também apanha o -0 e um NaN de dados estragados.
  if (!(valor > 0)) return { ok: false, erro: MSG_SEM_RECEITA };
  return { ok: true, valor };
}

/** Decimal para o campo: vírgula, como se escreve em português. */
const comVirgula = (n: number) => String(n).replace(".", ",");

/** O que a folha traz ao abrir: cópia do reinício de `FormSemana`, com o mesmo `??` e o mesmo
 *  `|| null`. A semana guardada manda sempre, incluindo um 0 (um `recP` de 0 guardado fica 0, não
 *  volta a ser a sugestão); só um campo EM FALTA usa o aluguel da configuração (`alu`) ou a recarga
 *  sugerida pelas cargas do veículo (`recP`). `recargaAuto` é `null` com o veículo por carregar:
 *  então não há sugestão e o campo começa vazio. Horas e % saem com vírgula. */
export function valoresIniciaisDaSemana(
  existente: SemanaTvde | undefined,
  cfg: Pick<ConfigTvde, "aluguel" | "pctFrota">,
  recargaAuto: Cents | null,
): CamposSemana {
  const valores = {} as CamposSemana["valores"];
  for (const [k] of CAMPOS_DINHEIRO_SEMANA) {
    const c = existente?.[k] ?? (k === "alu" ? cfg.aluguel : k === "recP" ? (recargaAuto ?? 0) : 0);
    valores[k] = c || null;
  }
  return {
    valores,
    horas: existente?.horas ? comVirgula(existente.horas) : "",
    viag: existente?.viag ? String(existente.viag) : "",
    pct: comVirgula(existente?.pct ?? cfg.pctFrota),
    teste: existente?.teste ?? false,
  };
}

/** A semana que o «+» abre: a seguinte à última registada (segue a sequência, não o calendário, que
 *  muda sozinho e salta buracos); sem nenhuma, a semana de hoje. `numeros` vem por ordem crescente
 *  (`numerosDasSemanas`). */
export function proximaSemanaFalta(numeros: number[], semanaAtual: number): number {
  return numeros.length ? numeros[numeros.length - 1] + 1 : semanaAtual;
}

/** Um número decimal não negativo escrito normalmente, ou `null`. Aceita o 0 (a `lerQuantidade` do
 *  veículo recusa-o). */
function lerNumero(texto: string): number | null {
  const t = texto.trim();
  // O campo não corta o que se cola (cortar em silêncio gravaria outro número): recusa-se aqui.
  if (t.length > MAX_CARACTERES_QUANTIDADE || !FORMATO_QUANTIDADE.test(t)) return null;
  const n = parseFloat(t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export type ResultadoSemana = { ok: true; semana: SemanaTvde } | { ok: false; erro: string };

/** Valida e monta a semana, com as MESMAS chaves e valores que a web para entradas válidas: dinheiro
 *  vazio vale 0, horas e viagens vazias valem 0, e `teste` grava-se sempre (também `false`).
 *  Recusa, por esta ordem: dinheiro que não seja cêntimos inteiros seguros e não negativos, horas,
 *  viagens, % frota. */
export function montarSemana(e: CamposSemana): ResultadoSemana {
  const semana: SemanaTvde = {
    fat: 0,
    port: 0,
    alu: 0,
    recF: 0,
    extra: 0,
    gorj: 0,
    recP: 0,
    horas: 0,
    viag: 0,
    pct: 0,
    teste: e.teste,
  };
  for (const [k] of CAMPOS_DINHEIRO_SEMANA) {
    const c = e.valores[k];
    if (c === null) continue;
    if (!Number.isSafeInteger(c) || c < 0) return { ok: false, erro: "Valor inválido." };
    semana[k] = c;
  }
  if (e.horas.trim() !== "") {
    const h = lerNumero(e.horas);
    if (h === null) return { ok: false, erro: "Horas inválidas." };
    semana.horas = h;
  }
  const viag = e.viag.trim();
  if (viag !== "") {
    const v =
      viag.length <= MAX_CARACTERES_QUANTIDADE && /^\d+$/.test(viag) ? Number(viag) : Number.NaN;
    if (!Number.isSafeInteger(v)) return { ok: false, erro: "Viagens inválidas." };
    semana.viag = v;
  }
  if (e.pct.trim() === "") return { ok: false, erro: "Escreva a % frota." };
  const pct = lerNumero(e.pct);
  if (pct === null) return { ok: false, erro: "% frota inválida." };
  if (pct > 100) return { ok: false, erro: "A % frota vai de 0 a 100." };
  semana.pct = pct;
  return { ok: true, semana };
}

export type ResultadoSegMes =
  { ok: true; mes: YearMonth; valor: Cents | null } | { ok: false; erro: string };

/** A Segurança Social de um mês de pagamento: vazio recusa; 0 apaga (`valor` fica `null`, que é o
 *  que `definirSegMes` espera para tirar a chave). */
export function montarSegMes(e: { mes: YearMonth; valor: Cents | null }): ResultadoSegMes {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(e.mes)) return { ok: false, erro: "Escolha um mês válido." };
  if (e.valor === null) return { ok: false, erro: "Escreva o valor." };
  if (!Number.isSafeInteger(e.valor) || e.valor < 0) return { ok: false, erro: "Valor inválido." };
  return { ok: true, mes: e.mes, valor: e.valor === 0 ? null : e.valor };
}

/** Máximo da descrição de uma despesa do TVDE (o campo já limita a 120). */
export const MAX_DESCRICAO_DESPESA_TVDE = 120;

export type ResultadoDespesaTvde =
  { ok: true; dados: Omit<DespesaTvde, "id"> } | { ok: false; erro: string };

/** A despesa do TVDE: valor inteiro maior que zero («Valor inválido.», como a web), descrição
 *  aparada e obrigatória e a data de HOJE (quem chama passa `hojeIso()`). */
export function montarDespesaTvde(e: {
  valor: Cents | null;
  descricao: string;
  hoje: IsoDate;
}): ResultadoDespesaTvde {
  if (e.valor === null || !Number.isSafeInteger(e.valor) || e.valor <= 0)
    return { ok: false, erro: "Valor inválido." };
  const descricao = e.descricao.trim();
  if (!descricao) return { ok: false, erro: "Descrição obrigatória." };
  if (descricao.length > MAX_DESCRICAO_DESPESA_TVDE)
    return { ok: false, erro: "Descrição demasiado longa." };
  return { ok: true, dados: { data: e.hoje, descricao, valor: e.valor } };
}
