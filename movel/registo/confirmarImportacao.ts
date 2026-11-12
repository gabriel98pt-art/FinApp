// Confirmar a importação de um extrato na nativa (P6c): UM pacote, UM `gravarPatch`, UM ponto de
// desfazer. O pacote vem de `montarPacoteImportacao` (lógica pura, igual à da web); aqui só se
// decide a ordem das coisas para o pacote nunca ficar a meio nem duplicar:
//   1. montar o pacote, pedindo os ids novos (`push().key`, sem rede) pela ordem de sempre;
//   2. SELAR o rascunho com esses ids e com os existentes a apagar (`selarConfirmacao`): as linhas
//      ficam só de leitura e um novo «Importar» volta a montar EXATAMENTE o mesmo pacote;
//   3. `flushPersistencia()`: a cópia do rascunho é adiada, sem isto fechar a app perdia os ids;
//   4. `snapshotHistorico()` uma vez (um só passo de desfazer, para a P6d);
//   5. `gravarPatch` dentro do limite de 2 s (`gravar`): a caixa de saída guarda o pacote no
//      telemóvel antes de o enviar; fechar a app a meio reenvia o mesmo pacote (valores absolutos,
//      idempotente);
//   6. `marcarImportado`.
// Se o `gravarPatch` lançar logo (pacote inválido) nada ficou na caixa: tira-se o selo. Uma recusa
// do servidor pôs o pacote INTEIRO na quarentena da caixa; o rascunho fica selado e a pessoa pode
// ver a Caixa de saída. Repetir o «Importar» com o rascunho selado reenvia o mesmo pacote.
//
// Ao reabrir um rascunho selado, `importacaoJaEnviada` diz se algum dos ids já está na fila, na
// quarentena ou nas stores: então a importação já saiu e passa ao estado «importado».
import { registrarErro } from "@partilhado/services/erroService";
import { novoIdDeImportacao } from "@partilhado/services/importacaoService";
import { localAtual } from "@partilhado/services/localAtual";
import { gravarPatch, lerFila, lerQuarentena, type Patch } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { snapshotHistorico, useHistoricoStore } from "@partilhado/stores/historicoStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { ExistenteParaDedup, LinhaAnalisada } from "@partilhado/types";
import { mensagemDeErroDados, MSG_RECUSADO } from "@partilhado/utils/dados/erroDados";
import {
  ErroImportacao,
  montarPacoteImportacao,
  type DominioNovoId,
} from "@partilhado/utils/importacao/confirmacaoImportacao";
import { flushPersistencia } from "../substitutos/persistenciaAdiada.native";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import { gravar } from "./registarLancamento";

export const MSG_ERRO_IMPORTAR = "Não foi possível importar. Tente de novo.";
export const MSG_SELO_INCOERENTE =
  "O rascunho guardado já não bate certo com a importação. Limpe-o e analise o extrato de novo.";

export type ResultadoImportacao =
  /** O pacote está na caixa de saída (e já foi pedido ao servidor, ou fica para quando houver rede). */
  | { estado: "pedido"; total: number }
  /** Falha passageira: o pacote ficou na caixa e segue sozinho. */
  | { estado: "guardado"; total: number }
  /** Nada saiu: faltou ou está errado algum dado. */
  | { estado: "invalido"; erro: string }
  /** O servidor recusou o pacote inteiro: está na quarentena (Caixa de saída). O rascunho fica selado. */
  | { estado: "recusado"; erro: string };

function registar(uid: string, e: unknown) {
  void registrarErro(uid, {
    mensagem: e instanceof Error ? e.message : String(e),
    pilha: e instanceof Error ? e.stack : undefined,
    url: localAtual(),
    timestamp: Date.now(),
  });
}

/** Confirma a importação das linhas marcadas. `apagar` são os registos existentes que a pessoa
 *  mandou apagar na folha de duplicatas; com o rascunho já selado vale o que ficou guardado. */
