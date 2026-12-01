// Caso real da prestação dividida no cartão (plano `docs/planos/dividir-prestacao-no-cartao.md`):
// a Impress em 9 × 182,03 €, com a prestação de setembro paga no AB Gold e dividida lá em
// 3 × 61,72 €. Serve aos testes de cada sítio que soma parcelas. «Hoje» é 01/12/2026.

import type { DespesaCorrente, Parcela } from "../types";

export const CARTAO_DIVISAO = "AB Gold (C)";
export const MES_REAL_DIVISAO = "2026-12";
export const HOJE_DIVISAO = "2026-12-01";

/** A compra: 9 × 182,03 € (sem resto) de maio a janeiro; só setembro pago à mão. */
export const impressOriginal: Parcela = {
  id: "impress",
  descricao: "Impress",
  total: 18203 * 9,
  numParcelas: 9,
  primeiroMes: "2026-05",
  categoria: "Saúde",
  cartao: null,
  pagoPorMes: { "2026-09": true },
};

/** A fatia no AB Gold: 3 × 61,72 € a partir de outubro, em débito direto. Aqui sem a ligação
 *  à original, como estava antes. */
const fatiaSemLigacao: Parcela = {
  id: "impress-set",
  descricao: "impress parcela setembro",
  total: 6172 * 3,
  numParcelas: 3,
  primeiroMes: "2026-10",
  categoria: "Saúde",
  cartao: CARTAO_DIVISAO,
  autoDebit: true,
  pagoPorMes: {},
};

export const impressFatia: Parcela = {
  ...fatiaSemLigacao,
  divisaoDeParcela: "impress",
  divisaoDeMes: "2026-09",
};

/** O espelho do mês pago: sem cartão, como fica depois de dividido. */
export const impressEspelhoSetembro: DespesaCorrente = {
  id: "esp-impress-09",
  descricao: "Impress",
  valor: 18203,
  data: "2026-09-15",
  categoria: "Saúde",
  origem: "parc",
  parcelaId: "impress",
  parcelaMes: "2026-09",
};

/** As duas parcelas, com a ligação da divisão. */
export const parcelasDivididas: Parcela[] = [impressOriginal, impressFatia];

/** As mesmas, sem os campos novos: o resultado de antes da divisão. */
export const parcelasSemDivisao: Parcela[] = [impressOriginal, fatiaSemLigacao];
