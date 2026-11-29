import { useId, type ReactElement } from "react";
import { InputAccessoryView, Keyboard, Platform, View } from "react-native";
import { espaco, useTema } from "../tema";
import Botao from "./Botao";
import { adaptarAoIdioma } from "../idioma/idioma";

/** Só iOS: o teclado numérico do iPhone não tem tecla de concluir. Esta barra por cima dele só
 *  leva «Concluir», à direita. No Android o teclado numérico já traz essa tecla, por isso aqui
 *  não se desenha nada (`propsCampo` vazio e `acessorio` nulo).
 *  Uso: `const { propsCampo, acessorio } = useAcessorioConcluir();` espalhar `propsCampo` no
 *  campo e desenhar `acessorio` ao lado dele. Um só por componente serve vários campos. */
export function useAcessorioConcluir(): {
  propsCampo: { inputAccessoryViewID?: string };
  acessorio: ReactElement | null;
} {
  const id = `concluir-${useId()}`;
  if (Platform.OS !== "ios") return { propsCampo: {}, acessorio: null };
  return {
    propsCampo: { inputAccessoryViewID: id },
    acessorio: <BarraConcluir id={id} />,
  };
}

function BarraConcluir({ id }: { id: string }) {
  const tema = useTema();
  return (
    // A peça anfitriã fica no ecrã, invisível, por cima do campo (largura do ecrã, altura da barra):
    // o Fabric mostra-a ao dispor (`updateLayoutMetrics` repõe `hidden`) e o toque no campo ia para
    // ela e daí para o toque de fechar o teclado da folha. Sem toques nela; a barra continua a
    // receber os seus (`box-none`: a anfitriã não tem filhos no ecrã; a barra vive noutra vista,
    // por cima do teclado).
    <InputAccessoryView nativeID={id} style={{ pointerEvents: "box-none" }}>
      <View
        style={{
          alignItems: "flex-end",
          paddingHorizontal: espaco.margem,
          backgroundColor: tema.superficie2,
          borderTopWidth: 1,
          borderTopColor: tema.separador,
        }}
      >
        <Botao
          variante="fantasma"
          accessibilityLabel={adaptarAoIdioma("Concluir e fechar o teclado")}
          aoTocar={Keyboard.dismiss}
        >
          Concluir
        </Botao>
      </View>
    </InputAccessoryView>
  );
}
