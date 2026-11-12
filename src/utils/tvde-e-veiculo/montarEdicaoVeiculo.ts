import type { Abastecimento, Cents, DespesaVeiculo, IsoDate, RegistroKm } from "../../types";
import { hojeIso } from "../lancamentos/calculos";
import { dataValida } from "../lancamentos/montarRegisto";
import {
  CATEGORIA_DESPESA_VEICULO,
  lerQuantidade,
  type Dimensao,
  type ModoCusto,
} from "./montarVeiculo";

// Editar e apagar no Veículo, e os km (P8c), em funções puras para a app nativa. É a lógica de
// `salvarCarga`, `salvarDespesa` e `salvarKm` de `pages/Veiculo.tsx`, que NÃO usa este ficheiro e
// mantém as suas cópias (ver `PENDENCIAS.md`). `testes/casosVeiculoEscrita.ts` prova que dão o
// mesmo pacote. As frases são as da web. Diferenças de propósito, todas a favor da conta:
//  - a despesa que é o espelho de uma fixa paga MANTÉM `origem`, `fixaId` e `fixaMes` (a web
//    reescreve o registo sem eles: o espelho passa a contar duas vezes e desmarcar já não o apaga);
//  - a dimensão do abastecimento (elétrico ou combustível) é a do próprio registo e não se troca
//    (a web deixa trocá-la num híbrido, o que só serve para esvaziar o registo);
//  - o kWh, os litros e os km só aceitam um número escrito normalmente (a web, com `parseFloat`,
//    aceitaria «12abc» como 12 e «1e2» como 100);
//  - a data que não existe e o custo fora de cêntimos inteiros seguros são recusados.

/** Junta o nome e a nota de um registo antigo num só campo de descrição: abrir só o nome esconderia
 *  a nota, e ao guardar ela desapareceria sem ninguém ver. */
export function juntarDescricao(nome: string | undefined, nota: string | undefined): string {
  return [nome, nota].filter(Boolean).join(" · ");
}

/** A dimensão de um abastecimento é o que ele TEM (kWh: elétrico; senão combustível), não o tipo do
 *  veículo agora. */
export function dimensaoDoAbastecimento(c: Abastecimento): Dimensao {
  return c.kwh !== undefined ? "eletrico" : "combustao";
}

/** A quantidade como o campo a mostra ao abrir: o ponto vira vírgula. */
export function quantidadeParaEditar(c: Abastecimento): string {
  const n = dimensaoDoAbastecimento(c) === "eletrico" ? c.kwh : c.litros;
  return n === undefined ? "" : String(n).replace(".", ",");
}

export interface EntradaEdicaoCarga {
  modo: ModoCusto;
  /** O CUSTO TOTAL no modo `total`, o PREÇO por kWh ou litro no modo `unidade`; null = vazio. */
  valor: Cents | null;
  /** O que está escrito em «kWh» ou «Litros». */
  quantidade: string;
  data: IsoDate;
  local: string;
  /** Vazio = sem conta (na edição não é obrigatória: um registo antigo pode não ter). */
  conta: string;
  sessao: string;
  nota: string;
  frota: boolean;
}

export type ResultadoEdicaoCarga =
  { ok: true; registo: Abastecimento } | { ok: false; erro: string };

/** Valida e monta o abastecimento editado, inteiro (o serviço reescreve o registo e tira os campos
 *  sem valor). Ordem e frases da web: local, quantidade, custo. No modo `total` o preço é
 *  `round(custo / quantidade)`; no `unidade`, o custo é `round(quantidade * preço)`. Custo zero é
 *  válido (carregador grátis). A quantidade que a pessoa não mexeu (o texto de abertura) vale como
 *  o número que o registo já tem, mesmo que seja mais comprido do que o campo aceita. */
