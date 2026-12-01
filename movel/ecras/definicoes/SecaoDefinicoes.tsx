import { Children, type ReactNode } from "react";
import { View } from "react-native";
import { estiloVidro } from "../../componentes/base";
import { espaco, letra, raio, useTema, peso } from "../../tema";
import Texto from "../../componentes/Texto";

/** Um grupo de linhas de Definições (porte de `SettingsSection`): título discreto por cima e um
 *  cartão com as linhas dentro, separadas por um fio (o fio é daqui, as linhas não precisam de
 *  saber a posição).
 *  - `titulo`: sem ele o grupo é só o cartão (um segundo cartão dentro de uma folha);
 *  - `rodape`: a nota por baixo do cartão (o que o interruptor faz);
 *  - `fundo`: «vidro» (omissão) é o cartão do ecrã; «superficie2» é liso e sem sombra, para dentro
 *    de folhas (a folha já é uma superfície: um cartão de vidro com sombra pesava). */
export default function SecaoDefinicoes({
  titulo,
  rodape,
  fundo = "vidro",
  children,
}: {
  titulo?: string;
  rodape?: string;
  fundo?: "vidro" | "superficie2";
  children: ReactNode;
}) {
  const tema = useTema();
  const linhas = Children.toArray(children);
  const cartao =
    fundo === "vidro"
      ? estiloVidro(tema)
      : { backgroundColor: tema.superficie2, borderRadius: raio.cartao };
  return (
    <View style={{ gap: espaco.medio }}>
      {titulo ? (
        <Texto
          accessibilityRole="header"
          style={{
            color: tema.textoSuave,
            fontSize: letra.rotulo,
            fontWeight: peso.forte,
            paddingHorizontal: espaco.pequeno,
          }}
        >
          {titulo}
        </Texto>
      ) : null}
      <View style={[cartao, { paddingHorizontal: espaco.margem }]}>
        {linhas.map((linha, i) => (
          <View
            key={i}
            style={i === 0 ? undefined : { borderTopWidth: 1, borderTopColor: tema.separador }}
          >
            {linha}
          </View>
        ))}
      </View>
      {rodape ? (
        <Texto
          style={{
            color: tema.textoSuave,
            fontSize: letra.rotulo,
            paddingHorizontal: espaco.pequeno,
          }}
        >
          {rodape}
        </Texto>
      ) : null}
    </View>
  );
}
