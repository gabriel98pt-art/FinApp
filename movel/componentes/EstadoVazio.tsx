import type { ReactNode } from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { espaco, letra, raio, useTema, peso, icones } from "../tema";
import { estiloVidro } from "./base";
import Texto from "./Texto";

/** Estado vazio (porte de `EstadoVazio` em `src/components/Pagina.tsx`): ícone num quadrado
 *  suave, mensagem e, só quando o título não chega, uma linha de apoio. Sem cartão à volta,
 *  salvo `emQuadro` (o vazio de uma secção solta, no mesmo quadro de vidro das listas).
 *  `acao` leva, no máximo, um botão por baixo. */
export default function EstadoVazio({
  Icone,
  mensagem,
  sub,
  acao,
  emQuadro = false,
}: {
  Icone: LucideIcon;
  mensagem: string;
  sub?: string;
  acao?: ReactNode;
  emQuadro?: boolean;
}) {
  const tema = useTema();
  return (
    <View
      testID="estado-vazio"
      style={[
        {
          alignItems: "center",
          gap: espaco.medio,
          // Em quadro soma o recuo do quadro das listas (16), para ter a mesma altura que o vazio delas.
          paddingVertical: emQuadro ? espaco.margem * 2 + espaco.margem : espaco.margem * 2,
          paddingHorizontal: espaco.secao,
        },
        emQuadro && estiloVidro(tema),
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 52,
          height: 52,
          borderRadius: raio.cartao,
          backgroundColor: tema.superficie2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icone size={icones.grande} color={tema.textoSuave} />
      </View>
      <Texto
        accessibilityRole="header"
        style={{
          color: tema.texto,
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          textAlign: "center",
        }}
      >
        {mensagem}
      </Texto>
      {sub !== undefined && (
        <Texto
          style={{
            color: tema.textoSuave,
            fontSize: letra.corpo,
            textAlign: "center",
            maxWidth: 300,
          }}
        >
          {sub}
        </Texto>
      )}
      {acao ? <View style={{ marginTop: espaco.medio }}>{acao}</View> : null}
    </View>
  );
}
