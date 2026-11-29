// Redes de carregamento elétrico que a análise partilhada (`reconhecerCarga`) não conhece, só na
// nativa: a web está congelada e mudar a lista partilhada mudava também a importação dela.
// Fora de propósito, porque davam falsos positivos: `edp` sozinho (luz de casa), `galp` e `prio`
// sozinhos (combustível), `iberdrola`, e `carregamento`/`recarga` (saldo do telemóvel).
import type { Abastecimento, LinhaAnalisada } from "@partilhado/types";
import { estimarKwh, normalizarDescricao } from "@partilhado/utils/importacao/importacao";

/** `nome` é o que fica como Local da carga; `palavras` já minúsculas e sem acentos. */
export const REDES: readonly { nome: string; palavras: readonly string[] }[] = [
  { nome: "Atlante", palavras: ["atlante"] },
  { nome: "Mobi.E", palavras: ["mobi.e", "mobie"] },
  { nome: "Ionity", palavras: ["ionity"] },
  { nome: "Tesla Supercharger", palavras: ["tesla", "supercharger"] },
  { nome: "Galp Electric", palavras: ["galp electric", "galp eletric"] },
  { nome: "EDP Charge", palavras: ["edp charge", "edp mobilidade"] },
  { nome: "Powerdot", palavras: ["powerdot", "power dot"] },
  { nome: "Prio", palavras: ["prio.e", "prio electric"] },
  { nome: "Miio", palavras: ["miio"] },
  { nome: "Fastned", palavras: ["fastned"] },
  { nome: "Evio", palavras: ["evio"] },
  { nome: "ChargePoint", palavras: ["chargepoint"] },
  { nome: "Voltacharge", palavras: ["voltacharge"] },
  { nome: "Electra", palavras: ["electra"] },
  { nome: "Zunder", palavras: ["zunder"] },
];

// Palavra inteira: «atlante» não apanha «atlanteX»; o ponto de «mobi.e» é literal.
const PADROES = REDES.map((r) => ({
  nome: r.nome,
  regex: new RegExp(
    `\\b(?:${r.palavras.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
  ),
}));

/** O nome da rede que a descrição do extrato traz, ou `null`. */
export function redeDaDescricao(descricao: string): string | null {
  const texto = normalizarDescricao(descricao);
  return PADROES.find((p) => p.regex.test(texto))?.nome ?? null;
}

/** Marca como carregamento as saídas de dinheiro com nome de rede. A rede fica como Local quando a
 *  análise não reconheceu nenhum local guardado; o resto (transferências, faturas, linhas com local)
 *  fica como veio. */
export function marcarCarregamentos(
  linhas: LinhaAnalisada[],
  cargas: Abastecimento[],
): LinhaAnalisada[] {
  return linhas.map((l) => {
    if (l.valor >= 0 || l.localCarga !== "") return l;
    if (l.destino !== "lancamento" && l.destino !== "carga") return l;
    const rede = redeDaDescricao(l.descricao);
    if (rede === null) return l;
    return {
      ...l,
      destino: "carga",
      localCarga: rede,
      kwhCarga: estimarKwh(Math.abs(l.valor), rede, cargas),
    };
  });
}
