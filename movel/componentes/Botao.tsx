import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { alvo, letra, raio, useTema, peso, espaco } from "../tema";
import { useIdioma } from "../idioma/idioma";
import { comOpacidade, useReduzirMovimento } from "./base";
import Texto from "./Texto";

/** Os 5 estilos de botão (como `src/components/Botao.tsx`):
 *  primario (cor cheia; por convenção só um por ecrã), secundario (fundo suave no acento),
 *  neutro (cor da superfície), fantasma (só texto ou ícone) e perigo (vermelho, só para
 *  ações que apagam dados). */
export type VarianteBotao = "primario" | "secundario" | "neutro" | "fantasma" | "perigo";

/** pequeno desenha 34 mas mantém o alvo de toque em 44; normal 44; grande 52 a toda a largura
 *  (o «Guardar» no fim das folhas). */
export type TamanhoBotao = "pequeno" | "normal" | "grande";

interface PropsBase {
  variante: VarianteBotao;
  tamanho?: TamanhoBotao;
  /** A meio de uma ação: desativa, marca `busy` e troca o conteúdo por um indicador,
   *  sem mudar de largura. */
  carregando?: boolean;
  desativado?: boolean;
  /** Botão que se liga e desliga (uma opção extra): diz-se ao leitor de ecrã; o aspeto muda por `variante`. */
  selecionado?: boolean;
  aoTocar?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children: ReactNode;
}

/** Só ícone: redondo, e o nome acessível (a frase inteira, "Registar abastecimento") é obrigatório. */
type Props = PropsBase &
  (
    { soIcone?: false; accessibilityLabel?: string } | { soIcone: true; accessibilityLabel: string }
  );

const ALTURA = { pequeno: 34, normal: alvo, grande: 52 } as const;
const PADDING = { pequeno: 14, normal: 18, grande: 20 } as const;

export default function Botao(props: Props) {
  const {
    variante,
    tamanho = "normal",
    carregando,
    desativado,
    selecionado,
    aoTocar,
    style,
    testID,
    children,
    accessibilityLabel,
  } = props;
  const tema = useTema();
  const { adaptar } = useIdioma();
  const reduzir = useReduzirMovimento();
  const soIcone = props.soIcone === true;
  const inativo = Boolean(desativado || carregando);

  const cores = {
    primario: { fundo: tema.botao, texto: tema.sobreBotao },
    secundario: { fundo: comOpacidade(tema.destaque, 0.14), texto: tema.destaqueTexto },
    neutro: { fundo: tema.superficie2, texto: tema.texto },
    fantasma: { fundo: "transparent", texto: tema.destaqueTexto },
    perigo: { fundo: comOpacidade(tema.vermelho, 0.12), texto: tema.vermelho },
  }[variante];
  const altura = ALTURA[tamanho];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ? adaptar(accessibilityLabel) : undefined}
      accessibilityState={{
        disabled: inativo,
        busy: carregando || undefined,
        selected: selecionado,
      }}
      disabled={inativo}
      onPress={aoTocar}
      testID={testID}
      // O pequeno só encolhe o desenho: o alvo de toque fica nos 44.
      hitSlop={
        tamanho === "pequeno"
          ? { top: 5, bottom: 5, left: soIcone ? 5 : 0, right: soIcone ? 5 : 0 }
          : undefined
      }
      style={({ pressed }) => [
        {
          minHeight: altura,
          minWidth: soIcone ? altura : undefined,
          width: tamanho === "grande" && !soIcone ? "100%" : undefined,
          alignSelf: tamanho === "grande" && !soIcone ? "stretch" : "flex-start",
          paddingHorizontal: soIcone ? 0 : PADDING[tamanho],
          borderRadius: soIcone ? altura / 2 : raio.capsula,
          backgroundColor: cores.fundo,
          alignItems: "center",
          justifyContent: "center",
          opacity: desativado && !carregando ? 0.5 : carregando ? 0.8 : 1,
          // `:active` da web: 0,97, e sem escala com movimento reduzido.
          transform: [{ scale: pressed && !reduzir ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      {/* O conteúdo fica, invisível, a segurar a largura do botão. */}
      <View
        style={{
          opacity: carregando ? 0 : 1,
          flexDirection: "row",
          alignItems: "center",
          gap: soIcone ? 0 : espaco.rotulo,
        }}
      >
        {typeof children === "string" ? (
          <Texto
            style={{
              color: cores.texto,
              fontSize: tamanho === "pequeno" ? letra.corpo : letra.titulo,
              fontWeight: tamanho === "grande" ? peso.forte : peso.medio,
            }}
          >
            {children}
          </Texto>
        ) : (
          children
        )}
      </View>
      {carregando ? (
        <View style={{ position: "absolute" }}>
          <ActivityIndicator size="small" color={cores.texto} />
        </View>
      ) : null}
    </Pressable>
  );
}
