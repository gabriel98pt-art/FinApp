// Gravar na nativa o que o ecrã Veículo escreve (P8c): editar e apagar abastecimentos e despesas,
// registar, editar e apagar km, e marcar ou desmarcar uma fixa como paga. Valida e monta
// (`montarEdicaoVeiculo`, a lógica pura, copiada de `pages/Veiculo.tsx`) e grava pelos serviços do
// veículo da web SEM os mudar (`atualizarCarga`, `removerCarga`, `atualizarDespesaVeiculo`,
// `removerDespesaVeiculo`, `criarKm`, `atualizarKm`, `removerKm`, `alternarPagoFixaVeiculo`), pelo
// mesmo caminho do registo (`gravar`: caixa de saída e limite de 2 s). Cada operação é UM pacote
// com UM ponto de desfazer; o id nasce no telemóvel, por isso reenviar nunca duplica.
//
// O registo lê-se da store NESTE instante (não o de quando a folha abriu): se outro aparelho o apagou
// diz-se e não se cria outro; com a lista do veículo por carregar ou com erro, `MSG_SEM_SINCRONIZAR`
// (a lista pode estar incompleta: gravar a partir dela é arriscado, sobretudo marcar e desmarcar).
//
// Marcar uma fixa como paga é UM `update` (a despesa-espelho com a data de HOJE, mesmo num mês
// passado: é o fluxo de caixa, e a marca em `pagoPorMes`). Desmarcar apaga a marca e todos os
// espelhos dessa fixa nesse mês que a lista local conhece. Limite aceite: desmarcar sem rede não
// apanha um espelho que outro aparelho ainda não enviou; corrige-se marcando e desmarcando outra vez.
//
// Limite aceite, igual ao dos outros registos (ver `registarLancamento.ts`): uma edição guardada sem
// rede e enviada depois de o registo ter sido apagado noutro aparelho volta a criá-lo.
import {
  alternarPagoFixaVeiculo,
  atualizarCarga,
  atualizarDespesaVeiculo,
  atualizarKm,
  criarKm,
  removerCarga,
  removerDespesaVeiculo,
  removerKm,
} from "@partilhado/services/veiculoService";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { DadosVeiculo, Id, YearMonth } from "@partilhado/types";
import { fixaEfetivamentePaga } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import {
  montarEdicaoCarga,
  montarEdicaoDespesaVeiculo,
  montarKm,
  type EntradaEdicaoCarga,
  type EntradaEdicaoDespesaVeiculo,
  type EntradaKm,
} from "@partilhado/utils/tvde-e-veiculo/montarEdicaoVeiculo";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";

type Avisar = ((mensagem: string) => void) | undefined;

export const MSG_CARGA_JA_NAO_EXISTE = "Este abastecimento já não existe.";
export const MSG_DESPESA_JA_NAO_EXISTE = "Esta despesa já não existe.";
export const MSG_KM_JA_NAO_EXISTE = "Este registo de km já não existe.";
export const MSG_FIXA_JA_NAO_EXISTE = "Esta fixa já não existe.";
export const MSG_FIXA_AUTOMATICA = "Esta fixa paga sozinha (débito automático).";

const invalido = (erro: string): Promise<ResultadoRegisto> =>
  Promise.resolve({ estado: "invalido", erro });

/** O veículo como está na conta agora, ou a frase de porque não se pode seguir. */
function lerAgora(): { dados: DadosVeiculo } | { erro: string } {
  const { dados, carregado, erro } = useVeiculoStore.getState();
  return !carregado || erro ? { erro: MSG_SEM_SINCRONIZAR } : { dados };
}

// ---- Abastecimentos ----

export function editarCarga(
  uid: string,
  id: Id,
  entrada: EntradaEdicaoCarga,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const carga = agora.dados.cargas.find((c) => c.id === id);
  if (!carga) return invalido(MSG_CARGA_JA_NAO_EXISTE);
  const r = montarEdicaoCarga(carga, entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => atualizarCarga(uid, r.registo),
    "Abastecimento atualizado",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga o abastecimento (grava `null` no caminho dele). Nada mais muda: a fatura do cartão é
 *  calculada a partir do próprio abastecimento, por isso o total dela desce sozinho (também numa
 *  fatura já paga, como ao apagar uma despesa comum). A confirmação é de quem chama. */
export function apagarCarga(uid: string, id: Id, avisar?: Avisar): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  if (!agora.dados.cargas.some((c) => c.id === id)) return invalido(MSG_CARGA_JA_NAO_EXISTE);
  return gravar(uid, () => removerCarga(uid, id), "Abastecimento apagado", avisar, MSG_ERRO_APAGAR);
}

// ---- Despesas do veículo ----

export function editarDespesaVeiculo(
  uid: string,
  id: Id,
  entrada: EntradaEdicaoDespesaVeiculo,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const despesa = agora.dados.despesas.find((d) => d.id === id);
  if (!despesa) return invalido(MSG_DESPESA_JA_NAO_EXISTE);
  const r = montarEdicaoDespesaVeiculo(despesa, entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => atualizarDespesaVeiculo(uid, r.registo),
    "Despesa atualizada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga a despesa do veículo. Se for o espelho de uma fixa paga, a marca «paga» da fixa fica como
 *  está (a confirmação avisa). */
export function apagarDespesaVeiculo(
  uid: string,
  id: Id,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  if (!agora.dados.despesas.some((d) => d.id === id)) return invalido(MSG_DESPESA_JA_NAO_EXISTE);
  return gravar(
    uid,
    () => removerDespesaVeiculo(uid, id),
    "Despesa apagada",
    avisar,
    MSG_ERRO_APAGAR,
  );
}

// ---- Quilometragem ----

export function registarKm(
  uid: string,
  entrada: EntradaKm,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarKm(entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => criarKm(uid, r.dados),
    "Quilometragem registada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

export function editarKm(
  uid: string,
  id: Id,
  entrada: EntradaKm,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  if (!agora.dados.quilometragem.some((k) => k.id === id)) return invalido(MSG_KM_JA_NAO_EXISTE);
  const r = montarKm(entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => atualizarKm(uid, { ...r.dados, id }),
    "Registo atualizado",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

export function apagarKm(uid: string, id: Id, avisar?: Avisar): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  if (!agora.dados.quilometragem.some((k) => k.id === id)) return invalido(MSG_KM_JA_NAO_EXISTE);
  return gravar(uid, () => removerKm(uid, id), "Registo apagado", avisar, MSG_ERRO_APAGAR);
}

// ---- Fixas: marcar e desmarcar como paga ----

/** Marca a fixa como paga em `mes` (se está por pagar) ou desmarca (se está paga), segundo o que a
 *  conta diz AGORA. Uma fixa em débito automático não se toca (o ecrã só mostra o selo). */
export function alternarPagoFixa(
  uid: string,
  fixaId: Id,
  mes: YearMonth,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const fixa = agora.dados.despesasFixas.find((f) => f.id === fixaId);
  if (!fixa) return invalido(MSG_FIXA_JA_NAO_EXISTE);
  if (fixa.autoDebit) return invalido(MSG_FIXA_AUTOMATICA);
  const paga = fixaEfetivamentePaga(fixa, mes, mesAtual(), hojeIso());
  return gravar(
    uid,
    () => alternarPagoFixaVeiculo(uid, fixa, mes, !paga, agora.dados.despesas),
    paga ? "Marcado como pendente" : `Pago em ${rotuloMes(mes)}`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}