export function montarEdicaoCarga(
  editando: Abastecimento,
  e: EntradaEdicaoCarga,
): ResultadoEdicaoCarga {
  const dimensao = dimensaoDoAbastecimento(editando);
  const eletrico = dimensao === "eletrico";
  const local = e.local.trim();
  if (!local) return { ok: false, erro: "Escolha o local." };

  const original = eletrico ? editando.kwh : editando.litros;
  const qtd =
    original !== undefined && original > 0 && e.quantidade.trim() === quantidadeParaEditar(editando)
      ? original
      : lerQuantidade(e.quantidade);
  if (qtd === null) return { ok: false, erro: eletrico ? "kWh inválido." : "Litros inválido." };

  const erroValor =
    e.modo === "total"
      ? "Custo total inválido."
      : eletrico
        ? "Preço/kWh inválido."
        : "Preço/litro inválido.";
  if (e.valor === null || !Number.isInteger(e.valor) || e.valor < 0)
    return { ok: false, erro: erroValor };
  const custo = e.modo === "total" ? e.valor : Math.round(qtd * e.valor);
  const preco = e.modo === "total" ? Math.round(e.valor / qtd) : e.valor;
  if (!Number.isSafeInteger(custo) || !Number.isSafeInteger(preco))
    return { ok: false, erro: erroValor };
  if (!dataValida(e.data)) return { ok: false, erro: "Escolha uma data válida." };

  const campos = eletrico ? { kwh: qtd, precoKwh: preco } : { litros: qtd, precoLitro: preco };
  return {
    ok: true,
    registo: {
      id: editando.id,
      data: e.data,
      ...campos,
      custo,
      local,
      contaCartao: e.conta || undefined,
      sessao: e.sessao.trim() || undefined,
      nota: e.nota.trim() || undefined,
      frota: e.frota || undefined,
    },
  };
}

export interface EntradaEdicaoDespesaVeiculo {
  /** Cêntimos; null = vazio. */
  valor: Cents | null;
  /** O campo único de descrição (`juntarDescricao` ao abrir). */
  descricao: string;
  data: IsoDate;
  /** Vazio = sem conta. */
  conta: string;
}

export type ResultadoEdicaoDespesaVeiculo =
  { ok: true; registo: DespesaVeiculo } | { ok: false; erro: string };

/** Valida e monta a despesa do veículo editada, inteira: categoria fixa «Veículo», descrição
 *  aparada e a nota fora (já veio junta à descrição ao abrir). Mantém `origem`, `fixaId` e
 *  `fixaMes` do registo: o espelho de uma fixa paga continua a ser o espelho dela. */
export function montarEdicaoDespesaVeiculo(
  editando: DespesaVeiculo,
  e: EntradaEdicaoDespesaVeiculo,
): ResultadoEdicaoDespesaVeiculo {
  if (e.valor === null || !Number.isSafeInteger(e.valor) || e.valor <= 0)
    return { ok: false, erro: "Valor inválido." };
  const descricao = e.descricao.trim();
  if (!descricao) return { ok: false, erro: "Descrição obrigatória." };
  if (!dataValida(e.data)) return { ok: false, erro: "Escolha uma data válida." };
  return {
    ok: true,
    registo: {
      id: editando.id,
      data: e.data,
      valor: e.valor,
      categoria: CATEGORIA_DESPESA_VEICULO,
      descricao,
      contaCartao: e.conta || undefined,
      nota: undefined,
      origem: editando.origem,
      fixaId: editando.fixaId,
      fixaMes: editando.fixaMes,
    },
  };
}

export interface EntradaKm {
  /** O que está escrito no campo «Km». */
  km: string;
  /** Vazio = hoje (`hojeIso`). */
  data?: IsoDate;
  nota?: string;
}

export type ResultadoKm = { ok: true; dados: Omit<RegistroKm, "id"> } | { ok: false; erro: string };

/** Valida e monta um registo de quilometragem: km maior que zero, escrito normalmente (com ponto ou
 *  vírgula decimal; «12abc», «1e2», «-5» e «0» recusam-se), data por omissão hoje e nota aparada
 *  (sem nota, a chave não existe). */
export function montarKm(e: EntradaKm): ResultadoKm {
  const km = lerQuantidade(e.km);
  if (km === null) return { ok: false, erro: "Km inválido." };
  const data = e.data || hojeIso();
  if (!dataValida(data)) return { ok: false, erro: "Escolha uma data válida." };
  const nota = e.nota?.trim();
  return { ok: true, dados: { km, data, ...(nota ? { nota } : {}) } };
}

/** O texto do campo «Km» ao editar: o ponto vira vírgula, como na web. */
export function kmParaEditar(k: RegistroKm): string {
  return String(k.km).replace(".", ",");
}
