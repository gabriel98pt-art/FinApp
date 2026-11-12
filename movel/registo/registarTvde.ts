// Gravar na nativa o que o ecrã TVDE escreve (P8e e P8f): a semana (criar, editar, apagar), a
// Segurança Social por mês, as despesas do TVDE (criar e apagar), a conta destino e a fonte da
// receita, e (P8f) registar a receita da semana nas finanças e desfazer esse lançamento. Valida
// e monta (`montarSemanaTvde`, a lógica pura, copiada de `pages/Tvde.tsx`) e grava pelos serviços
// do TVDE da web SEM os mudar (`salvarSemana`, `removerSemana`, `definirSegMes`, `criarDespesaTvde`,
// `removerDespesaTvde`, `salvarConfigTvde`), pelo mesmo caminho do registo (`gravar`: caixa de saída
// e limite de 2 s).
//
// Nenhum dado do TVDE é gravado como lista inteira: cada coisa vai ao seu sítio (`tvde/semanas/{n}`,
// `tvde/segPorMes/{mês}`, `tvde/despesas/{id}`, e a conta e a fonte cada uma no seu campo de
// `tvde/cfg`). Por isso tudo passa pela caixa de saída, é idempotente ao reenviar (o id da despesa
// nasce no telemóvel) e não exige rede. Cada operação é UM pacote com UM ponto de desfazer (o
// `snapshotHistorico` do serviço). Duas cópias da mesma semana em dois aparelhos sem rede: ganha a
// última.
//
// EXCEÇÃO (P8f, dinheiro): registar a receita da semana (`registarReceitaSemana`) e desfazê-la
// (`desfazerReceitaSemana`) pedem REDE e são UMA escrita direta na raiz da conta, NUNCA pela caixa
// nem por `gravar`/`gravarComLimite`. Motivo: o pacote tem a receita nova (id novo) e a marca
// `tvde/lancamentos/{n}` juntas; guardado e reenviado tarde, lançaria a mesma semana duas vezes se
// outro aparelho a registasse entretanto, e um desfazer reenviado tarde apagaria a marca de um
// lançamento novo. Segue o desenho das faturas (`registarFaturas.ts`): (1) `exigirRede` (a frase
// passa tal e qual e não vai para `erros_app`); (2) SÓ DEPOIS lê-se a conta das stores, nesse
// instante; (3) confere-se que é o que a pessoa viu (o valor da receita, ou o id da marca); (4) UMA
// escrita com o limite de 15 s. Sem resposta: `semResposta` e não se aceita outro pedido até haver.
//
// Tudo se lê da store NESTE instante (não o que a folha mostrava ao abrir): TVDE por carregar ou com
// erro, `MSG_SEM_SINCRONIZAR` (gravar a partir de uma lista incompleta é arriscado, e apagar uma
// semana depende de saber se está lançada nas finanças); a conta destino e a fonte também pedem a
// configuração da conta carregada. Criar uma semana que já existe recusa (nunca a pisa).
//
// Limite aceite: se, sem rede, outro aparelho registar a receita de uma semana depois de esta a ter
// apagado aqui (e antes de o pacote seguir), sobra a receita nas finanças e a marca de lançada
// fica sem semana.
import { exigirRede } from "@partilhado/services/outbox";
import {
  criarDespesaTvde as criarDespesaNoServico,
  definirSegMes,
  desfazerLancamentoSemana,
  lancarReceitaSemana,
  removerDespesaTvde,
  removerSemana,
  salvarConfigTvde,
  salvarSemana,
} from "@partilhado/services/tvdeService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import type { Cents, DadosTvde, Id, YearMonth } from "@partilhado/types";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import {
  montarDespesaTvde,
  montarSegMes,
  montarSemana,
  receitaParaLancar,
  semanaPodeApagar,
  semanaPodeGuardar,
  type CamposSemana,
} from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import {
  esperarResposta,
  MSG_SEM_SINCRONIZAR,
  registarFalha,
  type ResultadoFatura,
} from "./registarFaturas";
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
export function lerComConfiguracao() {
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

// ---- Receita da semana nas finanças (P8f): só com rede, escrita direta ----

export const MSG_SEMANA_MUDOU = "A semana mudou entretanto. Veja os valores e tente de novo.";
export const MSG_LANCAMENTO_MUDOU = "O lançamento mudou entretanto. Veja a semana e tente de novo.";
export const MSG_SEM_RESPOSTA_RECEITA =
  "Sem resposta do servidor. Confira a semana antes de registar outra vez.";
export const MSG_RECEITA_EM_CURSO = "Há um pedido de receita em curso. Aguarde.";
const MSG_ERRO_REGISTAR_RECEITA = "Não foi possível registar a receita.";
const MSG_ERRO_DESFAZER_LANCAMENTO = "Não foi possível desfazer o lançamento.";

/** Um pedido de receita de cada vez (registar ou desfazer: mexem na mesma marca), também enquanto
 *  uma resposta tardia não chega. */
let receitaEmCurso = false;
const libertarReceita = () => {
  receitaEmCurso = false;
};

/** Faz o pedido com a rede garantida, a conta lida a seguir e UMA escrita com o limite de 15 s.
 *  `conferir` vê a conta de agora e devolve a frase de recusa, ou `null` e a escrita a fazer. */
async function receitaDireta(
  uid: string,
  mensagemErro: string,
  ok: string,
  avisar: Avisar,
  conferir: (agora: {
    dados: DadosTvde;
    contasCartoes: string[];
  }) => string | (() => Promise<void>),
): Promise<ResultadoFatura> {
  if (receitaEmCurso) return { estado: "recusado", erro: MSG_RECEITA_EM_CURSO };
  receitaEmCurso = true;
  let tardio = false;
  try {
    try {
      // Sem rede ou com envios por enviar: a frase do `exigirRede` passa tal e qual.
      await exigirRede(uid);
    } catch (e) {
      return { estado: "recusado", erro: mensagemDeErroDados(e, mensagemErro) };
    }
    // Só DEPOIS da rede se lê a conta: uma lista que mudou durante a espera é a que vale.
    const agora = lerComConfiguracao();
    if ("erro" in agora) return { estado: "recusado", erro: agora.erro };
    const escrever = conferir({ dados: agora.dados, contasCartoes: agora.cfgConta.contasCartoes });
    if (typeof escrever === "string") return { estado: "recusado", erro: escrever };
    const r = await esperarResposta(uid, escrever(), mensagemErro, ok, avisar ?? mostrarToast);
    if (r.estado === "semResposta") {
      tardio = true;
      void r.fim.then(libertarReceita);
    }
    return r;
  } catch (e) {
    // Dados estranhos podem fazer o cálculo lançar: o erro vai para `erros_app` e para o aviso.
    registarFalha(uid, e);
    return { estado: "recusado", erro: mensagemDeErroDados(e, mensagemErro) };
  } finally {
    if (!tardio) libertarReceita();
  }
}

/** Regista a receita da semana `n` nas finanças. `valorVisto` é o valor (cêntimos, arredondado) que a
 *  pessoa viu na pergunta: se a semana mudou e o valor já é outro, recusa-se sem gravar. */
export function registarReceitaSemana(
  uid: string,
  n: number,
  valorVisto: Cents,
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  return receitaDireta(
    uid,
    MSG_ERRO_REGISTAR_RECEITA,
    "Receita registada nas finanças",
    avisar,
    ({ dados, contasCartoes }) => {
      const r = receitaParaLancar(dados, contasCartoes, n);
      if (!r.ok) return r.erro;
      if (r.valor !== valorVisto) return MSG_SEMANA_MUDOU;
      return () => lancarReceitaSemana(uid, n, dados);
    },
  );
}

/** Desfaz o lançamento da semana `n`: apaga a receita e a marca, juntas. `receitaIdVisto` é a marca
 *  que a pessoa via; se a de agora é outra (ou já não há), recusa. Se a receita já não existir em
 *  Receitas desfaz na mesma (apaga a marca). */
export function desfazerReceitaSemana(
  uid: string,
  n: number,
  receitaIdVisto: Id,
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  return receitaDireta(
    uid,
    MSG_ERRO_DESFAZER_LANCAMENTO,
    "↩ Lançamento desfeito",
    avisar,
    ({ dados }) =>
      dados.lancamentos[String(n)] !== receitaIdVisto
        ? MSG_LANCAMENTO_MUDOU
        : () => desfazerLancamentoSemana(uid, n, receitaIdVisto),
  );
}
