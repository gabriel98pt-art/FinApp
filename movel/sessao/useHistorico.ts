// Desfazer e refazer para a interface (P4c): o estado dos dois botões e as duas ações sobre o
// `historicoStore` partilhado (o mesmo da web). Cada passo grava só o que mudou (ver
// `utils/dados/diferencaEstados.ts`) pela caixa de saída, por isso funciona sem rede e chega uma
// só vez ao voltar a rede. O aviso («↩ Desfeito», «↪ Refeito» ou o erro) é do próprio store.
//
// A pilha vive na memória da sessão (como na web): fechar a app ou sair da conta esvazia-a.
// Limites conhecidos, herdados do código partilhado:
// - O que se desfaz é o ESTADO das folhas que mudaram, em valor final. Desfazer uma contribuição
//   para um fundo repõe o valor de antes, e pisa uma contribuição feita entretanto noutro
//   aparelho (a contribuição em si pede rede e não passa pela fila).
// - Se o servidor recusar o desfazer, a pilha já andou um passo (o store avança-a antes de
//   gravar) e o aviso diz que não foi possível: o passo seguinte salta o que falhou.
import { useRef, useState } from "react";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import { podeDesfazer, podeRefazer } from "@partilhado/utils/planeamento/historico";

export interface AcoesHistorico {
  podeDesfazer: boolean;
  podeRefazer: boolean;
  /** Um passo a gravar: os dois botões ficam desativados até acabar (toque duplo não anda dois). */
  ocupado: boolean;
  desfazer: () => Promise<void>;
  refazer: () => Promise<void>;
}

export function useHistorico(): AcoesHistorico {
  const pilha = useHistoricoStore((s) => s.pilha);
  // Sem conta ligada o histórico não existe: nada a desfazer.
  const ligado = useHistoricoStore((s) => s.uid !== null);
  const [ocupado, setOcupado] = useState(false);
  const emCurso = useRef(false);

  async function executar(passo: () => Promise<void>) {
    if (emCurso.current) return;
    emCurso.current = true;
    setOcupado(true);
    try {
      await passo();
    } finally {
      emCurso.current = false;
      setOcupado(false);
    }
  }

  return {
    podeDesfazer: ligado && !ocupado && podeDesfazer(pilha),
    podeRefazer: ligado && !ocupado && podeRefazer(pilha),
    ocupado,
    desfazer: () => executar(() => useHistoricoStore.getState().desfazer()),
    refazer: () => executar(() => useHistoricoStore.getState().refazer()),
  };
}
