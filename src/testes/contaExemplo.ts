// Uma conta de exemplo com datas fixas, para provar que a web e a app nativa chegam aos mesmos
// números (`utils/lancamentos/kpisDeLista.test.ts`, `movel/ecras/paridade.test.tsx`). «Hoje» é
// 15/07/2026: nada aqui depende do relógio.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type {
  ConfigConta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  EventoCalendario,
  Parcela,
  Receita,
  Transferencia,
} from "../types";

export const HOJE_EXEMPLO = "2026-07-15";
export const MES_EXEMPLO = "2026-07";

export const cfgExemplo: ConfigConta = {
  ...CONFIG_PADRAO,
  contasCartoes: ["Conta", "Visa"],
  tipoCartao: { Conta: "debit", Visa: "credit" },
  diaVencimentoFatura: { Visa: 25 },
  diaFechamentoFatura: { Visa: 20 },
  orcamentos: { Alimentação: 30000, Lazer: 10000 },
  diaInicioSemana: 1,
};

export const receitasExemplo: Receita[] = [
  { id: "r1", descricao: "Salário", valor: 200000, data: "2026-07-01", fonte: "Salário" },
  { id: "r2", descricao: "Projeto", valor: 45000, data: "2026-07-10", fonte: "Freelance" },
  { id: "r3", descricao: "Salário", valor: 200000, data: "2026-06-01", fonte: "Salário" },
  { id: "r4", descricao: "Projeto", valor: 30000, data: "2026-06-18", fonte: "Freelance" },
  { id: "r5", descricao: "Salário", valor: 190000, data: "2026-05-02", fonte: "Salário" },
  {
    id: "r6",
    descricao: "Ajuste",
    valor: 999,
    data: "2026-07-03",
    fonte: "Salário",
    origem: "recon",
  },
];

export const despesasExemplo: DespesaCorrente[] = [
  { id: "d1", descricao: "Mercado", valor: 28000, data: "2026-07-04", categoria: "Alimentação" },
  { id: "d2", descricao: "Cinema", valor: 9500, data: "2026-07-08", categoria: "Lazer" },
  {
    id: "d3",
    descricao: "Roupa",
    valor: 12000,
    data: "2026-07-09",
    categoria: "Compras",
    contaCartao: "Visa",
  },
  { id: "d4", descricao: "Mercado", valor: 21000, data: "2026-06-12", categoria: "Alimentação" },
  { id: "d5", descricao: "Restaurante", valor: 7000, data: "2026-06-20", categoria: "Alimentação" },
  { id: "d6", descricao: "Mercado", valor: 18000, data: "2026-05-11", categoria: "Alimentação" },
  {
    id: "d7",
    descricao: "Pagamento da fatura",
    valor: 15000,
    data: "2026-07-05",
    categoria: "Cartão de Crédito",
    origem: "fat",
  },
  { id: "d8", descricao: "Jantar", valor: 8000, data: "2026-07-14", categoria: "Alimentação" },
];

export const fixasExemplo: DespesaFixa[] = [
  {
    id: "f1",
    descricao: "Renda",
    valor: 60000,
    categoria: "Casa",
    diaVencimento: 5,
    pagoPorMes: { "2026-07": true, "2026-06": true, "2026-05": true },
  },
  {
    id: "f2",
    descricao: "Ginásio",
    valor: 3500,
    categoria: "Saúde",
    diaVencimento: 20,
    pagoPorMes: {},
  },
  {
    id: "f3",
    descricao: "Streaming",
    valor: 1200,
    categoria: "Lazer",
    contaCartao: "Visa",
    diaVencimento: 12,
    pagoPorMes: {},
  },
];

export const parcelasExemplo: Parcela[] = [
  {
    id: "p1",
    descricao: "Telemóvel",
    total: 90000,
    numParcelas: 3,
    primeiroMes: "2026-06",
    categoria: "Compras",
    diaVencimento: 18,
    pagoPorMes: { "2026-06": true },
  },
  {
    id: "p2",
    descricao: "Sofá",
    total: 60000,
    numParcelas: 6,
    primeiroMes: "2026-07",
    categoria: "Casa",
    cartao: "Visa",
    autoDebit: true,
    pagoPorMes: {},
  },
];

export const transferenciasExemplo: Transferencia[] = [];

export const veiculoExemplo: DadosVeiculo = {
  cargas: [
    {
      id: "c1",
      data: "2026-07-06",
      kwh: 40,
      precoKwh: 25,
      custo: 1000,
      local: "Casa",
    },
  ],
  despesas: [{ id: "v1", data: "2026-07-07", valor: 4500, categoria: "Seguro" }],
  despesasFixas: [],
  quilometragem: [],
};

export const eventosExemplo: EventoCalendario[] = [
  { id: "e1", titulo: "Dentista", data: "2026-07-17", valor: 6000 },
  { id: "e2", titulo: "Aniversário", data: "2026-07-20" },
  { id: "e3", titulo: "IRS", data: "2026-08-02", valor: 12000 },
];
