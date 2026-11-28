import { ChevronRight, Sparkles } from "lucide-react-native";
import { alvo, letra, raio, useTema, peso } from "../../tema";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

/** A linha no fim do Início que abre o Copiloto (porte do botão «Perguntar ao Copiloto» de
 *  `pages/Inicio.tsx`): ícone, texto e seta, sem cartão. */
export default function PerguntarAoCopiloto({ aoAbrir }: { aoAbrir: () => void }) {
  const tema = useTema();
  return (
    <Toque
      resposta="fundo"
      accessibilityRole="button"
      accessibilityLabel={adaptarAoIdioma("Perguntar ao Copiloto")}
      onPress={aoAbrir}
      style={{
        minHeight: alvo,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 4,
        borderRadius: raio.pequeno,
      }}
    >
      <Sparkles size={18} strokeWidth={1.75} color={tema.destaqueTexto} />
      <Texto style={{ flex: 1, color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}>
        Perguntar ao Copiloto
      </Texto>
      <ChevronRight size={15} strokeWidth={2} color={tema.textoSuave} />
    </Toque>
  );
}
