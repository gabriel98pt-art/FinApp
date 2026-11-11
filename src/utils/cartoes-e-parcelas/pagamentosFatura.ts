// Comparar a lista de pagamentos de uma fatura que o ecrã mostrava com a que a conta tem agora. A
// app nativa pede esta prova antes de pagar, apagar um pagamento ou reabrir: a lista grava-se
// inteira, por isso gravá-la a partir de uma lista velha apagaria um pagamento feito entretanto
// noutro aparelho. A ordem conta (é a ordem em que estão guardados); `de` ausente e `undefined`
// são o mesmo (um pagamento do formato antigo pode não ter `from`).

import type { PagamentoFatura } from "../../types";

export function mesmosPagamentos(a: PagamentoFatura[], b: PagamentoFatura[]): boolean {
  return (
    a.length === b.length &&
    a.every((p, i) => {
      const q = b[i];
      return (
        p.id === q.id && p.data === q.data && p.valor === q.valor && (p.de ?? "") === (q.de ?? "")
      );
    })
  );
}
