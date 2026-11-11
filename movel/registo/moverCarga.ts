// Mover um carregamento para as despesas comuns (P5e): «Não foi uma recarga». A web faz dois passos
// (cria a despesa, depois apaga a carga, cada um com o seu ponto de desfazer); a nativa grava UM
// pacote com as duas folhas (`despesasCorrentes/{novoId}` e `veiculo/cargas/{id}`, relativas à raiz
// da conta), pela caixa de saída: grava as duas ou nenhuma, e um desfazer devolve tudo. O pacote vem
// de `montarMoverCarga` (lógica pura); o serviço novo `gravarMoverCarga` só junta o ponto de desfazer.
//
// O id da despesa nasce ANTES de gravar (`push().key`, sem rede), por isso reenviar nunca duplica. A
// carga lê-se da store do veículo NESTE instante (não a do detalhe que a pessoa tinha aberto).
//
// Limite aceite (igual ao da troca de lado, ver `registarLancamento.ts`): um pacote guardado sem rede
// e enviado depois de a carga ter sido apagada noutro aparelho cria a despesa na mesma, porque um
// `update` do RTDB não tem condições.
import { novoIdDeLancamento } from "@partilhado/services/lancamentosService";
import { gravarMoverCarga } from "@partilhado/services/veiculoService";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Id } from "@partilhado/types";
import { montarMoverCarga } from "@partilhado/utils/tvde-e-veiculo/veiculo";
import { gravar, MSG_ERRO_GRAVAR, type ResultadoRegisto } from "./registarLancamento";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";

export const MSG_CARGA_JA_NAO_EXISTE = "Este carregamento já não existe.";

export function moverCargaParaDespesas(
  uid: string,
  cargaId: Id,
  categoria: string,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const { dados, carregado, erro } = useVeiculoStore.getState();
  if (!carregado || erro) return Promise.resolve({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });
  const carga = dados.cargas.find((c) => c.id === cargaId);
  if (!carga) return Promise.resolve({ estado: "invalido", erro: MSG_CARGA_JA_NAO_EXISTE });
  const patch = montarMoverCarga(carga, categoria, novoIdDeLancamento(uid, "despesasCorrentes"));
  return gravar(
    uid,
    () => gravarMoverCarga(uid, patch),
    "Movida para despesas",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}
