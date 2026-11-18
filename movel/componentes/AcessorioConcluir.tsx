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
    <InputAccessoryView nativeID={id}>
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
