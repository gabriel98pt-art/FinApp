// A conversa do Copiloto LOCAL (P7e): pergunta, resposta e, se o plano a trouxer, a ação de separar
// para um fundo. Vive no estado do ecrã que a usa (o Início): sobrevive a fechar a folha e morre ao
// sair da conta ou da app. NUNCA vai para o disco, para o MMKV, para `erros_app`, para o toast nem
// para a rede: a pergunta é dado da pessoa. No máximo 30 trocas, a mais recente primeiro.
//
// As contas são as de `utils/analise/respostaLocal.ts` (a mesma cascata da web, sem IA). Os dados
// lêem-se das stores NO MOMENTO da pergunta, como a web que as lê no desenho: nunca de uma cópia
// velha. Se algo falhar a responder, regista-se SÓ o erro (sem a pergunta, nem sequer dentro da
// mensagem) e a pessoa vê «Não foi possível responder agora.».
import { useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { AcaoPlano } from "@partilhado/utils/analise/copilotoPlano";
import {
  partirNegrito,
  textoSimples,
  type SegmentoTexto,
} from "@partilhado/utils/analise/partirNegrito";
import { contextoDoCopiloto, responderLocal } from "@partilhado/utils/analise/respostaLocal";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { separarParaFundo } from "../registo/acoesCopiloto";
import { registarFalha } from "../registo/registarFaturas";

export const MAX_TROCAS = 30;
export const MAX_PERGUNTA = 200;
export const MSG_ERRO_RESPONDER = "Não foi possível responder agora.";

export interface Troca {
  id: number;
  pergunta: string;
  segmentos: SegmentoTexto[];
  /** Só na troca mais recente que a trouxe; uma pergunta nova apaga-a. */
  acao: AcaoPlano | null;
  /** O resultado de separar: o aviso de sucesso ou a frase do erro (dentro da folha, o toast fica
   *  por baixo dela). */
  nota: { texto: string; erro: boolean } | null;
  /** A resposta não saiu (`MSG_ERRO_RESPONDER`): a folha mostra «Tentar outra vez». Só em memória. */
  erro?: true;
}

export interface ConversaCopiloto {
  /** A mais recente primeiro. */
  trocas: Troca[];
  perguntar: (pergunta: string) => void;
  separar: (id: number) => void;
  /** Volta a mandar a pergunta de uma troca com erro (a que está em memória; nunca vai para disco)
   *  e substitui essa troca pela nova. */
  tentarOutraVez: (id: number) => void;
  /** Nova conversa: apaga as trocas em memória. */
  limpar: () => void;
  /** Esta conversa está a separar (a confirmar ou a gravar). */
  aSeparar: boolean;
}

/** O erro sem a pergunta: nem a mensagem nem a pilha a podem trazer. */
function erroSemPergunta(e: unknown, pergunta: string): Error {
  const erro = e instanceof Error ? e : new Error(String(e));
  const tirar = (t: string | undefined) => t?.split(pergunta).join("[pergunta]");
  const novo = new Error(tirar(erro.message));
  novo.name = erro.name;
  novo.stack = tirar(erro.stack);
  return novo;
}

interface Estado {
  uid: string | undefined;
  trocas: Troca[];
  feitas: number;
}

export function useConversaCopiloto(): ConversaCopiloto {
  const uid = useAuthStore((s) => s.sessao?.uid);
  // `feitas` conta as perguntas já feitas: roda o fraseado (a variante, como a web) e dá o id da
  // troca. Guarda o uid a que pertence: sair da conta (ou entrar noutra) apaga a conversa.
  const [estado, setEstado] = useState<Estado>({ uid, trocas: [], feitas: 0 });
  // Ajustar durante o render: assim que o uid muda a conversa antiga apaga-se. Sem isto, A, B e A
  // outra vez (sem nenhuma pergunta pelo meio, com o Início ainda montado) ressuscitava a de A.
  if (estado.uid !== uid) setEstado({ uid, trocas: [], feitas: 0 });
  const conversa = estado.uid === uid ? estado : { uid, trocas: [], feitas: 0 };
  const [aSeparar, setASeparar] = useState(false);
  const separando = useRef(false);

  function mudar(f: (e: Estado) => Estado) {
    setEstado((e) => f(e.uid === uid ? e : { uid, trocas: [], feitas: 0 }));
  }

  function atualizar(id: number, mudancas: Partial<Pick<Troca, "acao" | "nota">>) {
    mudar((e) => ({
      ...e,
      trocas: e.trocas.map((t) => (t.id === id ? { ...t, ...mudancas } : t)),
    }));
  }

  function perguntar(texto: string, substituir?: number) {
    const pergunta = texto.trim().slice(0, MAX_PERGUNTA);
    if (pergunta === "") return;
    let resposta: string;
    let acao: AcaoPlano | null = null;
    let erro = false;
    try {
      const dados = {
        receitas: useReceitasStore.getState().itens,
        despesas: useDespesasStore.getState().itens,
        parcelas: useParcelasStore.getState().itens,
        veiculo: useVeiculoStore.getState().dados,
        despesasFixas: useDespesasFixasStore.getState().itens,
        transferencias: useTransferenciasStore.getState().itens,
        eventos: useEventosStore.getState().itens,
        fundos: useFundosStore.getState().itens,
        cfg: useCfgStore.getState().cfg,
      };
      const ctx = contextoDoCopiloto(
        dados,
        useMesVisivelStore.getState().mes,
        hojeIso(),
        conversa.feitas,
      );
      ({ resposta, acao } = responderLocal(pergunta, ctx));
    } catch (e) {
      if (uid) registarFalha(uid, erroSemPergunta(e, pergunta));
      resposta = MSG_ERRO_RESPONDER;
      acao = null;
      erro = true;
    }
    const segmentos = partirNegrito(resposta);
    // Uma pergunta nova apaga a ação das anteriores: só a resposta mais recente pode oferecê-la.
    mudar((e) => ({
      ...e,
      feitas: e.feitas + 1,
      trocas: [
        {
          id: e.feitas + 1,
          pergunta,
          segmentos,
          acao,
          nota: null,
          ...(erro ? { erro: true as const } : {}),
        },
        ...e.trocas
          .filter((t) => t.id !== substituir)
          .map((t) => (t.acao ? { ...t, acao: null } : t)),
      ].slice(0, MAX_TROCAS),
    }));
    AccessibilityInfo.announceForAccessibility(textoSimples(segmentos));
  }

  async function separar(id: number) {
    const acao = conversa.trocas.find((t) => t.id === id)?.acao;
    if (!acao || separando.current) return;
    separando.current = true;
    setASeparar(true);
    atualizar(id, { nota: null });
    try {
      const r = await separarParaFundo(acao, (aviso) =>
        atualizar(id, { acao: null, nota: { texto: aviso, erro: false } }),
      );
      if (r.estado === "recusado" || r.estado === "semResposta") {
        atualizar(id, { nota: { texto: r.erro, erro: true } });
      }
    } finally {
      separando.current = false;
      setASeparar(false);
    }
  }

  function tentarOutraVez(id: number) {
    const troca = conversa.trocas.find((t) => t.id === id);
    if (troca?.erro) perguntar(troca.pergunta, id);
  }

  function limpar() {
    // `feitas` fica: dá os ids das trocas, e um «Separar» a correr não pode cair numa troca nova.
    mudar((e) => ({ ...e, trocas: [] }));
  }

  return {
    trocas: conversa.trocas,
    perguntar: (pergunta) => perguntar(pergunta),
    separar: (id) => void separar(id),
    tentarOutraVez,
    limpar,
    aSeparar,
  };
}
