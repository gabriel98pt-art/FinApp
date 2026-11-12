import { Pressable, Text } from "react-native";
import { ChevronRight, Sparkles } from "lucide-react-native";
import { alvo, letra, raio, useTema } from "../../tema";

/** A linha no fim do Início que abre o Copiloto (porte do botão «Perguntar ao Copiloto» de
 *  `pages/Inicio.tsx`): ícone, texto e seta, sem cartão. */
export default function PerguntarAoCopiloto({ aoAbrir }: { aoAbrir: () => void }) {
  const tema = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Perguntar ao Copiloto"
      onPress={aoAbrir}
      style={({ pressed }) => ({
        minHeight: alvo,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 4,
        borderRadius: raio.pequeno,
        backgroundColor: pressed ? tema.superficie2 : "transparent",
      })}
    >
      <Sparkles size={18} strokeWidth={1.75} color={tema.destaqueTexto} />
      <Text style={{ flex: 1, color: tema.texto, fontSize: letra.titulo, fontWeight: "500" }}>
        Perguntar ao Copiloto
      </Text>
      <ChevronRight size={15} strokeWidth={2} color={tema.textoSuave} />
    </Pressable>
  );
}
