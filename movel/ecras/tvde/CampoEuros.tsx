import type { ReactNode } from "react";
import { View } from "react-native";
import type { Cents } from "@partilhado/types";
import CampoMoeda from "../../componentes/CampoMoeda";
import { alvo, espaco, letra, raio, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

/** Um campo de euros com o rótulo em cima, no desenho dos campos de texto das folhas (caixa com
 *  contorno). O valor é sempre cêntimos (`CampoMoeda`). `dica` vai ao lado do rótulo («cargas da
 *  semana: € X»). `rotuloOculto` (o campo ao lado de um botão) não escreve o rótulo mas mantém-no
 *  para o leitor de ecrã, e o campo ocupa a largura que sobra. O valor que se escreve mostra-se
 *  sempre, também no modo discreto: o campo existe para escrever. */
export default function CampoEuros({
  rotulo,
  dica,
  valor,
  aoMudar,
  desativado = false,
  rotuloOculto = false,
}: {
  rotulo: string;
  dica?: ReactNode;
  valor: Cents | null;
  aoMudar: (v: Cents | null) => void;
  desativado?: boolean;
  rotuloOculto?: boolean;
}) {
  const tema = useTema();
  return (
    <View style={[{ gap: espaco.rotulo }, rotuloOculto && { flex: 1 }]}>
      {rotuloOculto ? null : (
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
          {rotulo}
          {dica}
        </Texto>
      )}
      <View
        style={{
          minHeight: alvo,
          justifyContent: "center",
          borderWidth: 1,
          borderRadius: raio.pequeno,
          paddingHorizontal: espaco.bloco,
          backgroundColor: tema.superficie2,
          borderColor: tema.contorno,
        }}
      >
        <CampoMoeda
          valor={valor}
          aoMudar={aoMudar}
          disabled={desativado}
          accessibilityLabel={rotulo}
          estilo={{ fontSize: letra.titulo }}
        />
      </View>
    </View>
  );
}
