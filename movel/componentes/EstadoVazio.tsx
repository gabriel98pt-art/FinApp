import type { ReactNode } from "react";
import { Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { espaco, letra, raio, useTema } from "../tema";

/** Estado vazio (porte de `EstadoVazio` em `src/components/Pagina.tsx`): ícone num quadrado
 *  suave, mensagem e, só quando o título não chega, uma linha de apoio. Sem cartão à volta.
 *  `acao` leva, no máximo, um botão por baixo. */
export default function EstadoVazio({
  Icone,
  mensagem,
  sub,
  acao,
}: {
  Icone: LucideIcon;
  mensagem: string;
  sub?: string;
  acao?: ReactNode;
}) {
  const tema = useTema();
  return (
    <View
      style={{
        alignItems: "center",
        gap: espaco.medio,
        paddingVertical: 32,
        paddingHorizontal: espaco.secao,
      }}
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
        <Icone size={26} strokeWidth={1.75} color={tema.textoSuave} />
      </View>
      <Text
        accessibilityRole="header"
        style={{
          color: tema.texto,
          fontSize: letra.titulo,
          fontWeight: "600",
          textAlign: "center",
        }}
      >
        {mensagem}
      </Text>
      {sub !== undefined && (
        <Text
          style={{
            color: tema.textoSuave,
            fontSize: letra.corpo,
            textAlign: "center",
            maxWidth: 300,
          }}
        >
          {sub}
        </Text>
      )}
      {acao ? <View style={{ marginTop: espaco.medio }}>{acao}</View> : null}
    </View>
  );
}
