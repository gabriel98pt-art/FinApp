// As listas que a folha de uma linha do extrato oferece, calculadas como `useImportacao` (web): as
// categorias da conta mais «Cartão de Crédito» e «Transferência»; as fontes de receita mais
// «Transferência»; e só os cartões de crédito têm fatura para pagar.
import type { ConfigConta } from "@partilhado/types";

export interface OpcoesImportacao {
  categorias: string[];
  fontes: string[];
  cartoesCredito: string[];
}

export function opcoesImportacao(cfg: ConfigConta): OpcoesImportacao {
  return {
    categorias: [...new Set([...cfg.categoriasDespesa, "Cartão de Crédito", "Transferência"])],
    fontes: [...new Set([...cfg.fontesReceita, "Transferência"])],
    cartoesCredito: cfg.contasCartoes.filter((c) => cfg.tipoCartao[c] === "credit"),
  };
}
