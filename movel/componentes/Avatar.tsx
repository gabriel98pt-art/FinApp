import { Image, View } from "react-native";
import { fotoValida, iniciaisDe } from "@partilhado/utils/dados/perfil";
import { useTema, peso } from "../tema";
import Texto from "./Texto";

/** O avatar da pessoa (porte de `src/components/Avatar.tsx`): a foto ou, sem ela ou com uma
 *  foto que não passa a validação, as iniciais do nome (sem nome, a 1.ª letra do e-mail).
 *  Decorativo: quem o usa dá o nome acessível ao botão à volta. */
export default function Avatar({
  foto,
  nome,
  email,
  tamanho = 32,
}: {
  foto?: string;
  nome?: string;
  email?: string | null;
  /** Lado do círculo, em pontos. */
  tamanho?: number;
}) {
  const tema = useTema();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        overflow: "hidden",
        backgroundColor: tema.superficie2,
        borderWidth: 1,
        borderColor: tema.contorno,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {foto && fotoValida(foto) ? (
        <Image
          source={{ uri: foto }}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
        />
      ) : (
        // O círculo tem tamanho fixo e não cresce: as iniciais também não (o nome lê-se no texto ao lado).
        <Texto
          literal
          allowFontScaling={false}
          style={{
            color: tema.destaqueTexto,
            fontSize: Math.round(tamanho * 0.4),
            fontWeight: peso.forte,
            letterSpacing: tamanho * 0.4 * 0.02,
          }}
        >
          {iniciaisDe(nome, email)}
        </Texto>
      )}
    </View>
  );
}
