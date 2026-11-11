// Gravar na nativa as transferências entre contas (P5e): criar, editar e apagar. Valida e monta
// (`montarTransferencia`, a lógica pura, igual à da web) e grava pelos serviços de lançamentos da
// web, sem alterações (`criarTransferencia`, `atualizarTransferencia`, `removerTransferencia`),
// pelo mesmo caminho do registo (`gravar`: caixa de saída e limite de 2 s). Cada operação é UM valor
// absoluto em `transferencias/{id}` com UM ponto de desfazer (o `snapshotHistorico` do serviço); o
// id nasce no telemóvel, por isso reenviar nunca duplica. Nada aqui toca em `cfg` nem grava listas
// inteiras: a edição reescreve só `transferencias/{id}`, que mais nada escreve (ganha a última
// gravação, aceite).
//
// Editar e apagar leem a transferência da store NESTE instante (não a de quando a folha abriu): se
// outro aparelho a apagou, diz-se e não se cria outra. Limite aceite, igual ao dos outros registos
// (ver `registarLancamento.ts`): uma edição guardada sem rede e enviada depois de a transferência
// ter sido apagada noutro aparelho volta a criá-la.
import { useTransferenciasStore } from "@partilhado/stores/lancamentosStore";
import {
  atualizarTransferencia,
  criarTransferencia,
  removerTransferencia,
} from "@partilhado/services/lancamentosService";
import type { Id } from "@partilhado/types";
import {
  montarTransferencia,
  type EntradaTransferencia,
} from "@partilhado/utils/lancamentos/montarTransferencia";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";

type Avisar = ((mensagem: string) => void) | undefined;

export const MSG_TRANSFERENCIA_JA_NAO_EXISTE = "Esta transferência já não existe.";

/** A transferência como está na conta agora, ou a frase de porque não se pode seguir (ainda não
 *  carregou, ou já não existe). */
function lerAgora(id: Id): string | null {
  const { itens, carregado } = useTransferenciasStore.getState();
  if (!carregado) return MSG_SEM_SINCRONIZAR;
  return itens.some((t) => t.id === id) ? null : MSG_TRANSFERENCIA_JA_NAO_EXISTE;
}

export function registarTransferencia(
  uid: string,
  entrada: EntradaTransferencia,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarTransferencia(entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => criarTransferencia(uid, r.dados),
    "Transferência registada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Grava a edição no mesmo caminho, inteira: só `data`, `de`, `para`, `valor` e `descricao`. A
 *  `nota` de uma transferência antiga já veio junta à descrição ao abrir e sai ao guardar. */
export function editarTransferencia(
  uid: string,
  id: Id,
  entrada: EntradaTransferencia,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarTransferencia(entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  const impedimento = lerAgora(id);
  if (impedimento !== null) return Promise.resolve({ estado: "invalido", erro: impedimento });
  return gravar(
    uid,
    () => atualizarTransferencia(uid, { ...r.dados, id }),
    "Transferência atualizada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga a transferência (grava `null` no caminho dela). A confirmação é de quem chama. */
export function apagarTransferencia(
  uid: string,
  id: Id,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const impedimento = lerAgora(id);
  if (impedimento !== null) return Promise.resolve({ estado: "invalido", erro: impedimento });
  return gravar(
    uid,
    () => removerTransferencia(uid, id),
    "Transferência apagada",
    avisar,
    MSG_ERRO_APAGAR,
  );
}
