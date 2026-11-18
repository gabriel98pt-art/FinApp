// A moldura comum das abas Meses e Períodos: um cartão de vidro com as linhas, o texto de vazio da
// web (ou o esqueleto enquanto a conta carrega) e, em baixo, a nota da aba.
import { View } from "react-native";
import type { LinhaTabela } from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { estiloVidro } from "../../componentes/base";
import { EsqueletoLista } from "../../componentes/Esqueleto";
import { espaco, letra, useTema } from "../../tema";
import LinhaTabelaTvde from "./LinhaTabelaTvde";
import Texto from "../../componentes/Texto";

export default function TabelaTvde({
  testID,
  linhas,
  vazio,
  nota,
  carregado,
}: {
  testID: string;
  linhas: LinhaTabela[];
  /** A frase quando não há linhas (as da web). */
  vazio: string;
  nota?: string;
  carregado: boolean;
}) {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.bloco }}>
      {linhas.length > 0 ? (
        <View
          testID={testID}
          style={[estiloVidro(tema), { paddingHorizontal: espaco.lista, paddingVertical: 2 }]}
        >
          {linhas.map((l, i) => (
            <LinhaTabelaTvde key={l.id} linha={l} fio={i > 0} />
          ))}
        </View>
      ) : carregado ? (
        <Texto
          style={{
            color: tema.textoSuave,
            fontSize: letra.corpo,
            textAlign: "center",
            padding: espaco.margem,
          }}
        >
          {vazio}
        </Texto>
      ) : (
        <EsqueletoLista />
      )}
      {nota ? (
        <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo, textAlign: "center" }}>
          {nota}
        </Texto>
      ) : null}
    </View>
  );
}
