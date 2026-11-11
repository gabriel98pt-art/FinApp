// Aplica um pacote de escrita das transferências e do mover uma carga (`caminho: valor`, `null`
// apaga) a uma cópia da conta, como o RTDB o faria, para os testes verem o ESTADO FINAL (os saldos,
// a fatura). Toca nas três árvores que esses pacotes escrevem: `transferencias/{id}`,
// `despesasCorrentes/{id}` e `veiculo/cargas/{id}`. Qualquer outro caminho é um erro do teste.

import type { Abastecimento, DespesaCorrente, Transferencia } from "../types";
import type { ContaFaturas } from "./casosFaturas";

type Obj = Record<string, unknown>;

const lista = <T>(mapa: Obj): T[] =>
  Object.entries(mapa).map(([id, v]) => ({ ...(v as Obj), id }) as T);

export function aplicarPacoteTransferencias(
  conta: ContaFaturas,
  pacote: Record<string, unknown>,
): ContaFaturas {
  const transferencias: Obj = Object.fromEntries(
    conta.transferencias.map((t) => [t.id, structuredClone(t)]),
  );
  const despesas: Obj = Object.fromEntries(conta.despesas.map((d) => [d.id, structuredClone(d)]));
  const cargas: Obj = Object.fromEntries(
    conta.veiculo.cargas.map((c) => [c.id, structuredClone(c)]),
  );
  for (const [caminho, valor] of Object.entries(pacote)) {
    const [raiz, ...resto] = caminho.split("/");
    const destino =
      raiz === "transferencias" && resto.length === 1
        ? transferencias
        : raiz === "despesasCorrentes" && resto.length === 1
          ? despesas
          : raiz === "veiculo" && resto[0] === "cargas" && resto.length === 2
            ? cargas
            : null;
    if (destino === null) throw new Error(`Caminho que o teste não conhece: ${caminho}`);
    const id = resto[resto.length - 1];
    if (valor === null) delete destino[id];
    else destino[id] = structuredClone(valor);
  }
  return {
    ...conta,
    transferencias: lista<Transferencia>(transferencias),
    despesas: lista<DespesaCorrente>(despesas),
    veiculo: { ...conta.veiculo, cargas: lista<Abastecimento>(cargas) },
  };
}
