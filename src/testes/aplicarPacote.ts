// Aplica um pacote de escrita (`caminho: valor`, `null` apaga) a uma cópia da conta, como o RTDB o
// faria, para os testes verem o ESTADO FINAL (a fatura, a parcela liquidada...). Só as árvores que
// os pacotes de parcelas tocam: `parcelas/{id}/...` e `despesasCorrentes/{id}/...`.

import type { DespesaCorrente, Parcela } from "../types";

export interface ContaDeParcelas {
  parcelas: Parcela[];
  despesas: DespesaCorrente[];
}

type Obj = Record<string, unknown>;

function escrever(raiz: Obj, caminho: string[], valor: unknown) {
  let no = raiz;
  caminho.slice(0, -1).forEach((chave) => {
    const proximo = no[chave];
    if (proximo === null || typeof proximo !== "object") no[chave] = {};
    no = no[chave] as Obj;
  });
  const ultima = caminho[caminho.length - 1];
  if (valor === null) delete no[ultima];
  else no[ultima] = valor;
}

export function aplicarPacote(
  conta: ContaDeParcelas,
  pacote: Record<string, unknown>,
): ContaDeParcelas {
  // Cada árvore vira um mapa por id (como no RTDB), recebe o pacote e volta a lista.
  const arvore: Obj = {
    parcelas: Object.fromEntries(conta.parcelas.map((p) => [p.id, structuredClone(p)])),
    despesasCorrentes: Object.fromEntries(conta.despesas.map((d) => [d.id, structuredClone(d)])),
  };
  for (const [caminho, valor] of Object.entries(pacote)) {
    const partes = caminho.split("/");
    if (partes[0] !== "parcelas" && partes[0] !== "despesasCorrentes") continue;
    escrever(arvore, partes, valor === null ? null : structuredClone(valor));
  }
  const lista = <T>(mapa: unknown): T[] =>
    Object.entries(mapa as Record<string, Obj>).map(([id, v]) => ({ ...v, id }) as T);
  return {
    parcelas: lista<Parcela>(arvore.parcelas).map((p) => ({
      ...p,
      pagoPorMes: p.pagoPorMes ?? {},
    })),
    despesas: lista<DespesaCorrente>(arvore.despesasCorrentes),
  };
}
