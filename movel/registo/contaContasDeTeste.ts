// As duas contas FICTÍCIAS dos testes de contas e cartões (P9f), feitas com as peças de
// `testes/instituicoes.ts`, e o que o servidor guarda de cada uma. Só para testes. Não importa nenhuma
// store: os testes que reabrem os módulos (`contasSemRede`) importam-no antes de o «disco» existir.
//  - por migrar: Nubank (crédito) e Carteira (débito); só `contasCartoes` e `tipoCartao` estão
//    gravados (`instituicoesGravadas` falso), a árvore `instituicoes` só existe em memória;
//  - migrada: Nubank (crédito) e Itaú com DOIS métodos (Itaú, débito, e Itaú · Crédito).
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { comInstituicoes, instituicao } from "@partilhado/testes/instituicoes";
import type { ConfigConta, Instituicao } from "@partilhado/types";
import { brutoDasInstituicoes } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";

const itau = (): Instituicao => ({
  id: "Itaú",
  nome: "Itaú",
  metodos: [
    { id: "Itaú", tipo: "debito" },
    { id: "Itaú · Crédito", tipo: "credito" },
  ],
});

export function contaPorMigrar(): ConfigConta {
  return {
    ...CONFIG_PADRAO,
    ...comInstituicoes(instituicao("Nubank", "credito"), instituicao("Carteira", "debito")),
    instituicoesGravadas: false,
  };
}

export function contaMigrada(): ConfigConta {
  return { ...CONFIG_PADRAO, ...comInstituicoes(instituicao("Nubank", "credito"), itau()) };
}

/** O `cfg` que o servidor guarda desta conta: os quatro campos antigos e, só se já migrada, a
 *  árvore `instituicoes`. */
export function cfgNoServidor(cfg: ConfigConta): Record<string, unknown> {
  return {
    contasCartoes: cfg.contasCartoes,
    tipoCartao: cfg.tipoCartao,
    ...(cfg.instituicoesGravadas ? { instituicoes: brutoDasInstituicoes(cfg.instituicoes) } : {}),
  };
}

type Arvore = { [k: string]: unknown };

/** Aplica um pacote (caminhos `cfg/...`, `null` apaga) a uma cópia do `cfg` do servidor, como o RTDB:
 *  um caminho com várias partes escreve a folha certa e os objetos que ficam vazios desaparecem. */
export function aplicarPacote(
  servidor: Record<string, unknown>,
  pacote: Record<string, unknown>,
): Record<string, unknown> {
  const raiz = JSON.parse(JSON.stringify(servidor)) as Arvore;
  for (const [caminho, valor] of Object.entries(pacote)) {
    const partes = caminho.replace(/^cfg\//, "").split("/");
    const pais: Arvore[] = [raiz];
    for (const p of partes.slice(0, -1)) {
      const atual = pais[pais.length - 1];
      if (typeof atual[p] !== "object" || atual[p] === null) atual[p] = {};
      pais.push(atual[p] as Arvore);
    }
    const ultima = partes[partes.length - 1];
    if (valor === null) delete pais[pais.length - 1][ultima];
    else pais[pais.length - 1][ultima] = valor;
    for (let i = pais.length - 1; i > 0; i--) {
      if (Object.keys(pais[i]).length === 0) delete pais[i - 1][partes[i - 1]];
    }
  }
  return raiz;
}
