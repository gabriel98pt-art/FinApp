// A conta FICTÍCIA dos testes das categorias e das fontes (P9e): 3 categorias, 2 fontes, e o nome
// «Mercado» / «Salário» com ícone, cor e teto, usado por uma despesa, uma fixa, uma fixa e uma
// despesa do veículo, uma parcela e uma receita. Só para testes.
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { ConfigConta, DadosVeiculo } from "@partilhado/types";
import { CORES_GRELHA } from "@partilhado/utils/dados/montarDefinicoes";

/** A conta fictícia: 3 categorias, 2 fontes, e o nome «Mercado» / «Salário» usado em todo o lado. */
export function cfgConta(): ConfigConta {
  return {
    ...CONFIG_PADRAO,
    categoriasDespesa: ["Mercado", "Casa", "Lazer"],
    fontesReceita: ["Salário", "Extra"],
    categoriaIcone: { Mercado: "shopping-cart", Salário: "banknote", Casa: "utensils" },
    categoriaCor: { Mercado: CORES_GRELHA[0], Salário: CORES_GRELHA[1] },
    orcamentos: { Mercado: 30000, Casa: 5000 },
  };
}

const veiculoConta = (): DadosVeiculo => ({
  cargas: [],
  despesas: [
    { id: "dv1", data: "2026-07-03", valor: 4000, categoria: "Mercado" },
    { id: "dv2", data: "2026-07-04", valor: 900, categoria: "Casa" },
  ],
  despesasFixas: [
    { id: "vf1", descricao: "Seguro", valor: 2500, categoria: "Mercado", pagoPorMes: {} },
  ],
  quilometragem: [],
});

export function carregarConta(cfg: ConfigConta = cfgConta()) {
  const ok = { carregado: true, erro: false };
  useCfgStore.setState({ cfg, ...ok });
  useDespesasStore.setState({
    itens: [
      { id: "d1", descricao: "Compras", valor: 1234, data: "2026-07-01", categoria: "Mercado" },
      { id: "d2", descricao: "Renda", valor: 50000, data: "2026-07-02", categoria: "Casa" },
    ],
    ...ok,
  });
  useDespesasFixasStore.setState({
    itens: [{ id: "f1", descricao: "Ginásio", valor: 3000, categoria: "Mercado", pagoPorMes: {} }],
    ...ok,
  });
  useParcelasStore.setState({
    itens: [
      {
        id: "p1",
        descricao: "Frigorífico",
        total: 60000,
        numParcelas: 6,
        primeiroMes: "2026-07",
        categoria: "Mercado",
        pagoPorMes: {},
      },
    ],
    ...ok,
  });
  useReceitasStore.setState({
    itens: [
      { id: "r1", descricao: "Julho", valor: 150000, data: "2026-07-05", fonte: "Salário" },
      { id: "r2", descricao: "Venda", valor: 2000, data: "2026-07-06", fonte: "Extra" },
    ],
    ...ok,
  });
  useTransferenciasStore.setState({ itens: [], ...ok });
  useVeiculoStore.setState({ dados: veiculoConta(), ...ok });
}
