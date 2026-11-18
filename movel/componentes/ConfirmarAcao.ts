import { Alert } from "react-native";
import type { AcaoConfirmar } from "@partilhado/stores/confirmarStore";
import { adaptarAoIdioma } from "../idioma/idioma";

/** Pergunta de sim/não no alerta nativo do iOS (equivalente RN de `confirmarAcao` do
 *  `confirmarStore`, com a mesma assinatura). Alerta e não cartão desenhado: aparece por cima de
 *  qualquer folha, o leitor de ecrã e o movimento reduzido já vêm resolvidos, e não há
 *  componente para montar. A primeira linha da mensagem é o título; o resto, a explicação.
 *  A mensagem NÃO é adaptada aqui (pode levar dados da pessoa): o chamador passa-a por
 *  `adaptarAoIdioma` se for fixa, ou compõe-na com `fraseComDado`. O botão que aceita é vermelho só quando `perigo` (por omissão é «Apagar», vermelho).
 *  Cancelar, tocar fora ou fechar resolve `false`. */
export function confirmarAcao(
  mensagem: string,
  acao: AcaoConfirmar = { verbo: "Apagar", perigo: true },
): Promise<boolean> {
  const [titulo, ...resto] = mensagem.split("\n");
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      titulo,
      resto.length > 0 ? resto.join("\n") : undefined,
      [
        { text: adaptarAoIdioma("Cancelar"), style: "cancel", onPress: () => resolve(false) },
        {
          text: adaptarAoIdioma(acao.verbo),
          style: acao.perigo ? "destructive" : "default",
          onPress: () => resolve(true),
        },
      ],
      // `onDismiss` só existe no Android (tocar fora do alerta).
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
