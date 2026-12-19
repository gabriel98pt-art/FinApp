// A contagem do cartão pela fatura paga (v1.2.0): a cópia de segurança antes de mudar, a
// confirmação das faturas antigas, o débito automático, «Não foi debitado» e a passagem de saldo.

import { get, ref, set, update } from "firebase/database";
import { db } from "./firebase";
import { salvarSnapshotDeSeguranca } from "./backupService";
import { exigirRede, gravarPatch } from "./outbox";
import { snapshotHistorico } from "../stores/historicoStore";
import type { Cents, ConfigConta, DespesaCorrente, IsoDate, Parcela, YearMonth } from "../types";
import {
  debitosPendentes,
  type FaturaPorPagar,
} from "../utils/cartoes-e-parcelas/debitoAutomatico";
import {
  calcularFatura,
  pagamentosDaFatura,
  type DadosFatura,
} from "../utils/cartoes-e-parcelas/fatura";
import { montarPagamentoFatura } from "../utils/cartoes-e-parcelas/pagamentosFatura";

const raiz = (uid: string) => `users/${uid}/fin_v5`;

/** A cópia dos dados tal como estavam antes da v1.2.0. Grava-se UMA vez, nunca por cima, e fica
 *  até a conta ser apagada (`users/{uid}` sai inteiro). */
export const caminhoCopiaAntesDaContagem = (uid: string) =>
  `users/${uid}/_seguranca/antesDaContagemV120`;

interface Copia {
  versao: 1;
  criadoEm: string;
  dados?: Record<string, unknown>;
  /** Quando foi reposta. Só se repõe uma vez: a segunda escrevia por cima da cópia de «desfazer
   *  restauração», onde estão os lançamentos feitos depois da passagem. */
  repostaEm?: string;
}

async function lerCopia(uid: string): Promise<Copia | null> {
  const snap = await get(ref(db, caminhoCopiaAntesDaContagem(uid)));
  return snap.val() as Copia | null;
}

/** A data da cópia e se já foi reposta, ou `null` se não houver. */
export async function estadoDaCopiaAntesDaContagem(
  uid: string,
): Promise<{ criadoEm: string; reposta: boolean } | null> {
  const copia = await lerCopia(uid);
  return copia ? { criadoEm: copia.criadoEm, reposta: !!copia.repostaEm } : null;
}

export async function guardarCopiaAntesDaContagem(uid: string): Promise<void> {
  await exigirRede(uid);
  if (await lerCopia(uid)) return;
  const snap = await get(ref(db, raiz(uid)));
  const copia: Copia = {
    versao: 1,
    criadoEm: new Date().toISOString(),
    dados: (snap.val() as Record<string, unknown> | null) ?? {},
  };
  await set(ref(db, caminhoCopiaAntesDaContagem(uid)), copia);
}

/** Repõe os dados de antes da v1.2.0. O estado atual (com o que se registou depois) fica na cópia
 *  de «desfazer restauração», por isso não se perde. */
export async function restaurarCopiaAntesDaContagem(uid: string): Promise<void> {
  await exigirRede(uid);
  const copia = await lerCopia(uid);
  if (!copia?.criadoEm) throw new Error("Não há cópia de segurança para restaurar.");
  if (copia.repostaEm) throw new Error("Esta cópia já foi restaurada uma vez.");
  await salvarSnapshotDeSeguranca(uid);
  await set(ref(db, raiz(uid)), copia.dados ?? {});
  await set(ref(db, `${caminhoCopiaAntesDaContagem(uid)}/repostaEm`), new Date().toISOString());
}

/** O que é preciso saber da conta para registar pagamentos de várias faturas. */
export interface ContaDoCartao {
  cfg: ConfigConta;
  dados: DadosFatura;
  despesas: DespesaCorrente[];
  parcelas: Parcela[];
}

interface PagamentoARegistar extends FaturaPorPagar {
  id: string;
  de: string;
  automatico?: boolean;
  migracao?: boolean;
}

