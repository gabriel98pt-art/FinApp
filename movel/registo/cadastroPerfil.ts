// O cadastro do perfil (01/12/2026): 4 passos que aparecem uma vez depois da entrada (moeda,
// categorias, conta e cartão, fontes de receita). Nada se grava a meio: no Concluir vai tudo num
// só `update` da `cfg`, com `cadastroConcluido: true`.
//
// A marca `cfg.cadastroConcluido` só vale por comparação estrita (vem de uma base partilhada):
//  - `false`: conta nova (gravada em `conta/contaNova.ts` ao nascer a conta);
//  - `true`: feito, não volta a aparecer;
//  - ausente ou outro valor qualquer: conta antiga (1.0), que vê o cadastro uma vez e só acrescenta.
//
// As contas e os cartões seguem a forma de `adicionarCartao` (`src/services/cfgService.ts`), que
// não se pode chamar aqui: grava um de cada vez e o cadastro tem de ir num só `update`.
import { atualizarConfig } from "@partilhado/services/cfgService";
import { CATEGORIAS_DESPESA_PADRAO, FONTES_RECEITA_PADRAO } from "@partilhado/constants/categorias";
import type { ConfigConta, Currency, Instituicao } from "@partilhado/types";
import {
  brutoDasInstituicoes,
  idDisponivel,
  idsUsados,
} from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { montarDiaFatura } from "@partilhado/utils/dados/montarDefinicoes";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { validarNomeNovo } from "@partilhado/utils/dados/renomear";
import { cfgAgora, type Avisar } from "./registarDefinicoes";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import { gravar, MSG_ERRO_GRAVAR, type ResultadoRegisto } from "./registarLancamento";
import { semRede } from "./registarVeiculo";

/** A `cfg` com a marca do cadastro. Só a nativa a conhece; a web não a lê nem a grava. */
export type ConfigCadastro = ConfigConta & { cadastroConcluido?: boolean };

export type EstadoCadastro = "novo" | "antigo" | "feito";

/** Lê a marca. Só `true` e `false` estritos contam; o resto é conta antiga. */
export function estadoDoCadastro(cfg: ConfigConta): EstadoCadastro {
  const marca: unknown = (cfg as ConfigConta & { cadastroConcluido?: unknown }).cadastroConcluido;
  if (marca === true) return "feito";
  if (marca === false) return "novo";
  return "antigo";
}

const semTvde = (nome: string) => !/tvde/i.test(nome);
/** As sugestões dos passos 2 e 4: as listas de omissão sem nada do TVDE (saiu da app). */
export const SUGESTOES_CATEGORIAS = CATEGORIAS_DESPESA_PADRAO.filter(semTvde);
export const SUGESTOES_FONTES = FONTES_RECEITA_PADRAO.filter(semTvde);

export interface EscolhasCadastro {
  moeda: Currency;
  /** As ligadas no passo 2. Na conta antiga, as que já existem podem vir ou não: ficam sempre. */
  categorias: string[];
  fontes: string[];
  /** Nome da conta de débito; vazio não cria conta. */
  conta: string;
  /** O cartão de crédito, se ligado. `diaFecho` é o texto do campo: vazio ou fora de 1-31 não grava. */
  cartao: { nome: string; diaFecho: string } | null;
}

/** A lista a gravar: na conta nova só as escolhidas, na antiga a atual mais as novas. Repetidos
 *  saem; um nome com `. # $ [ ] /` lança. */
function listaFinal(atual: string[], escolhidas: string[], contaNova: boolean, vazia: string) {
  const lista = contaNova ? [] : [...atual];
  for (const nome of escolhidas) {
    const limpo = nome.trim();
    if (!limpo || lista.includes(limpo)) continue;
    lista.push(validarNomeNovo(lista, "", limpo));
  }
  if (lista.length === 0) throw new Error(vazia);
  return lista;
}

/** O patch do Concluir, relativo a `cfg`, sem nenhum `undefined`. Lança com a frase para a pessoa
 *  se um nome for inválido ou repetido. Nunca apaga nem substitui o que a conta já tem: as listas e
 *  as contas só crescem. */
