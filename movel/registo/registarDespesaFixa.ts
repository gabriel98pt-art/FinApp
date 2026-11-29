// Gravar na nativa o que a aba Fixas de Despesas escreve: marcar ou desmarcar uma despesa fixa como
// paga num mês, criá-la, editá-la e encerrá-la («Apagar»). Marcar e criar gravam pelos serviços da
// web SEM os mudar (`alternarPagoDespesaFixa`, `criarDespesaFixa`), pelo mesmo caminho do registo
// (`gravar`: caixa de saída e limite de 2 s), por isso o pacote é o mesmo da web, com UM ponto de
// desfazer. Editar e encerrar diferem de propósito da web (ver abaixo).
//
// Marcar é UM `update`: a despesa-espelho (origem «fixa», data de HOJE mesmo num mês passado, id
// nascido no telemóvel) e a marca em `pagoPorMes/{mes}`. Desmarcar apaga a marca e TODOS os espelhos
// dessa fixa nesse mês que a lista local conhece (como a web). Limite aceite, o mesmo do Veículo:
// desmarcar sem rede não apanha um espelho que outro aparelho ainda não enviou.
//
// Encerrar põe `fim` = mês de hoje (o histórico de meses pagos fica). Diferenças para a web (as
// mesmas do Veículo): uma fixa que já terminou antes de hoje recusa-se, em vez de a estender até
// hoje; e editar e encerrar gravam SÓ os campos que mudam, cada um no seu caminho
// (`pacoteCamposFixa`), nunca a fixa inteira nem `pagoPorMes`. A web reescreve a fixa inteira, o que
// na nativa, com a caixa de saída, deixava um pedido enviado tarde apagar uma marca de paga posta
// noutro aparelho entretanto.
//
// Criar e editar (folha `FolhaFixaGeral`): `montarFixaGeral` (cópia de `salvarFixa` da web). Criar
// grava pelo serviço da web a fixa nova com `pagoPorMes` vazio e o id nascido no telemóvel. A fixa a
// editar lê-se da store no momento de gravar.
//
// A conta lê-se das stores NESTE instante. Com as fixas ou as despesas por carregar ou com erro,
// `MSG_SEM_SINCRONIZAR`: desmarcar a partir de uma lista incompleta deixava espelhos para trás.
import { alternarPagoDespesaFixa, criarDespesaFixa } from "@partilhado/services/lancamentosService";
import { gravarPatch } from "@partilhado/services/outbox";
import { snapshotHistorico } from "@partilhado/stores/historicoStore";
import { useDespesasFixasStore, useDespesasStore } from "@partilhado/stores/lancamentosStore";
import type { DespesaCorrente, DespesaFixa, Id, YearMonth } from "@partilhado/types";
import { fixaEfetivamentePaga } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import {
  montarFixaGeral,
  pacoteCamposFixa,
  type CamposFixaGeral,
  type EntradaFixaGeral,
} from "./montarFixaGeral";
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

/** Grava só os campos que mudam, num só pacote com UM ponto de desfazer (sem mudanças, nada). */
function gravarCampos(uid: string, fixa: DespesaFixa, campos: Partial<CamposFixaGeral>) {
  const pacote = pacoteCamposFixa(fixa, campos);
  if (Object.keys(pacote).length === 0) return Promise.resolve();
  snapshotHistorico();
  return gravarPatch(uid, pacote);
}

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
    () => gravarCampos(uid, agora.fixa, { fim: mesAtual() }),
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

/** Edita a fixa: só os campos da folha que mudaram (a marca de paga nunca se toca). */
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
    () => gravarCampos(uid, atual, r.campos),
    "Despesa fixa atualizada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}
