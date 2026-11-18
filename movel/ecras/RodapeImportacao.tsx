// O rodapé fixo da revisão (porte de `ConfirmacaoImportacao`): «N marcados para importar · M de
// fora · K linhas por completar» e o único primário do ecrã, «Importar N». O número do botão é
// exatamente o que entra: o que falta completar trava a importação inteira, e por isso trava aqui o
// botão, com o aviso de quantas faltam ao lado. Flutua por cima do conteúdo, acima da barra de abas.
import { View } from "react-native";
import { plural } from "@partilhado/pages/importar/agrupamento";
import Botao from "../componentes/Botao";
import { espaco, letra, raio, useTema } from "../tema";
import Texto from "../componentes/Texto";

export default function RodapeImportacao({
  totalImportar,
  deFora,
  porCompletar,
  enviando,
  bloqueada = false,
  base,
  aoImportar,
  aoMedir,
}: {
  totalImportar: number;
  deFora: number;
  /** Linhas marcadas a que falta um dado obrigatório (ou que ainda não se importam). */
  porCompletar: number;
  enviando: boolean;
  /** O envio já feito foi recusado ou não se sabe se chegou: repetir daqui não é o caminho. */
  bloqueada?: boolean;
  /** Distância ao fundo do ecrã (por cima da barra de abas). */
  base: number;
  aoImportar: () => void;
  /** Avisa a altura que o rodapé ocupa, para a página deixar espaço no fim. */
  aoMedir: (altura: number) => void;
}) {
  const tema = useTema();
  const bloqueado = porCompletar > 0;
  const texto =
    `${totalImportar} ${totalImportar === 1 ? "marcado" : "marcados"} para importar · ${deFora} de fora` +
    (bloqueado ? ` · ${plural(porCompletar, "linha por completar", "linhas por completar")}` : "");
  return (
    <View
      onLayout={(e) => aoMedir(e.nativeEvent.layout.height)}
      style={{
        position: "absolute",
        left: espaco.margem,
        right: espaco.margem,
        bottom: base,
        gap: espaco.medio,
        padding: espaco.bloco,
        borderRadius: raio.cartao,
        borderWidth: 1,
        borderColor: tema.vidroContorno,
        backgroundColor: tema.vidroSolido,
        ...tema.sombraCartao,
      }}
    >
      <Texto
        accessibilityRole="summary"
        accessibilityLiveRegion="polite"
        style={{ color: tema.textoSuave, fontSize: letra.corpo }}
      >
        {texto}
      </Texto>
      <Botao
        variante="primario"
        tamanho="grande"
        desativado={enviando || totalImportar === 0 || bloqueado || bloqueada}
        aoTocar={aoImportar}
      >
        {enviando ? "Aguarde…" : `Importar ${totalImportar}`}
      </Botao>
    </View>
  );
}