export function patchDoCadastro(
  cfg: ConfigConta,
  escolhas: EscolhasCadastro,
  contaNova: boolean,
): Record<string, unknown> {
  return {
    currency: escolhas.moeda,
    categoriasDespesa: listaFinal(
      cfg.categoriasDespesa,
      escolhas.categorias,
      contaNova,
      "Escolha pelo menos uma categoria.",
    ),
    fontesReceita: listaFinal(
      cfg.fontesReceita,
      escolhas.fontes,
      contaNova,
      "Escolha pelo menos uma fonte.",
    ),
    ...patchDasContas(cfg, escolhas),
    cadastroConcluido: true,
  };
}

/** A parte das contas (passo 3), à parte para o ecrã a validar no Continuar. Vazio se não houver
 *  conta nem cartão novos. */
export function patchDasContas(
  cfg: ConfigConta,
  escolhas: Pick<EscolhasCadastro, "conta" | "cartao">,
): Record<string, unknown> {
  const pedidos: { nome: string; tipo: "debit" | "credit"; dia: number | null }[] = [];
  if (escolhas.conta.trim()) pedidos.push({ nome: escolhas.conta, tipo: "debit", dia: null });
  if (escolhas.cartao) {
    const dia = montarDiaFatura(escolhas.cartao.diaFecho);
    pedidos.push({ nome: escolhas.cartao.nome, tipo: "credit", dia: dia.ok ? dia.valor : null });
  }
  if (pedidos.length === 0) return {};

  const patch: Record<string, unknown> = {};
  const nomes = cfg.instituicoes.map((i) => i.nome);
  const usados = idsUsados(cfg.instituicoes);
  const novas: Instituicao[] = [];
  for (const p of pedidos) {
    const nome = validarNomeNovo(nomes, "", p.nome);
    nomes.push(nome);
    const id = idDisponivel(nome, usados);
    usados.add(id);
    const metodo =
      p.tipo === "credit"
        ? { id, tipo: "credito" as const, ...(p.dia ? { diaFechamentoFatura: p.dia } : {}) }
        : { id, tipo: "debito" as const };
    novas.push({ id, nome, metodos: [metodo] });
    patch[`tipoCartao/${id}`] = p.tipo;
    // O mesmo par que `definirDiaFatura` grava: o campo antigo e o método.
    if (p.dia) patch[`diaFechamentoFatura/${id}`] = p.dia;
  }
  patch.contasCartoes = [...cfg.contasCartoes, ...novas.map((i) => i.id)];
  // Como `patchInstituicoes`: conta já migrada leva só os ramos novos; por migrar leva a árvore
  // inteira (as contas que já tinha mais as novas), senão a leitura seguinte perdia as antigas.
  if (cfg.instituicoesGravadas) {
    const bruto = brutoDasInstituicoes(novas);
    for (const i of novas) patch[`instituicoes/${i.id}`] = bruto[i.id];
  } else {
    patch.instituicoes = brutoDasInstituicoes([...cfg.instituicoes, ...novas]);
  }
  return patch;
}

/** O Concluir: rede primeiro, depois a conta como está AGORA, e tudo num só `update`. `contaNova`
 *  é o que o ecrã decidiu ao abrir (é o que a pessoa viu). */
export async function concluirCadastro(
  uid: string,
  escolhas: EscolhasCadastro,
  contaNova: boolean,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const recusa = await semRede(uid);
  if (recusa) return recusa;
  const cfg = cfgAgora();
  if (cfg === null) return { estado: "invalido", erro: MSG_SEM_SINCRONIZAR };
  let patch: Record<string, unknown>;
  try {
    patch = patchDoCadastro(cfg, escolhas, contaNova);
  } catch (e) {
    return { estado: "invalido", erro: mensagemDeErroDados(e, "Nome inválido.") };
  }
  return gravar(uid, () => atualizarConfig(uid, patch), "Perfil guardado", avisar, MSG_ERRO_GRAVAR);
}
