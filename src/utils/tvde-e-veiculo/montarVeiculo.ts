import type { Abastecimento, Cents, DespesaVeiculo, IsoDate, TipoVeiculo } from "../../types";
import { dataValida, validarCampos } from "../lancamentos/montarRegisto";
import { kwhPeloCusto, litrosPeloCusto, precoKwhDoLocal, precoLitroDoLocal } from "./veiculo";

// Do que a pessoa preenche no registo rápido do veículo (abastecimento ou carga, e despesa do
// veículo) ao que se grava em `veiculo/cargas/{id}` ou `veiculo/despesas/{id}`. É a lógica dos ramos
// `carga` e `despesaVeiculo` de `guardar` em `layout/RegistroRapido.tsx`, em função pura para a
// app nativa. A web não a usa: continua com a sua cópia (passar a usá-la é um passo à parte).
// `testes/casosRegisto.ts` prova que as duas dão o mesmo pacote.
//
// Cada registo vive só na árvore do veículo, num único valor: NÃO cria nenhum lançamento financeiro
// ao lado. Os totais, as contas do mês e as faturas leem o veículo (`calcularFatura` soma as
// cargas próprias e as despesas do veículo pagas no cartão). Por isso um só `gravarValor` já é
// atómico. O registo rápido também não pede quilometragem: essa vive em `veiculo/quilometragem`.

export type Dimensao = "eletrico" | "combustao";
export type ModoCusto = "total" | "unidade";

/** A categoria fixa da despesa do veículo: é o MESMO nome da cor e do ícone únicos do veículo (nada
 *  a escolher, como na web). */
export const CATEGORIA_DESPESA_VEICULO = "Veículo";

/** «Abastecimento» vira «Carga Elétrica» no veículo 100% elétrico; no híbrido fica genérico. */
export function rotuloAbastecimento(tipoVeiculo: TipoVeiculo): string {
  return tipoVeiculo === "eletrico" ? "Carga Elétrica" : "Abastecimento";
}

/** A dimensão do abastecimento: só o híbrido pergunta; elétrico e combustão têm uma só. */
export function dimensaoDoVeiculo(
  tipoVeiculo: TipoVeiculo | undefined,
  escolhida: Dimensao,
): Dimensao {
  return tipoVeiculo === "hibrido" ? escolhida : (tipoVeiculo ?? "eletrico");
}

/** O palpite de kWh ou litros a partir do custo e do preço da carga paga MAIS RECENTE no mesmo
 *  local e na mesma dimensão (o mesmo da tela Veículo), já no formato do campo. `undefined` quando não há
 *  como adivinhar: sem custo, sem histórico naquele local, ou no modo «preço por unidade». */
export function palpiteDeQuantidade(
  cargas: Abastecimento[],
  local: string,
  custo: Cents | null,
  dimensao: Dimensao,
  modo: ModoCusto,
): string | undefined {
  if (modo !== "total" || custo === null || custo <= 0) return undefined;
  // Uma recarga grátis (preço 0) não diz o preço do posto: não pode apagar o palpite do local.
  const pagas = cargas.filter((c) => c.precoKwh !== 0 && c.precoLitro !== 0);
  if (dimensao === "eletrico") {
    const preco = precoKwhDoLocal(pagas, local);
    return preco === undefined ? undefined : kwhPeloCusto(custo, preco);
  }
  const preco = precoLitroDoLocal(pagas, local);
  return preco === undefined ? undefined : litrosPeloCusto(custo, preco);
}

/** Tamanho máximo do texto de kWh ou litros (a nativa já limitava o campo a 10 caracteres). Também
 *  é o limite das horas, viagens e % frota do TVDE (`montarSemanaTvde.ts`). */
export const MAX_CARACTERES_QUANTIDADE = 10;

/** Um número escrito normalmente, com ponto ou vírgula decimal: sem sinal, sem expoente, sem
 *  separador de milhares, sem lixo à direita. Partilhada com o TVDE (aí o 0 também vale). */
export const FORMATO_QUANTIDADE = /^(\d+([.,]\d*)?|[.,]\d+)$/;

/** Lê o campo de kWh ou de litros: número positivo, com ponto ou vírgula decimal. A web usa
 *  `parseFloat`, que aceita lixo à direita («12abc» dá 12) e notação científica («1e2» dá 100); aqui
 *  só passa um número escrito normalmente. */
