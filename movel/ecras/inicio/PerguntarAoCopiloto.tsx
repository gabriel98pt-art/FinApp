import { ChevronRight, MessageCircleQuestion } from "lucide-react-native";
import { alvo, letra, raio, useTema, peso, icones, espaco } from "../../tema";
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
        gap: espaco.bloco,
        paddingHorizontal: espaco.pequeno,
        borderRadius: raio.pequeno,
      }}
    >
      {/* Pergunta, não brilho: o Copiloto responde a perguntas com contas sobre os teus dados. */}
      <MessageCircleQuestion size={icones.medio} color={tema.destaqueTexto} />
      <Texto style={{ flex: 1, color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}>
        Perguntar ao Copiloto
      </Texto>
      <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
    </Toque>
  );
}
