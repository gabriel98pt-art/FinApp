// Criar e editar uma despesa fixa de Despesas › Fixas, em função pura: cópia de `salvarFixa` de
// `pages/Despesas.tsx` (que NÃO usa este ficheiro; a web está congelada, por isso a cópia vive na
// nativa). Mesmas frases, mesma ordem de validação e os mesmos campos (os `undefined` saem antes de
// gravar; ao editar, `pacoteCamposFixa` passa-os a `null`). Diferença de
// propósito (a mesma do Veículo): o dia do vencimento só aceita algarismos («1e1» a web lê como 10).
import type { Cents, DespesaFixa, YearMonth } from "@partilhado/types";

export interface EntradaFixaGeral {
  /** Quanto por mês, em cêntimos; `null` enquanto o campo está vazio. */
  valor: Cents | null;
  /** O campo único de descrição (a nota antiga abre junta com o nome). */
  descricao: string;
  /** O que está escrito em «Dia do vencimento»; vazio = sem dia. */
  dia: string;
  /** Vazio = a primeira categoria da conta (ou «Outros»), como a web. */
  categoria: string;
  /** Vazio = sem conta. */
  conta: string;
  /** Vazio = sem início ou sem fim. */
  inicio: YearMonth | "";
  fim: YearMonth | "";
  autoDebit: boolean;
}

/** Os campos que a folha grava; `undefined` sai do registo (como na web, que grava com `set`). */
export type CamposFixaGeral = Omit<DespesaFixa, "id" | "pagoPorMes" | "debitoFalhado">;

export type ResultadoFixaGeral =
  { ok: true; campos: CamposFixaGeral } | { ok: false; erro: string };

/** Valida e monta pela ordem e com as frases da web: valor, descrição, dia. */
export function montarFixaGeral(e: EntradaFixaGeral, categorias: string[]): ResultadoFixaGeral {
  if (e.valor === null || !Number.isSafeInteger(e.valor) || e.valor <= 0)
    return { ok: false, erro: "Valor inválido." };
  const descricao = e.descricao.trim();
  if (!descricao) return { ok: false, erro: "Descrição obrigatória." };
  const texto = e.dia.trim();
  const dia = texto === "" ? undefined : /^\d+$/.test(texto) ? Number(texto) : NaN;
  if (dia !== undefined && (!Number.isInteger(dia) || dia < 1 || dia > 31))
    return { ok: false, erro: "Dia do vencimento deve ser entre 1 e 31." };
  return {
    ok: true,
    campos: {
      descricao,
      // O campo único grava só em `descricao`: a nota antiga já veio junta ao abrir.
      nota: undefined,
      valor: e.valor,
      categoria: e.categoria || categorias[0] || "Outros",
      contaCartao: e.conta || undefined,
      diaVencimento: dia,
      inicio: e.inicio || undefined,
      fim: e.fim || undefined,
      autoDebit: e.autoDebit || undefined,
    },
  };
}

/** Como a web abre uma fixa antiga com nome E nota: os dois juntos no campo único. */
export const descricaoAoAbrir = (f: Pick<DespesaFixa, "descricao" | "nota">): string =>
  [f.descricao, f.nota].filter(Boolean).join(" — ");

/** O pacote de editar ou encerrar: SÓ os campos que mudam, cada um no seu caminho (`null` apaga),
 *  nunca `pagoPorMes` nem a fixa inteira. Diferença de propósito para a web (que reescreve a fixa):
 *  uma edição guardada sem rede e enviada tarde não apaga a marca de paga posta noutro aparelho. */
export function pacoteCamposFixa(
  atual: DespesaFixa,
  campos: Partial<CamposFixaGeral>,
): Record<string, string | number | boolean | null> {
  const pacote: Record<string, string | number | boolean | null> = {};
  for (const k of Object.keys(campos) as (keyof CamposFixaGeral)[]) {
    const v = campos[k];
    if (atual[k] !== v) pacote[`despesasFixas/${atual.id}/${k}`] = v ?? null;
  }
  return pacote;
}
