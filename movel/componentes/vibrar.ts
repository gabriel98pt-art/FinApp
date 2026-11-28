// A vibração da app (P10), o ÚNICO sítio que importa o `expo-haptics` (iOS e Android pelo mesmo
// pacote). Só em poucos momentos: seleção ao mudar um Segmentado, o mês ou um interruptor, um
// toque leve ao abrir o menu de ações de um item, sucesso ao guardar um registo, aviso quando o
// servidor recusa um. Nunca em navegação (as abas não vibram), rolagem, teclas nem no `Botao`. Sem interruptor: o sistema já respeita «Sons e vibração». Vibra também com
// «Reduzir movimento» (vibração não é movimento).
//
// Sem `await` e com `.catch`: vibrar é um extra e nunca parte uma gravação (ex.: aparelho sem
// motor de vibração).
import * as Haptics from "expo-haptics";

function falhou(erro: unknown) {
  console.warn("Não foi possível vibrar:", erro);
}

export function vibrarSelecao(): void {
  Haptics.selectionAsync().catch(falhou);
}

/** Toque leve: o menu de ações de um item abriu. */
export function vibrarLeve(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(falhou);
}

export function vibrarSucesso(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(falhou);
}

export function vibrarAviso(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(falhou);
}
