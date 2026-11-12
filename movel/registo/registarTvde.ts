// Gravar na nativa o que o ecrã TVDE escreve (P8e): a semana (criar, editar, apagar), a Segurança
// Social por mês, as despesas do TVDE (criar e apagar), a conta destino e a fonte da receita. Valida
// e monta (`montarSemanaTvde`, a lógica pura, copiada de `pages/Tvde.tsx`) e grava pelos serviços
// do TVDE da web SEM os mudar (`salvarSemana`, `removerSemana`, `definirSegMes`, `criarDespesaTvde`,
// `removerDespesaTvde`, `salvarConfigTvde`), pelo mesmo caminho do registo (`gravar`: caixa de saída
// e limite de 2 s). NADA aqui regista a receita nas finanças nem a desfaz (`lancarReceitaSemana` e
// `desfazerLancamentoSemana` são da P8f).
//
// Nenhum dado do TVDE é gravado como lista inteira: cada coisa vai ao seu sítio (`tvde/semanas/{n}`,
// `tvde/segPorMes/{mês}`, `tvde/despesas/{id}`, e a conta e a fonte cada uma no seu campo de
// `tvde/cfg`). Por isso tudo passa pela caixa de saída, é idempotente ao reenviar (o id da despesa
// nasce no telemóvel) e não exige rede. Cada operação é UM pacote com UM ponto de desfazer (o
// `snapshotHistorico` do serviço). Duas cópias da mesma semana em dois aparelhos sem rede: ganha a
// última.
//
// Tudo se lê da store NESTE instante (não o que a folha mostrava ao abrir): TVDE por carregar ou com
// erro, `MSG_SEM_SINCRONIZAR` (gravar a partir de uma lista incompleta é arriscado, e apagar uma
// semana depende de saber se está lançada nas finanças); a conta destino e a fonte também pedem a
// configuração da conta carregada. Criar uma semana que já existe recusa (nunca a pisa).
//
// Limite aceite: se, sem rede, outro aparelho registar a receita de uma semana depois de esta a ter
// apagado aqui (e antes de o pacote seguir), sobra a receita nas finanças e a marca de lançada
// fica sem semana.
import {
  criarDespesaTvde as criarDespesaNoServico,
  definirSegMes,
  removerDespesaTvde,
  removerSemana,
  salvarConfigTvde,
  salvarSemana,
} from "@partilhado/services/tvdeService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import type { DadosTvde, Id, YearMonth } from "@partilhado/types";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import {
  montarDespesaTvde,
  montarSegMes,
  montarSemana,
  semanaPodeApagar,
  semanaPodeGuardar,
  type CamposSemana,
} from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";

type Avisar = ((mensagem: string) => void) | undefined;

export const MSG_DESPESA_TVDE_JA_NAO_EXISTE = "Esta despesa já não existe.";
export const MSG_CONTA_JA_NAO_EXISTE = "Esta conta já não existe.";
export const MSG_FONTE_JA_NAO_EXISTE = "Esta fonte já não existe.";

const invalido = (erro: string): Promise<ResultadoRegisto> =>
  Promise.resolve({ estado: "invalido", erro });

/** O TVDE como está na conta agora, ou a frase de porque não se pode seguir. */
export function lerAgora(): { dados: DadosTvde } | { erro: string } {
  const { dados, carregado, erro } = useTvdeStore.getState();
  return !carregado || erro ? { erro: MSG_SEM_SINCRONIZAR } : { dados };
}

/** Como `lerAgora`, mais a configuração da conta (a conta destino e a fonte dependem dela). */
function lerComConfiguracao() {
  const agora = lerAgora();
  if ("erro" in agora) return agora;
  const { cfg, carregado, erro } = useCfgStore.getState();
  return !carregado || erro ? { erro: MSG_SEM_SINCRONIZAR } : { ...agora, cfgConta: cfg };
}

// ---- Semanas ----

/** Guarda a semana `n`. `modo` fixa-se quando a folha abre: «criar» recusa se a semana já existe
 *  agora (outro aparelho a registou entretanto); «editar» recusa se já não existe (não a ressuscita). */
export function guardarSemana(
  uid: string,
  n: number,
  modo: "criar" | "editar",
  entrada: CamposSemana,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const recusa = semanaPodeGuardar(agora.dados, n, modo);
  if (recusa) return invalido(recusa);
  const r = montarSemana(entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => salvarSemana(uid, n, r.semana),
    `Semana ${n} guardada`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga a semana `n`. Recusa se já está registada nas finanças (a receita ficaria sem semana):
 *  lê-se `lancamentos[n]` da store NESTE instante. A confirmação é de quem chama. */
export function apagarSemana(uid: string, n: number, avisar?: Avisar): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const recusa = semanaPodeApagar(agora.dados, n);
  if (recusa) return invalido(recusa);
  return gravar(uid, () => removerSemana(uid, n), "Semana apagada", avisar, MSG_ERRO_APAGAR);
}

// ---- Segurança Social ----

/** Define a Segurança Social de um mês de pagamento; 0 apaga a do mês. Vazio recusa. */
export function definirSegSocial(
  uid: string,
  entrada: { mes: YearMonth; valor: number | null },
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const r = montarSegMes(entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => definirSegMes(uid, r.mes, r.valor),
    r.valor === null ? "Seg. Social apagada" : "Seg. Social registada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

// ---- Despesas do TVDE ----

/** Regista uma despesa do TVDE com a data de HOJE. O id nasce no telemóvel. */
export function criarDespesaTvde(
  uid: string,
  entrada: { valor: number | null; descricao: string },
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const r = montarDespesaTvde({ ...entrada, hoje: hojeIso() });
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => criarDespesaNoServico(uid, r.dados),
    "Despesa TVDE registada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga uma despesa do TVDE. A confirmação é de quem chama. */
export function apagarDespesaTvde(uid: string, id: Id, avisar?: Avisar): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  if (!agora.dados.despesas.some((d) => d.id === id))
    return invalido(MSG_DESPESA_TVDE_JA_NAO_EXISTE);
  return gravar(uid, () => removerDespesaTvde(uid, id), "Despesa apagada", avisar, MSG_ERRO_APAGAR);
}

// ---- Conta destino e fonte da receita ----

/** Escolhe a conta destino da receita (só uma que ainda exista na lista de contas). */
export function escolherContaDestino(
  uid: string,
  conta: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerComConfiguracao();
  if ("erro" in agora) return invalido(agora.erro);
  if (!agora.cfgConta.contasCartoes.includes(conta)) return invalido(MSG_CONTA_JA_NAO_EXISTE);
  return gravar(
    uid,
    () => salvarConfigTvde(uid, { contaReceita: conta }),
    "Conta destino guardada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Escolhe a fonte da receita: uma da lista de fontes, ou a que já está guardada (que entra no
 *  seletor mesmo que tenha sido apagada das fontes, como na web). */
export function escolherFonte(
  uid: string,
  fonte: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerComConfiguracao();
  if ("erro" in agora) return invalido(agora.erro);
  const atual = agora.dados.cfg.fonteReceita ?? "TVDE";
  if (fonte !== atual && !agora.cfgConta.fontesReceita.includes(fonte))
    return invalido(MSG_FONTE_JA_NAO_EXISTE);
  return gravar(
    uid,
    () => salvarConfigTvde(uid, { fonteReceita: fonte }),
    "Fonte da receita guardada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}
