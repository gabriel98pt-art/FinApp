// Liga a nativa à conta: faz o que a web faz em `useSyncConta`, mais o que só a nativa precisa
// (espelhos em MMKV que sobrevivem ao fecho da app e por isso têm de ser da conta certa).
import { useEffect } from "react";
import { iniciarReenvio } from "@partilhado/services/outbox";
import { iniciarSyncConta } from "@partilhado/services/syncService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { cancelarAvisos } from "../agendadas/avisos";
import { iniciarFilaAtalho } from "../atalho/iniciarFilaAtalho";
import { carregarDadosDemo } from "../dev/demo/demo";
import { iniciarAgendadas, registarErroDeAviso } from "../registo/registarAgendadas";
import { esquecerConta, prepararConta } from "./contaAtiva";
import { demoLigado } from "./modoDemo";
import { observarLigacao } from "./ligacao";
import { consumirReposicao, useSyncEstadoStore } from "./syncEstado";

/** Montar uma vez, na raiz. Os ecrãs perguntam `useContaPronta()` antes de mostrar a conta. */
export function useSessaoConta(): void {
  const status = useAuthStore((s) => s.status);
  const uid = useAuthStore((s) => s.sessao?.uid);
  const tentativa = useSyncEstadoStore((s) => s.tentativa);

  // Sem sessão: nada da conta fica no aparelho. Corre depois da limpeza do efeito de baixo
  // (que repõe as stores), por isso o MMKV fica mesmo vazio.
  useEffect(() => {
    // No demo a sessão real fica guardada para quando se sair dele.
    if (status !== "deslogado" || demoLigado()) return;
    esquecerConta();
    // Sair da conta: nenhum aviso dos agendados fica no sistema.
    void cancelarAvisos(registarErroDeAviso(null));
    useSyncEstadoStore.setState({ contaPreparada: null });
  }, [status]);

  useEffect(() => {
    if (!uid) return;
    // Outra conta (os espelhos foram limpos): os avisos da anterior saem do sistema.
    if (prepararConta(uid)) void cancelarAvisos(registarErroDeAviso(uid));
    if (demoLigado()) {
      // Sem sincronizar, sem reenviar e sem vigiar a ligação: os dados de exemplo ficam só aqui.
      carregarDadosDemo();
      useSyncEstadoStore.setState({ contaPreparada: uid });
      return;
    }
    const repor = consumirReposicao();
    // Nunca pôr um ouvinte em `fin_v5` ou `users/{uid}`: o `get` do backup passaria a devolver
    // a cópia do ouvinte.
    const parar = iniciarSyncConta(uid);
    // Caixa de saída: reenvia o que ficou por enviar DESTA conta (a fila é por conta) e volta a
    // reenviar quando a app regressa ao primeiro plano. Os pacotes de outra conta ficam guardados.
    const pararReenvio = iniciarReenvio(uid);
    // Os agendados (F5): espelho em memória e avisos do sistema; o ramo é só da nativa.
    const pararAgendadas = iniciarAgendadas(uid);
    // Pagamentos do Apple Pay que o Atalho deixou na pasta da app (P12b): entram na caixa de saída.
    const pararAtalho = iniciarFilaAtalho(uid);
    // Reinício manual: repõe já, antes de qualquer callback do banco, o que estava no ecrã.
    repor?.();
    useSyncEstadoStore.setState({ contaPreparada: uid });
    const pararLigacao = observarLigacao((ligado) =>
      useSyncEstadoStore.setState({ ligado, ligacaoConfirmada: ligado }),
    );
    return () => {
      pararLigacao();
      useSyncEstadoStore.setState({ ligacaoConfirmada: false });
      pararReenvio();
      pararAgendadas();
      pararAtalho();
      parar();
    };
  }, [uid, tentativa]);
}