export function lerQuantidade(texto: string): number | null {
  const t = texto.trim();
  // O campo não corta o que se cola (cortar em silêncio gravaria outro número): recusa-se aqui.
  if (t.length > MAX_CARACTERES_QUANTIDADE) return null;
  if (!FORMATO_QUANTIDADE.test(t)) return null;
  const n = parseFloat(t.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export interface EntradaCarga {
  dimensao: Dimensao;
  modo: ModoCusto;
  /** Cêntimos, ou null se o campo está vazio. É o CUSTO TOTAL no modo `total` e o PREÇO POR kWh ou
   *  litro no modo `unidade`. */
  valor: Cents | null;
  /** O que está escrito em «kWh» (elétrico) ou «Litros» (combustão). */
  quantidade: string;
  data: IsoDate;
  /** O local escolhido da lista de `cfg.locaisCarregamento`. */
  local: string;
  /** Cartão ou conta; vazio = não escolhido (obrigatório havendo contas, menos com valor 0). */
  conta: string;
  contasCartoes: string[];
  /** Recarga paga pela frota: fica registada, mas fora dos totais. */
  frota: boolean;
  /** Descrição livre, opcional. */
  nota?: string;
}

export type ResultadoCarga =
  { ok: true; dados: Omit<Abastecimento, "id"> } | { ok: false; erro: string };

/** Valida e monta a carga a gravar. Diferenças para a web: a data que não existe e o texto de
 *  kWh/litros que não é um número escrito normalmente são recusados (a web só tem o `required` do
 *  HTML e o `parseFloat`), e um custo que não cabe em cêntimos inteiros seguros também. Zero É
 *  válido (um carregador grátis é um abastecimento sem custo): custo 0 e preço 0.
 *
 *  Com o valor escrito a 0 (recarga paga com cashback, carregador grátis) o cartão não é
 *  obrigatório, de propósito diferente da web: não saiu dinheiro de lado nenhum. Um cartão
 *  escolhido grava-se na mesma.
 *
 *  Contas, como na web: no modo `total` o preço é `round(custo / quantidade)`; no modo `unidade` o
 *  custo é `round(quantidade * preço)`. `contaCartao` vazio fica `undefined` (quem grava tira-o com
 *  `semIndefinidos`) e `frota` só existe quando é verdadeira. */
export function montarCarga(e: EntradaCarga): ResultadoCarga {
  const unidade = e.dimensao === "eletrico" ? "kWh" : "litro";
  if (e.valor === null || !Number.isInteger(e.valor) || e.valor < 0) {
    return {
      ok: false,
      erro:
        e.modo === "unidade"
          ? `Preço/${unidade} inválido.`
          : "Valor inválido. Use por exemplo 12,50",
    };
  }
  if (!dataValida(e.data)) return { ok: false, erro: "Escolha uma data válida." };
  if (e.contasCartoes.length > 0 && !e.conta && e.valor !== 0)
    return { ok: false, erro: "Escolha o cartão ou conta." };
  const local = e.local.trim();
  if (!local) return { ok: false, erro: "Escolha o local do abastecimento." };
  const qtd = lerQuantidade(e.quantidade);
  if (qtd === null)
    return { ok: false, erro: e.dimensao === "eletrico" ? "kWh inválido." : "Litros inválido." };

  const custo = e.modo === "total" ? e.valor : Math.round(qtd * e.valor);
  const preco = e.modo === "total" ? Math.round(e.valor / qtd) : e.valor;
  if (!Number.isSafeInteger(custo) || !Number.isSafeInteger(preco)) {
    return { ok: false, erro: "Valor inválido. Use por exemplo 12,50" };
  }
  const campos =
    e.dimensao === "eletrico" ? { kwh: qtd, precoKwh: preco } : { litros: qtd, precoLitro: preco };
  return {
    ok: true,
    dados: {
      data: e.data,
      ...campos,
      custo,
      local,
      contaCartao: e.conta || undefined,
      nota: e.nota?.trim() || undefined,
      ...(e.frota ? { frota: true } : {}),
    },
  };
}

export interface EntradaDespesaVeiculo {
  descricao: string;
  /** Cêntimos, ou null se o campo está vazio. */
  valor: Cents | null;
  data: IsoDate;
  conta: string;
  contasCartoes: string[];
}

export type ResultadoDespesaVeiculo =
  { ok: true; dados: Omit<DespesaVeiculo, "id"> } | { ok: false; erro: string };

/** Valida e monta a despesa do veículo a gravar: valor inteiro e positivo, descrição obrigatória e
 *  categoria fixa. Mesmas regras de `validarCampos` (a web exige a descrição pelo `required`). */
export function montarDespesaVeiculo(e: EntradaDespesaVeiculo): ResultadoDespesaVeiculo {
  const v = validarCampos(e);
  if ("erro" in v) return { ok: false, erro: v.erro };
  return {
    ok: true,
    dados: {
      data: e.data,
      valor: v.valor,
      categoria: CATEGORIA_DESPESA_VEICULO,
      descricao: e.descricao,
      contaCartao: e.conta || undefined,
    },
  };
}
