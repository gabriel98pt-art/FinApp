// Gravar na nativa o Orçamento do Planeamento (P7c): definir, editar e apagar o teto de uma
// categoria e definir ou apagar o total mensal. Valida e confronta com a configuração NESTE
// instante (`montarOrcamento`, a lógica pura) e grava pelos serviços da web, sem alterações
// (`definirOrcamento`, `definirOrcamentoTotal`), pelo mesmo caminho do registo (`gravar`: caixa de
// saída e limite de 2 s). Cada operação é UM valor absoluto por chave (`cfg/orcamentos/{categoria}`
// ou `cfg/orcamentoTotalMensal`; `null` apaga) com UM ponto de desfazer (o `snapshotHistorico` do
// serviço): reenviar é idempotente.
//
// Edita-se e apaga-se com a configuração lida da store AGORA, não a de quando a folha abriu: se
// outro aparelho apagou o teto ou renomeou a categoria, diz-se e não se grava (gravar criaria um
// teto órfão). Limite aceite, igual ao do resto da `cfg` (ver `docs/movel.md`): a última gravação
// ganha, por isso um valor guardado sem rede e enviado depois de outro aparelho ter mudado o mesmo
// teto pisa-o.
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { definirOrcamento, definirOrcamentoTotal } from "@partilhado/services/cfgService";
import type { Cents } from "@partilhado/types";
import {
  montarApagarTeto,
  montarTeto,
  montarTotal,
  type ModoTeto,
} from "@partilhado/utils/planeamento/montarOrcamento";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";

type Avisar = ((mensagem: string) => void) | undefined;

/** A configuração como está agora, ou `null` se ainda não carregou (gravar sobre o que não se viu
 *  pisaria o que está no servidor). */
function cfgAgora() {
  const { cfg, carregado } = useCfgStore.getState();
  return carregado ? cfg : null;
}

/** Define (criar) ou muda (editar) o teto de uma categoria. */
export function guardarTeto(
  uid: string,
  pedido: { categoria: string; valor: Cents | null; modo: ModoTeto },
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return Promise.resolve({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });
  const r = montarTeto(pedido.categoria, pedido.valor, cfg, pedido.modo);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => definirOrcamento(uid, r.categoria, r.valor),
    r.modo === "editar" ? "Teto atualizado" : "Teto definido",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga o teto (grava `null`). A confirmação é de quem chama. */
export function apagarTeto(
  uid: string,
  categoria: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return Promise.resolve({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });
  const r = montarApagarTeto(categoria, cfg);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => definirOrcamento(uid, categoria, null),
    "Teto apagado",
    avisar,
    MSG_ERRO_APAGAR,
  );
}

/** Define o total planeado por mês; vazio ou 0 apaga-o. */
export function guardarTotal(
  uid: string,
  valor: Cents | null,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (cfgAgora() === null) {
    return Promise.resolve({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });
  }
  const r = montarTotal(valor);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => definirOrcamentoTotal(uid, r.valor),
    r.valor === null ? "Total apagado" : "Total definido",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}
