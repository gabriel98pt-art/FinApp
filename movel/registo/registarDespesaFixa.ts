// Gravar na nativa o que a aba Fixas de Despesas escreve: marcar ou desmarcar uma despesa fixa como
// paga num mês e encerrá-la («Apagar»). Grava pelos serviços da web SEM os mudar
// (`alternarPagoDespesaFixa`, `atualizarDespesaFixa`), pelo mesmo caminho do registo (`gravar`:
// caixa de saída e limite de 2 s), por isso o pacote é o mesmo da web, com UM ponto de desfazer.
//
// Marcar é UM `update`: a despesa-espelho (origem «fixa», data de HOJE mesmo num mês passado, id
// nascido no telemóvel) e a marca em `pagoPorMes/{mes}`. Desmarcar apaga a marca e TODOS os espelhos
// dessa fixa nesse mês que a lista local conhece (como a web). Limite aceite, o mesmo do Veículo:
// desmarcar sem rede não apanha um espelho que outro aparelho ainda não enviou.
//
// Encerrar é o da web: a fixa inteira com `fim` = mês de hoje (o histórico de meses pagos fica).
// Limite aceite, igual à web: reescreve a fixa inteira, por isso um encerrar guardado sem rede pode
// desfazer uma marca de paga feita noutro aparelho entretanto. Diferença para a web (a mesma do
// Veículo): uma fixa que já terminou antes de hoje recusa-se, em vez de a estender até hoje.
//
// Criar e editar (folha `FolhaFixaGeral`): `montarFixaGeral` (cópia de `salvarFixa` da web) e os
// serviços da web: criar grava a fixa nova com `pagoPorMes` vazio e o id nascido no telemóvel;
// editar reescreve a fixa inteira (`{...atual, ...campos}`), como a web, com o mesmo limite do
// encerrar. A fixa a editar lê-se da store no momento de gravar.
//
// A conta lê-se das stores NESTE instante. Com as fixas ou as despesas por carregar ou com erro,
// `MSG_SEM_SINCRONIZAR`: desmarcar a partir de uma lista incompleta deixava espelhos para trás.
import {
  alternarPagoDespesaFixa,
  atualizarDespesaFixa,
  criarDespesaFixa,
} from "@partilhado/services/lancamentosService";
import { useDespesasFixasStore, useDespesasStore } from "@partilhado/stores/lancamentosStore";
import type { DespesaCorrente, DespesaFixa, Id, YearMonth } from "@partilhado/types";
import { fixaEfetivamentePaga } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { montarFixaGeral, type EntradaFixaGeral } from "./montarFixaGeral";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";
import {
  fixaJaTerminou,
  MSG_FIXA_AUTOMATICA,
  MSG_FIXA_ENCERRADA,
  MSG_FIXA_JA_NAO_EXISTE,
} from "./registarVeiculo";

type Avisar = ((mensagem: string) => void) | undefined;

const invalido = (erro: string): Promise<ResultadoRegisto> =>
  Promise.resolve({ estado: "invalido", erro });

/** A fixa e as despesas correntes como estão agora, ou a frase de porque não se pode seguir. */
function lerAgora(id: Id): { fixa: DespesaFixa; despesas: DespesaCorrente[] } | { erro: string } {
  const fixas = useDespesasFixasStore.getState();
  const despesas = useDespesasStore.getState();
  if (!fixas.carregado || fixas.erro || !despesas.carregado || despesas.erro) {
    return { erro: MSG_SEM_SINCRONIZAR };
  }
  const fixa = fixas.itens.find((f) => f.id === id);
  return fixa ? { fixa, despesas: despesas.itens } : { erro: MSG_FIXA_JA_NAO_EXISTE };
}

/** Marca a fixa como paga em `mes` (se está por pagar) ou desmarca (se está paga), segundo o que a
 *  conta diz AGORA. Uma fixa em débito automático não se toca (a web só mostra o selo). */
export function alternarPagoDespesaFixaGeral(
  uid: string,
  id: Id,
  mes: YearMonth,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora(id);
  if ("erro" in agora) return invalido(agora.erro);
  if (agora.fixa.autoDebit) return invalido(MSG_FIXA_AUTOMATICA);
  const paga = fixaEfetivamentePaga(agora.fixa, mes, mesAtual(), hojeIso());
  return gravar(
    uid,
    () => alternarPagoDespesaFixa(uid, agora.fixa, mes, !paga, agora.despesas),
    paga ? "Marcado como pendente" : `Pago em ${rotuloMes(mes)}`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** «Apagar» uma fixa não a apaga: encerra-a a partir de agora. A confirmação é de quem chama. */
export function encerrarDespesaFixa(
  uid: string,
  id: Id,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora(id);
  if ("erro" in agora) return invalido(agora.erro);
  if (fixaJaTerminou(agora.fixa)) return invalido(MSG_FIXA_ENCERRADA);
  return gravar(
    uid,
    () => atualizarDespesaFixa(uid, { ...agora.fixa, fim: mesAtual() }),
    "Despesa fixa encerrada: o histórico de meses pagos continua ali",
    avisar,
    MSG_ERRO_APAGAR,
  );
}

/** Cria a fixa nova: o mesmo registo da web (`despesasFixas/{id}` com `pagoPorMes` vazio). */
export function criarFixaGeral(
  uid: string,
  entrada: EntradaFixaGeral,
  categorias: string[],
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarFixaGeral(entrada, categorias);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => criarDespesaFixa(uid, { ...r.campos, pagoPorMes: {} }),
    "Despesa fixa criada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Edita a fixa como a web: a fixa inteira com os campos da folha por cima (a marca de paga fica). */
export function editarFixaGeral(
  uid: string,
  id: Id,
  entrada: EntradaFixaGeral,
  categorias: string[],
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const fixas = useDespesasFixasStore.getState();
  if (!fixas.carregado || fixas.erro) return invalido(MSG_SEM_SINCRONIZAR);
  const atual = fixas.itens.find((f) => f.id === id);
  if (!atual) return invalido(MSG_FIXA_JA_NAO_EXISTE);
  const r = montarFixaGeral(entrada, categorias);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => atualizarDespesaFixa(uid, { ...atual, ...r.campos }),
    "Despesa fixa atualizada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}
