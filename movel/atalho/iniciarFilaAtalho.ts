// Liga a fila do Atalho à sessão: lê a pasta ao arrancar (quando a conta já carregou) e sempre que
// a app volta ao primeiro plano. Chamado por `useSessaoConta`, só com conta real (nunca no demo).
import { registrarErro } from "@partilhado/services/erroService";
import { localAtual } from "@partilhado/services/localAtual";
import { filaDuravelAtiva, gravarPatch } from "@partilhado/services/outbox";
import { aoRetomar, armazem } from "@partilhado/services/plataformaOutbox";
import { construirExistentes } from "@partilhado/services/importacaoService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { drenarPastaAtalho } from "./filaAtalho";
import { ficheirosDaFila } from "./pastaAtalho";

const erroAtalho = (uid: string) => (e: unknown) => {
  void registrarErro(uid, {
    mensagem: `Fila do Atalho: ${e instanceof Error ? e.message : String(e)}`,
    pilha: e instanceof Error ? e.stack : undefined,
    url: localAtual(),
    timestamp: Date.now(),
  });
};

export function iniciarFilaAtalho(uid: string): () => void {
  const aoErro = erroAtalho(uid);
  let emCurso = false;
  let feito = false;
  const ler = () => {
    const store = armazem();
    // Sem caixa durável o pagamento só ficaria em memória: o ficheiro fica onde está.
    if (emCurso || !store || !filaDuravelAtiva()) return;
    const { cfg, carregado } = useCfgStore.getState();
    if (!carregado || !useDespesasStore.getState().carregado) return; // espera pela conta
    emCurso = true;
    feito = true;
    try {
      drenarPastaAtalho({
        uid,
        ficheiros: ficheirosDaFila(),
        cfg,
        existentes: construirExistentes(
          useReceitasStore.getState().itens,
          useDespesasStore.getState().itens,
          useVeiculoStore.getState().dados.cargas,
          useVeiculoStore.getState().dados.despesas,
          useTransferenciasStore.getState().itens,
          useDespesasFixasStore.getState().itens,
        ),
        // A promessa é o envio ao servidor: a caixa já guardou o pacote e trata as recusas.
        gravar: (patch) => void gravarPatch(uid, patch).catch(aoErro),
        armazem: store,
        agora: Date.now,
        aoErro,
      });
    } catch (e) {
      aoErro(e);
    } finally {
      emCurso = false;
    }
  };
  ler();
  // Arranque: a conta pode ainda não ter carregado; tenta de novo quando carregar.
  const desligar = [useCfgStore, useDespesasStore].map((s) => s.subscribe(() => !feito && ler()));
  const pararRetomar = aoRetomar(ler, aoErro);
  return () => {
    desligar.forEach((d) => d());
    pararRetomar();
  };
}
