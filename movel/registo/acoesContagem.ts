// O que a contagem pela fatura paga (v1.2.0) deixa fazer: «Não foi debitado», corrigir a data ou o
// valor do que saiu sozinho, passar o saldo para outro mês e o débito automático da fatura.
import {
  definirDebitoAutomaticoFatura,
  marcarDebitoFalhado,
  passarSaldo,
} from "@partilhado/services/contagemService";
import { alternarPagoDespesaFixa } from "@partilhado/services/lancamentosService";
import { definirValorDoMes, pagarMesParcela } from "@partilhado/services/parcelasService";
import { alternarPagoFixaVeiculo } from "@partilhado/services/veiculoService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasFixasStore, useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Cents, Id, IsoDate, YearMonth } from "@partilhado/types";
import { calcularFatura, pagamentosDaFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { nomeDoMes, somarMeses } from "@partilhado/utils/lancamentos/calculos";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { fraseComDado } from "../idioma/idioma";
import { uidAtual } from "./acoesVeiculo";
import { gravar } from "./registarLancamento";
import { lerConta, MSG_SEM_SINCRONIZAR, removerPagamento } from "./registarFaturas";

export type DebitoAutomatico =
  | { tipo: "fixa" | "fixaVeiculo" | "parcela"; id: Id; mes: YearMonth }
  | { tipo: "fatura"; cartao: string; mes: YearMonth; pagamentoId: Id };

const NAO_EXISTE = "Este pagamento já não existe.";
const ERRO = "Não foi possível concluir. Tente de novo.";

/** O débito falhou: deixa de contar como pago (e, vencido, fica «Em atraso»). Pergunta antes. */
export async function naoFoiDebitado(titulo: string, alvo: DebitoAutomatico): Promise<void> {
  if (
    !(await confirmarAcao(fraseComDado("{}: o débito não saiu da conta?", titulo), {
      verbo: "Não foi debitado",
    }))
  )
    return;
  const uid = uidAtual();
  if (!uid) return;
  if (alvo.tipo !== "fatura") {
    await gravar(uid, () => marcarDebitoFalhado(uid, alvo), "Ficou por pagar", undefined, ERRO);
    return;
  }
  const conta = lerConta();
  if (!conta) return void mostrarToast(MSG_SEM_SINCRONIZAR);
  const pagamentos = pagamentosDaFatura(conta.cfg.faturasPagas?.[alvo.cartao]?.[alvo.mes]);
  const pagamento = pagamentos.find((p) => p.id === alvo.pagamentoId);
  if (!pagamento) return void mostrarToast(NAO_EXISTE);
  const { devido } = calcularFatura(alvo.cartao, alvo.mes, conta.dados, conta.cfg);
  const r = await removerPagamento(
    uid,
    { cartao: alvo.cartao, mes: alvo.mes, devido, pagamentos },
    pagamento,
  );
  if (r.estado === "recusado") mostrarToast(r.erro);
}

/** Corrige a data ou o valor de uma fixa ou parcela que saiu sozinha: fica um lançamento com o que
 *  de facto aconteceu. */
export async function corrigirDebito(
  alvo: Exclude<DebitoAutomatico, { tipo: "fatura" }>,
  como: { data: IsoDate; valor: Cents },
): Promise<boolean> {
  const uid = uidAtual();
  if (!uid) return false;
  const despesas = useDespesasStore.getState().itens;
  let escrita: (() => Promise<unknown>) | null = null;
  if (alvo.tipo === "fixa") {
    const f = useDespesasFixasStore.getState().itens.find((x) => x.id === alvo.id);
    if (f) escrita = () => alternarPagoDespesaFixa(uid, f, alvo.mes, true, despesas, como);
  } else if (alvo.tipo === "fixaVeiculo") {
    const { dados } = useVeiculoStore.getState();
    const f = dados.despesasFixas.find((x) => x.id === alvo.id);
    if (f) escrita = () => alternarPagoFixaVeiculo(uid, f, alvo.mes, true, dados.despesas, como);
  } else {
    const p = useParcelasStore.getState().itens.find((x) => x.id === alvo.id);
    if (p) {
      escrita = () =>
        Promise.all([
          definirValorDoMes(uid, p, alvo.mes, como.valor, despesas),
          pagarMesParcela(
            uid,
            { ...p, overridePorMes: { ...p.overridePorMes, [alvo.mes]: como.valor } },
            alvo.mes,
            p.cartao ?? undefined,
            como.data,
          ),
        ]);
    }
  }
  if (!escrita) {
    mostrarToast(NAO_EXISTE);
    return false;
  }
  const r = await gravar(uid, escrita, "Pagamento corrigido", undefined, ERRO);
  return r.estado !== "recusado";
}

/** Passa `valor` do saldo da fatura de `mes` para `destino`; `null` desfaz. */
export async function passarSaldoParaMes(
  cartao: string,
  mes: YearMonth,
  destino: YearMonth,
  valor: Cents | null,
): Promise<boolean> {
  const uid = uidAtual();
  if (!uid) return false;
  if (valor !== null && (!Number.isSafeInteger(valor) || valor <= 0)) {
    mostrarToast("Valor inválido.");
    return false;
  }
  const r = await gravar(
    uid,
    () => passarSaldo(uid, cartao, mes, destino, valor),
    valor === null ? "Passagem desfeita" : `Saldo passado para ${nomeDoMes(destino)}`,
    undefined,
    ERRO,
  );
  if (r.estado === "recusado") mostrarToast(r.erro);
  return r.estado !== "recusado";
}

/** Liga (a partir de `desde`) ou desliga o débito automático da fatura de um cartão. */
export async function guardarDebitoAutomatico(
  cartao: string,
  debito: { de: string; desde: YearMonth } | null,
): Promise<void> {
  const uid = uidAtual();
  if (!uid) return;
  const r = await gravar(
    uid,
    () => definirDebitoAutomaticoFatura(uid, cartao, debito),
    debito ? "Débito automático ligado" : "Débito automático desligado",
    undefined,
    ERRO,
  );
  if (r.estado === "recusado") mostrarToast(r.erro);
}

/** Desde que mês o débito automático começa: este, se o vencimento ainda não passou. */
export function primeiroMesDoDebito(cartao: string, mes: YearMonth, hoje: IsoDate): YearMonth {
  const dia = useCfgStore.getState().cfg.diaVencimentoFatura?.[cartao] ?? 1;
  if (Number(hoje.slice(8, 10)) <= dia) return mes;
  return somarMeses(mes, 1);
}
