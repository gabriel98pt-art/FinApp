// Gravar na nativa os lançamentos agendados (F5): observar `fin_v5/agendadas`, agendar, editar,
// apagar e confirmar. A lógica pura está em `agendadas/agendadas.ts`; aqui só se grava, pela caixa
// de saída (sem rede o pacote fica no telemóvel e segue sozinho). Os ecrãs chamam isto, nunca o
// Firebase. O `onValue` vive aqui: o ramo `agendadas` é só da nativa, por isso não passa pelo
// `syncService` partilhado (a web nunca o lê).
//
// Desfazer: depois de confirmar, «Desfazer» tira o lançamento criado mas não devolve o agendado
// (o desfazer só conhece as coleções de `capturarEstadoAtual`). Aceite: o agendado já cumpriu o
// seu papel e é raro querer o aviso de volta.
import { onValue, push, ref } from "firebase/database";
import type { ConfigConta, Id } from "@partilhado/types";
import { registrarErro } from "@partilhado/services/erroService";
import { db } from "@partilhado/services/firebase";
import { gravarTrocaDeLado, novoIdDeLancamento } from "@partilhado/services/lancamentosService";
import { localAtual } from "@partilhado/services/localAtual";
import { gravarValor } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import type { EntradaRegisto } from "@partilhado/utils/lancamentos/montarRegisto";
import {
  agendadasDoBanco,
  diaEMes,
  montarAgendada,
  montarConfirmacao,
  montarConfirmacaoDeEntrada,
  type Agendada,
} from "../agendadas/agendadas";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import {
  ouvirToques,
  pedirLicencaSePorDecidir,
  prepararAvisos,
  reconciliarAvisos,
} from "../agendadas/avisos";
import { usePedidoLembretesStore } from "../agendadas/pedidoLembretes";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";

type Avisar = ((mensagem: string) => void) | undefined;

export const MSG_DATA_FUTURA = "Escolha uma data depois de hoje.";

const ramo = (uid: string) => `users/${uid}/fin_v5/agendadas`;
const caminho = (id: Id) => `agendadas/${id}`;

/** Erros dos avisos do sistema: nunca bloqueiam nada, só ficam registados. Sem sessão (`null`, ao
 *  sair da conta) não há onde registar: `erros_app` é da conta. */
export const registarErroDeAviso = (uid: string | null) => (e: unknown) => {
  if (!uid) return;
  void registrarErro(uid, {
    mensagem: `Avisos dos agendados: ${e instanceof Error ? e.message : String(e)}`,
    pilha: e instanceof Error ? e.stack : undefined,
    url: localAtual(),
    timestamp: Date.now(),
  });
};

function reconciliarAgora(uid: string): void {
  void reconciliarAvisos(
    useAgendadasStore.getState().itens,
    useCfgStore.getState().cfg.currency,
    registarErroDeAviso(uid),
  );
}

/** Liga o espelho (e, com ele, os avisos do sistema e o toque neles) à conta `uid`. Devolve quem
 *  desliga. */
export function iniciarAgendadas(uid: string): () => void {
  const aoErro = registarErroDeAviso(uid);
  void prepararAvisos().catch(aoErro);
  const parar = onValue(
    ref(db, ramo(uid)),
    (snap) => {
      useAgendadasStore.setState({
        itens: agendadasDoBanco(snap.val()),
        carregado: true,
        erro: false,
      });
    },
    (erro) => {
      useAgendadasStore.setState({ erro: true });
      aoErro(erro);
    },
  );
  // A cada mudança da lista os avisos do sistema acertam-se com ela.
  const pararAvisos = useAgendadasStore.subscribe((s, antes) => {
    if (s.itens !== antes.itens) reconciliarAgora(uid);
  });
  reconciliarAgora(uid);
  // Tocar num aviso (com a app aberta, em segundo plano ou o toque que a abriu) pede os Lembretes.
  const pararToques = ouvirToques(() => usePedidoLembretesStore.getState().pedir(), aoErro);
  return () => {
    parar();
    pararAvisos();
    pararToques();
  };
}

/** Agenda um lançamento futuro. O 1.º agendado gravado pede a licença dos avisos (uma vez). */
export async function agendarLancamento(
  uid: string,
  entrada: EntradaRegisto,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (entrada.data <= hojeIso()) return { estado: "invalido", erro: MSG_DATA_FUTURA };
  const r = montarAgendada(entrada, Date.now());
  if (!r.ok) return { estado: "invalido", erro: r.erro };
  // O id nasce no telemóvel: reenviar o pacote nunca duplica.
  const id = push(ref(db, ramo(uid))).key!;
  const res = await gravar(
    uid,
    () => gravarValor(uid, caminho(id), r.dados),
    `Agendado para ${diaEMes(entrada.data)}`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
  if (res.estado === "pedido" || res.estado === "guardado") {
    // A licença só se pede depois de gravar; recusada ou por decidir, fica tudo no sino.
    pedirLicencaSePorDecidir()
      .then(() => reconciliarAgora(uid))
      .catch(registarErroDeAviso(uid));
  }
  return res;
}

/** Guarda a edição de um agendado por cima do mesmo caminho (continua agendado). */
export function editarAgendada(
  uid: string,
  original: Agendada,
  entrada: EntradaRegisto,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarAgendada(entrada, original.criadoEm);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => gravarValor(uid, caminho(original.id), r.dados),
    "Alterações guardadas",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga um agendado (Apagar, ou «Não aconteceu» com `ok` = «Descartado»). A confirmação de
 *  apagar é de quem chama. */
export function removerAgendada(
  uid: string,
  id: Id,
  ok: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(uid, () => gravarValor(uid, caminho(id), null), ok, avisar, MSG_ERRO_APAGAR);
}

type Listas = Pick<ConfigConta, "categoriasDespesa" | "fontesReceita" | "contasCartoes">;

/** Confirma um agendado tal como está: cria o lançamento e apaga o agendado num SÓ pacote (com
 *  um só ponto de desfazer). Se não der (cartão apagado…) devolve `invalido` com o porquê. */
export function confirmarAgendada(
  uid: string,
  a: Agendada,
  cfg: Listas,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarConfirmacao(
    a,
    cfg,
    novoIdDeLancamento(uid, a.tipo === "receita" ? "receitas" : "despesasCorrentes"),
  );
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravarConfirmacao(uid, r, avisar);
}

/** «Editar e confirmar»: o mesmo pacote, com o que a pessoa acabou de escrever no formulário. */
export function confirmarComEdicao(
  uid: string,
  agendadaId: Id,
  entrada: EntradaRegisto,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarConfirmacaoDeEntrada(
    agendadaId,
    entrada,
    novoIdDeLancamento(uid, entrada.tipo === "receita" ? "receitas" : "despesasCorrentes"),
  );
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravarConfirmacao(uid, r, avisar);
}

// `gravarTrocaDeLado` é o «um ponto de desfazer + um só pacote» da nativa: serve para qualquer
// pacote multi-caminho (o nome é do primeiro uso).
function gravarConfirmacao(
  uid: string,
  r: { tipo: "despesa" | "receita"; patch: Record<string, unknown> },
  avisar: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => gravarTrocaDeLado(uid, r.patch),
    r.tipo === "receita" ? "Receita registada" : "Despesa registada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}
