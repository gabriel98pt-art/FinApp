import type { Cents, DespesaFixa, YearMonth } from "../../types";
import { CATEGORIA_DESPESA_VEICULO } from "./montarVeiculo";

// Criar, editar e encerrar uma despesa fixa do Veículo (P8d), em funções puras para a app nativa. É a
// lógica de `salvarFixa` e `encerrarFixa` de `pages/Veiculo.tsx`, que NÃO usa este ficheiro e mantém
// as suas cópias (ver `PENDENCIAS.md`). `testes/casosVeiculoFixasLocais.ts` prova que dão a mesma
// conta. As frases são as da web. Diferenças de propósito, a favor da conta:
//  - editar e encerrar devolvem SÓ os campos que mudam (cada um grava no seu caminho), e nunca
//    `pagoPorMes`, `contaCartao`, `autoDebit`, `inicio` nem `fim` ao editar: a web reescreve a fixa
//    inteira, e um aparelho com dados antigos apagaria a marca de «paga» feita noutro;
//  - o dia do vencimento só aceita algarismos («1e1» a web lê como 10 e grava; aqui recusa-se).

export interface EntradaFixa {
  /** Quanto por mês, em cêntimos; `null` enquanto o campo está vazio. */
  valor: Cents | null;
  /** O campo único de Descrição (a nota antiga abre junta com o nome). */
  descricao: string;
  /** O que está escrito em «Dia do vencimento»; vazio = sem dia. */
  dia: string;
}

type Validada =
  | { ok: true; descricao: string; valor: Cents; dia: number | null }
  | {
      ok: false;
      erro: string;
    };

/** Valida pela ordem e com as frases da web: valor, descrição, dia. */
function validar(e: EntradaFixa): Validada {
  if (e.valor === null || !Number.isSafeInteger(e.valor) || e.valor <= 0)
    return { ok: false, erro: "Valor inválido." };
  const descricao = e.descricao.trim();
  if (!descricao) return { ok: false, erro: "Descrição obrigatória." };
  const texto = e.dia.trim();
  if (texto === "") return { ok: true, descricao, valor: e.valor, dia: null };
  const dia = /^\d+$/.test(texto) ? Number(texto) : NaN;
  if (!Number.isInteger(dia) || dia < 1 || dia > 31)
    return { ok: false, erro: "Dia do vencimento deve ser entre 1 e 31." };
  return { ok: true, descricao, valor: e.valor, dia };
}

export type ResultadoNovaFixa =
  { ok: true; dados: Omit<DespesaFixa, "id"> } | { ok: false; erro: string };

/** A fixa nova, como a web a grava: categoria «Veículo», `pagoPorMes` vazio e SEM `inicio` (a fixa
 *  vale em todos os meses). Sem dia, a chave `diaVencimento` não existe. */
export function montarNovaFixa(e: EntradaFixa): ResultadoNovaFixa {
  const v = validar(e);
  if (!v.ok) return v;
  return {
    ok: true,
    dados: {
      descricao: v.descricao,
      valor: v.valor,
      categoria: CATEGORIA_DESPESA_VEICULO,
      pagoPorMes: {},
      ...(v.dia === null ? {} : { diaVencimento: v.dia }),
    },
  };
}

export type ResultadoEdicaoFixa =
  { ok: true; campos: Record<string, string | number | null> } | { ok: false; erro: string };

/** Os campos que a folha de editar muda, cada um para gravar no seu caminho: descrição aparada,
 *  valor, dia (`null` apaga), a nota fora (já veio junta à descrição ao abrir) e a categoria «Veículo». */
export function montarEdicaoFixa(e: EntradaFixa): ResultadoEdicaoFixa {
  const v = validar(e);
  if (!v.ok) return v;
  return {
    ok: true,
    campos: {
      descricao: v.descricao,
      valor: v.valor,
      diaVencimento: v.dia,
      nota: null,
      categoria: CATEGORIA_DESPESA_VEICULO,
    },
  };
}

/** Encerrar não apaga: só marca o último mês da fixa, e o histórico de meses pagos fica. */
export function montarEncerrarFixa(mes: YearMonth): { fim: YearMonth } {
  return { fim: mes };
}
