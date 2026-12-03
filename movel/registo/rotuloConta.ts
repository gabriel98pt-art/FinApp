// O nome de uma conta ou cartão com o tipo ao lado, para os seletores («Visa · crédito»,
// «Nubank · conta»): quem escolhe vê logo se é cartão de crédito (entra na fatura) ou conta. Os
// dados continuam `credit`/`debit`; só o texto mostrado diz «conta». Sem repetir quando o nome já o
// diz («Itaú · Crédito», «Itaú · Débito»).
import type { ConfigConta } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";

export function rotuloContaComTipo(cfg: ConfigConta, id: string): string {
  const nome = nomeAtualDoMetodo(cfg, id);
  const credito = cfg.tipoCartao[id] === "credit";
  const jaDiz = credito ? /cr[ée]dito$/i : /(d[ée]bito|conta)$/i;
  if (jaDiz.test(nome)) return nome;
  return `${nome} · ${credito ? "crédito" : "conta"}`;
}
