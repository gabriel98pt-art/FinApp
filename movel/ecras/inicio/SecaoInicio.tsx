import type { ReactNode } from "react";
import { View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import Botao from "../../componentes/Botao";
import { estiloVidro } from "../../componentes/base";
import { altura, espaco, letra, useTema, peso, icones } from "../../tema";
import Texto from "../../componentes/Texto";

/** Base comum das secções do Início (A pagar, Categorias, Últimos movimentos), porte de
 *  `InicioSecoes.module.css`: um cartão de vidro com título, um «Ver todos» fantasma opcional e as
 *  linhas por baixo. */
export default function SecaoInicio({
  titulo,
  verTodos,
  aoVerTodos,
  resumo,
  children,
}: {
  titulo: string;
  /** Texto do botão fantasma («Ver todos», «Ver todas»). Sem ele não há botão. */
  verTodos?: string;
  aoVerTodos?: () => void;
  /** Linha pequena por baixo do título. */
  resumo?: ReactNode;
  children: ReactNode;
}) {
  const tema = useTema();
  return (
    <View
      accessibilityLabel={titulo}
      style={[
        estiloVidro(tema),
        {
          padding: espaco.margem,
        },
      ]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: altura.linhaCompacta,
        }}
      >
        <Texto
          accessibilityRole="header"
          style={{
            color: tema.texto,
            fontSize: letra.cabecalho,
            fontWeight: peso.medio,
            letterSpacing: -0.35,
          }}
        >
          {titulo}
        </Texto>
        {verTodos && aoVerTodos ? (
          <Botao variante="fantasma" tamanho="pequeno" aoTocar={aoVerTodos}>
            <Texto
              style={{ color: tema.destaqueTexto, fontSize: letra.rotulo, fontWeight: peso.medio }}
            >
              {verTodos}
            </Texto>
            <ChevronRight size={icones.pequeno} color={tema.destaqueTexto} />
          </Botao>
        ) : null}
      </View>
      {resumo}
      <View style={{ marginTop: espaco.medio }}>{children}</View>
    </View>
  );
}

/** Fio fino entre linhas, a começar depois do ícone (32 + 12). */
export function FioDeLinha() {
  const tema = useTema();
  return (
    <View
      style={{
        height: 1,
        marginLeft: icones.quadrado + espaco.bloco,
        backgroundColor: tema.separador,
      }}
    />
  );
}
