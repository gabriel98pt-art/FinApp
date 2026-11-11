// Aplica um pacote de escrita das faturas (`caminho: valor`, `null` apaga) a uma cópia da conta, como
// o RTDB o faria, para os testes verem o ESTADO FINAL (o que falta pagar, as marcas das parcelas, o
// saldo). Toca nas três árvores que os pacotes das faturas escrevem: `cfg/...`,
// `despesasCorrentes/{id}[/campo]` e `parcelas/{id}/pagoPorMes/{mês}`.

import type { ContaFaturas } from "./casosFaturas";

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

export function aplicarPacoteFaturas(
  conta: ContaFaturas,
  pacote: Record<string, unknown>,
): ContaFaturas {
  const arvore: Obj = {
    cfg: structuredClone(conta.cfg),
    parcelas: Object.fromEntries(conta.parcelas.map((p) => [p.id, structuredClone(p)])),
    despesasCorrentes: Object.fromEntries(conta.despesas.map((d) => [d.id, structuredClone(d)])),
  };
  for (const [caminho, valor] of Object.entries(pacote)) {
    const partes = caminho.split("/");
    if (!["cfg", "parcelas", "despesasCorrentes"].includes(partes[0])) continue;
    escrever(arvore, partes, valor === null ? null : structuredClone(valor));
  }
  const lista = <T>(mapa: unknown): T[] =>
    Object.entries(mapa as Record<string, Obj>).map(([id, v]) => ({ ...v, id }) as T);
  return {
    ...conta,
    cfg: arvore.cfg as ContaFaturas["cfg"],
    parcelas: lista<ContaFaturas["parcelas"][number]>(arvore.parcelas).map((p) => ({
      ...p,
      pagoPorMes: p.pagoPorMes ?? {},
    })),
    despesas: lista<ContaFaturas["despesas"][number]>(arvore.despesasCorrentes),
  };
}