function escritasDosPagamentos(
  conta: ContaDoCartao,
  pedidos: PagamentoARegistar[],
): Record<string, unknown> {
  const atualizacoes: Record<string, unknown> = {};
  let { despesas, parcelas } = conta;
  for (const p of pedidos) {
    const fatura = calcularFatura(p.cartao, p.mes, conta.dados, conta.cfg);
    if (fatura.restante <= 0) continue;
    const montado = montarPagamentoFatura(
      {
        cartao: p.cartao,
        mes: p.mes,
        valor: fatura.restante,
        de: p.de,
        data: p.data,
        automatico: p.automatico,
        migracao: p.migracao,
        pagamentosAtuais: pagamentosDaFatura(conta.cfg.faturasPagas?.[p.cartao]?.[p.mes]),
        devido: fatura.devido,
        parcelas,
        despesas,
        diaFechamento: conta.cfg.diaFechamentoFatura?.[p.cartao],
        diaVencimento: conta.cfg.diaVencimentoFatura?.[p.cartao],
      },
      // Ids fixos: dois aparelhos a registar o mesmo pagamento não duplicam lançamentos.
      (daParcela) => (daParcela ? `${p.id}_${daParcela}` : p.id),
    );
    Object.assign(atualizacoes, montado.atualizacoes);
    despesas = montado.despesas;
    parcelas = montado.parcelas;
  }
  return atualizacoes;
}

/** Fecha a passagem para a v1.2.0: as faturas que a pessoa confirmou como pagas ficam com o
 *  pagamento na data escolhida (sem mexer no saldo de nenhuma conta). As outras continuam em
 *  aberto. Repetir não duplica. */
export async function concluirContagem(
  uid: string,
  conta: ContaDoCartao,
  confirmadas: FaturaPorPagar[],
): Promise<void> {
  await guardarCopiaAntesDaContagem(uid);
  snapshotHistorico();
  await update(ref(db, raiz(uid)), {
    ...escritasDosPagamentos(
      conta,
      confirmadas.map((f) => ({
        ...f,
        id: `mig_${f.cartao}_${f.mes}`,
        de: "",
        migracao: true,
      })),
    ),
    "cfg/contagemPorFatura": { em: new Date().toISOString() },
  });
}

/** Conta sem nada no cartão (nova, ou que nunca o usou): já começa na contagem nova, sem aviso. */
export async function marcarContagemSemHistorico(uid: string): Promise<void> {
  await exigirRede(uid);
  await gravarPatch(uid, { "cfg/contagemPorFatura": { em: new Date().toISOString() } });
}

/** Regista os débitos automáticos que já venceram. */
export async function aplicarDebitosAutomaticos(
  uid: string,
  conta: ContaDoCartao,
  hoje: IsoDate,
): Promise<void> {
  const pendentes = debitosPendentes(conta.cfg, conta.dados, hoje);
  if (!pendentes.length) return;
  await exigirRede(uid);
  await update(
    ref(db, raiz(uid)),
    escritasDosPagamentos(
      conta,
      pendentes.map((p) => ({ ...p, automatico: true })),
    ),
  );
}

/** Liga (com a conta de onde sai) ou desliga (`null`) o débito automático da fatura. */
export async function definirDebitoAutomaticoFatura(
  uid: string,
  cartao: string,
  ligado: { de: string; desde: YearMonth } | null,
): Promise<void> {
  snapshotHistorico();
  await gravarPatch(uid, { [`cfg/debitoAutomaticoFatura/${cartao}`]: ligado });
}

/** «Não foi debitado» numa conta fixa ou parcela em débito automático (fora do cartão): deixa de
 *  contar como paga nesse mês. Para a fatura do cartão, apaga-se o pagamento. */
export async function marcarDebitoFalhado(
  uid: string,
  alvo: { tipo: "fixa" | "fixaVeiculo" | "parcela"; id: string; mes: YearMonth },
): Promise<void> {
  snapshotHistorico();
  const colecao = alvo.tipo === "parcela" ? "parcelas" : "despesasFixas";
  await gravarPatch(
    uid,
    {
      [`${colecao}/${alvo.id}/debitoFalhado/${alvo.mes}`]: true,
      [`${colecao}/${alvo.id}/pagoPorMes/${alvo.mes}`]: null,
    },
    alvo.tipo === "fixaVeiculo" ? "veiculo" : undefined,
  );
}

/** Passa parte (ou todo) o saldo em aberto de uma fatura para o vencimento de outro mês. `valor`
 *  é o total que fica passado para esse mês; `null` desfaz. */
export async function passarSaldo(
  uid: string,
  cartao: string,
  mes: YearMonth,
  destino: YearMonth,
  valor: Cents | null,
): Promise<void> {
  if (destino <= mes) throw new Error("Escolha um mês depois do vencimento atual.");
  snapshotHistorico();
  await gravarPatch(uid, { [`cfg/faturasAdiadas/${cartao}/${mes}/${destino}`]: valor });
}
