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
//
// P8d: criar, editar e encerrar uma despesa fixa, e criar, apagar e renomear os locais de
// abastecimento. As fixas seguem o mesmo caminho (`gravar`: caixa de saída e limite de 2 s), mas
// editar e encerrar gravam SÓ os campos que mudam, cada um no seu caminho (`gravarCamposFixaVeiculo`),
// nunca a fixa inteira: assim uma edição guardada sem rede nunca apaga a marca de «paga» posta
// noutro aparelho. Encerrar só põe `fim` no mês de hoje (o histórico de meses pagos fica).
//
// Os LOCAIS são a lista `cfg/locaisCarregamento`, que se grava inteira: criar e apagar pedem rede
// primeiro (`exigirRede`; a frase passa tal e qual e não vai para `erros_app`), para uma lista velha,
// guardada na caixa e enviada tarde, nunca pisar o local criado noutro aparelho. Renomear é o
// `renomearLocal` da web tal como está (um só `update`, já com `exigirRede`, que muda a lista e o
// local de cada abastecimento): só se arranca com o veículo carregado, senão a cascata não apanhava
// os abastecimentos. Apagar um local não mexe nos abastecimentos que o usam. Um pedido de locais de
// cada vez, porque duas listas escritas a partir da mesma lista velha perdiam um dos nomes.
import {
  alternarPagoFixaVeiculo,
  atualizarCarga,
  atualizarDespesaVeiculo,
  atualizarKm,
  criarFixaVeiculo,
  criarKm,
  gravarCamposFixaVeiculo,
  removerCarga,
  removerDespesaVeiculo,
  removerKm,
} from "@partilhado/services/veiculoService";
import {
  adicionarItemLista,
  removerItemLista,
  renomearLocal,
} from "@partilhado/services/cfgService";
import { exigirRede } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { ConfigConta, DadosVeiculo, Id, YearMonth } from "@partilhado/types";
import { fixaEfetivamentePaga } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { MSG_SEM_REDE, mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { validarNomeNovo } from "@partilhado/utils/dados/renomear";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import {
  montarEdicaoFixa,
  montarEncerrarFixa,
  montarNovaFixa,
  type EntradaFixa,
} from "@partilhado/utils/tvde-e-veiculo/montarFixaVeiculo";
import {
  montarEdicaoCarga,
  montarEdicaoDespesaVeiculo,
  montarKm,
  type EntradaEdicaoCarga,
  type EntradaEdicaoDespesaVeiculo,
  type EntradaKm,
} from "@partilhado/utils/tvde-e-veiculo/montarEdicaoVeiculo";
import { esperarResposta, MSG_SEM_SINCRONIZAR } from "./registarFaturas";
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
export const MSG_FIXA_ENCERRADA = "Esta fixa já terminou antes de hoje.";
export const MSG_LOCAL_JA_NAO_EXISTE = "Este local já não existe.";
export const MSG_LOCAL_EM_CURSO = "Há um pedido de locais em curso. Aguarde.";
export const MSG_ERRO_REGISTAR_LOCAL = "Não foi possível registar.";
export const MSG_ERRO_APAGAR_LOCAL = "Não foi possível apagar.";
export const MSG_ERRO_RENOMEAR_LOCAL = "Não foi possível renomear.";
export const MSG_SEM_RESPOSTA_RENOMEAR =
  "Sem resposta do servidor. Confira o nome do local antes de o renomear outra vez.";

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

// ---- Fixas: criar, editar e encerrar (P8d) ----

/** A fixa nova: o MESMO pacote da web (`veiculo/despesasFixas/{id}` com categoria «Veículo»,
 *  `pagoPorMes` vazio e sem `inicio`). O id nasce no telemóvel. */
export function criarFixa(
  uid: string,
  entrada: EntradaFixa,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarNovaFixa(entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => criarFixaVeiculo(uid, r.dados),
    "Despesa fixa criada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Edita a fixa: só `descricao`, `valor`, `diaVencimento`, `nota` e `categoria`, cada um no seu
 *  caminho. A marca de paga, a conta e o débito automático nunca se tocam. */
export function editarFixa(
  uid: string,
  id: Id,
  entrada: EntradaFixa,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  if (!agora.dados.despesasFixas.some((f) => f.id === id)) return invalido(MSG_FIXA_JA_NAO_EXISTE);
  const r = montarEdicaoFixa(entrada);
  if (!r.ok) return invalido(r.erro);
  return gravar(
    uid,
    () => gravarCamposFixaVeiculo(uid, id, r.campos),
    "Despesa fixa atualizada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** A fixa já terminou antes do mês de hoje (encerrá-la outra vez estendia-a até hoje). Quem pergunta
 *  «Apagar X?» verifica isto ANTES de perguntar. */
export function fixaJaTerminou(fixa: { fim?: YearMonth | null }): boolean {
  return !!fixa.fim && fixa.fim < mesAtual();
}

/** «Apagar» uma fixa não a apaga: encerra-a a partir de agora (`fim` = mês de hoje), e o histórico
 *  de meses pagos fica. Diferença para a web: uma fixa que já terminou antes de hoje recusa-se (a
 *  web voltava a estendê-la até hoje e ressuscitava meses «a pagar» no passado). A confirmação é de
 *  quem chama. */
export function encerrarFixa(uid: string, id: Id, avisar?: Avisar): Promise<ResultadoRegisto> {
  const agora = lerAgora();
  if ("erro" in agora) return invalido(agora.erro);
  const fixa = agora.dados.despesasFixas.find((f) => f.id === id);
  if (!fixa) return invalido(MSG_FIXA_JA_NAO_EXISTE);
  if (fixaJaTerminou(fixa)) return invalido(MSG_FIXA_ENCERRADA);
  return gravar(
    uid,
    () => gravarCamposFixaVeiculo(uid, id, montarEncerrarFixa(mesAtual())),
    "Despesa fixa encerrada — o histórico de meses pagos continua ali",
    avisar,
    MSG_ERRO_APAGAR,
  );
}

// ---- Locais de abastecimento: criar, apagar e renomear (P8d) ----

/** Um pedido de locais de cada vez, também enquanto uma resposta tardia não chega. */
let localEmCurso = false;
const libertarLocal = () => {
  localEmCurso = false;
};

/** Sem rede (ou com envios por enviar) a frase do `exigirRede` passa tal e qual, sem ir para
 *  `erros_app`: é o caminho normal sem ligação. Exportada: as categorias (`registarCategorias.ts`)
 *  pedem rede da mesma maneira. */
export async function semRede(uid: string): Promise<ResultadoRegisto | null> {
  try {
    await exigirRede(uid);
    return null;
  } catch (e) {
    return { estado: "recusado", erro: mensagemDeErroDados(e, MSG_SEM_REDE) };
  }
}

/** A configuração como está agora. Por carregar ou com erro a lista de locais podia ser a de
 *  omissão, e gravá-la apagava os locais da conta. */
function cfgAgora(): { cfg: ConfigConta } | { erro: string } {
  const { cfg, carregado, erro } = useCfgStore.getState();
  return !carregado || erro ? { erro: MSG_SEM_SINCRONIZAR } : { cfg };
}

/** Regista um local novo. Recusa `. # $ [ ] /` no nome (diferença para a web, pergunta 16). */
export async function criarLocal(
  uid: string,
  nome: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const limpo = nome.trim();
  if (!limpo) return { estado: "invalido", erro: "Escreva um nome primeiro." };
  if (localEmCurso) return { estado: "invalido", erro: MSG_LOCAL_EM_CURSO };
  localEmCurso = true;
  try {
    const recusa = await semRede(uid);
    if (recusa) return recusa;
    const agora = cfgAgora();
    if ("erro" in agora) return { estado: "invalido", erro: agora.erro };
    try {
      validarNomeNovo(agora.cfg.locaisCarregamento, "", limpo);
    } catch (e) {
      return { estado: "invalido", erro: mensagemDeErroDados(e, "Nome inválido.") };
    }
    return await gravar(
      uid,
      () => adicionarItemLista(uid, agora.cfg, "locaisCarregamento", limpo),
      `${limpo} registado`,
      avisar,
      MSG_ERRO_REGISTAR_LOCAL,
    );
  } finally {
    libertarLocal();
  }
}

/** Apaga um local da lista. Os abastecimentos que o usam não mudam. A confirmação é de quem chama. */
export async function apagarLocal(
  uid: string,
  nome: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (localEmCurso) return { estado: "invalido", erro: MSG_LOCAL_EM_CURSO };
  localEmCurso = true;
  try {
    const recusa = await semRede(uid);
    if (recusa) return recusa;
    const agora = cfgAgora();
    if ("erro" in agora) return { estado: "invalido", erro: agora.erro };
    if (!agora.cfg.locaisCarregamento.includes(nome)) {
      return { estado: "invalido", erro: MSG_LOCAL_JA_NAO_EXISTE };
    }
    return await gravar(
      uid,
      () => removerItemLista(uid, agora.cfg, "locaisCarregamento", nome),
      `${nome} apagado`,
      avisar,
      MSG_ERRO_APAGAR_LOCAL,
    );
  } finally {
    libertarLocal();
  }
}

/** Renomeia o local na lista e em todos os abastecimentos que o usam, com o `renomearLocal` da web
 *  (um só `update`, escrita direta, nunca pela caixa). Espera até 15 s pelo servidor: passado o
 *  tempo diz «sem resposta» e o pedido seguinte só é aceite quando a resposta chegar. */
export async function renomearLocalVeiculo(
  uid: string,
  de: string,
  para: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (localEmCurso) return { estado: "invalido", erro: MSG_LOCAL_EM_CURSO };
  localEmCurso = true;
  let tardio = false;
  try {
    const recusa = await semRede(uid);
    if (recusa) return recusa;
    // Só DEPOIS da rede se lê a conta. Sem os abastecimentos a cascata deixava-os com o nome velho.
    const cfg = cfgAgora();
    if ("erro" in cfg) return { estado: "invalido", erro: cfg.erro };
    const veiculo = lerAgora();
    if ("erro" in veiculo) return { estado: "invalido", erro: veiculo.erro };
    if (!cfg.cfg.locaisCarregamento.includes(de)) {
      return { estado: "invalido", erro: MSG_LOCAL_JA_NAO_EXISTE };
    }
    let nome: string;
    try {
      nome = validarNomeNovo(cfg.cfg.locaisCarregamento, de, para);
    } catch (e) {
      return { estado: "invalido", erro: mensagemDeErroDados(e, "Nome inválido.") };
    }
    const r = await esperarResposta(
      uid,
      renomearLocal(uid, cfg.cfg, de, nome),
      MSG_ERRO_RENOMEAR_LOCAL,
      `Agora chama-se ${nome}`,
      avisar ?? mostrarToast,
    );
    if (r.estado === "semResposta") {
      tardio = true;
      void r.fim.then(libertarLocal);
      mostrarToast(MSG_SEM_RESPOSTA_RENOMEAR);
      return { estado: "pedido" };
    }
    return r.estado === "recusado" ? { estado: "recusado", erro: r.erro } : { estado: "pedido" };
  } finally {
    if (!tardio) libertarLocal();
  }
}