export async function confirmarImportacaoNativa(
  uid: string,
  linhas: LinhaAnalisada[],
  apagar: ExistenteParaDedup[],
  avisar?: (mensagem: string) => void,
): Promise<ResultadoImportacao> {
  const importacao = useImportacaoStore.getState();
  const idsSelados = importacao.idsDaConfirmacao;
  const selado = idsSelados !== null;
  const apagarFinal = selado ? (importacao.apagarDaConfirmacao ?? []) : apagar;

  // Apagar um registo depende dos lançamentos e das fixas que a app vê agora (os espelhos de uma
  // fixa): com um deles por carregar ou com erro, faltariam espelhos no pacote.
  if (apagarFinal.length > 0) {
    const fixas = useDespesasFixasStore.getState();
    const despesas = useDespesasStore.getState();
    if (!fixas.carregado || !despesas.carregado || fixas.erro || despesas.erro) {
      return { estado: "invalido", erro: MSG_SEM_SINCRONIZAR };
    }
  }

  const novos: string[] = [];
  let lidos = 0;
  const novoId = (dominio: DominioNovoId): string => {
    if (selado) {
      const id = idsSelados[lidos++];
      if (id === undefined) throw new ErroImportacao("incompleta", MSG_SELO_INCOERENTE);
      return id;
    }
    const id = novoIdDeImportacao(uid, dominio);
    novos.push(id);
    return id;
  };

  let montado: ReturnType<typeof montarPacoteImportacao>;
  try {
    montado = montarPacoteImportacao({
      linhas,
      apagar: apagarFinal,
      despesasFixas: useDespesasFixasStore.getState().itens,
      despesas: useDespesasStore.getState().itens,
      temContas: useCfgStore.getState().cfg.contasCartoes.length > 0,
      novoId,
    });
  } catch (e) {
    if (e instanceof ErroImportacao) return { estado: "invalido", erro: e.message };
    registar(uid, e);
    return { estado: "invalido", erro: MSG_ERRO_IMPORTAR };
  }
  const { pacote, total } = montado;
  // Um selo com ids a mais já não é o mesmo pacote.
  if (selado && lidos !== idsSelados.length) {
    return { estado: "invalido", erro: MSG_SELO_INCOERENTE };
  }

  if (!selado) importacao.selarConfirmacao(novos, apagarFinal, Object.keys(pacote));
  // Um só ponto de desfazer por importação: repetir o «Importar» de um rascunho selado não tira outro.
  if (!useImportacaoStore.getState().snapshotTirado) {
    snapshotHistorico();
    useImportacaoStore.getState().marcarSnapshotTirado();
  }
  // A cópia do rascunho é adiada: sem isto, fechar a app agora perdia os ids.
  flushPersistencia();

  let escrita: Promise<void>;
  try {
    escrita = gravarPatch(uid, pacote);
  } catch (e) {
    // Lançou logo (pacote inválido): nada foi para a caixa, o selo não serve.
    useImportacaoStore.getState().tirarSelo();
    flushPersistencia();
    registar(uid, e);
    return { estado: "invalido", erro: mensagemDeErroDados(e, MSG_ERRO_IMPORTAR) };
  }

  const r = await gravar(
    uid,
    () => escrita,
    `${total} lançamento(s) importado(s)`,
    avisar,
    MSG_RECUSADO,
  );
  if (r.estado === "invalido" || r.estado === "recusado") return r;
  useImportacaoStore.getState().marcarImportado(total, useHistoricoStore.getState().pilha.indice);
  flushPersistencia();
  return { estado: r.estado, total };
}

/** Algum dos ids da confirmação já está na fila de saída, na quarentena ou nas stores? Então a
 *  importação já saiu do rascunho (a criação de cada registo termina no seu id). */
export function importacaoJaEnviada(uid: string, ids: string[]): boolean {
  const conjunto = new Set(ids);
  const tocaIds = (patch: Patch) =>
    Object.entries(patch).some(
      ([caminho, valor]) => valor !== null && conjunto.has(caminho.split("/").pop() ?? ""),
    );
  if (lerFila(uid).some((e) => tocaIds(e.patch))) return true;
  if (lerQuarentena(uid).some((e) => tocaIds(e.patch))) return true;
  const temId = (lista: { id: string }[]) => lista.some((x) => conjunto.has(x.id));
  return (
    temId(useReceitasStore.getState().itens) ||
    temId(useDespesasStore.getState().itens) ||
    temId(useTransferenciasStore.getState().itens) ||
    temId(useVeiculoStore.getState().dados.cargas)
  );
}
