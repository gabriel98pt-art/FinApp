import type { ReactNode } from "react";
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from "react-native";
import { alvo, letra, useTema, peso, espaco } from "../tema";
import { metricasPill } from "./proporcaoOptica";
import { useIdioma } from "../idioma/idioma";
import { comOpacidade, OPACIDADE_DESATIVADO } from "./base";
import Texto from "./Texto";
import Toque from "./Toque";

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
  /** Botão que abre e fecha um bloco por baixo (o detalhe de um quadro): diz-se ao leitor de ecrã. */
  expandido?: boolean;
  aoTocar?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** O `accessibilityLabel` já vem pronto com dados da pessoa (`fraseComDado`): não se adapta outra vez. */
  rotuloLiteral?: boolean;
  /** Ícone à esquerda do rótulo: ancora na curva semicircular via `deslocamentoIcone`. */
  icone?: ReactNode;
  children: ReactNode;
}

/** Só ícone: redondo, e o nome acessível (a frase inteira, "Registar abastecimento") é obrigatório. */
type Props = PropsBase &
  (
    { soIcone?: false; accessibilityLabel?: string } | { soIcone: true; accessibilityLabel: string }
  );

/** Exportada para o botão oficial da Apple no login ter a altura do grande. */
export const ALTURA_BOTAO = { pequeno: 34, normal: alvo, grande: 52 } as const;
const ESPACO_VISUAL = {
  pequeno: espaco.bloco,
  normal: espaco.bloco + espaco.fino,
  grande: espaco.margem,
} as const;

export default function Botao(props: Props) {
  const {
    variante,
    tamanho = "normal",
    carregando,
    desativado,
    selecionado,
    expandido,
    aoTocar,
    style,
    testID,
    children,
    icone,
    accessibilityLabel,
    rotuloLiteral,
  } = props;
  const tema = useTema();
  const { adaptar } = useIdioma();
  const soIcone = props.soIcone === true;
  const inativo = Boolean(desativado || carregando);

  const cores = {
    primario: { fundo: tema.botao, texto: tema.sobreBotao },
    secundario: { fundo: comOpacidade(tema.destaque, 0.14), texto: tema.destaqueTexto },
    neutro: { fundo: tema.superficie2, texto: tema.texto },
    fantasma: { fundo: "transparent", texto: tema.destaqueTexto },
    perigo: { fundo: comOpacidade(tema.vermelho, 0.12), texto: tema.vermelho },
  }[variante];
  const altura = ALTURA_BOTAO[tamanho];
  const metricas = metricasPill(altura, ESPACO_VISUAL[tamanho], espaco.medio);

  return (
    // Resposta ao toque pelo Toque: encolhe em 150 ms (opacidade com movimento reduzido).
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel && !rotuloLiteral ? adaptar(accessibilityLabel) : accessibilityLabel
      }
      accessibilityState={{
        disabled: inativo,
        busy: carregando || undefined,
        selected: selecionado,
        expanded: expandido,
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
      style={[
        {
          minHeight: altura,
          minWidth: soIcone ? altura : undefined,
          width: tamanho === "grande" && !soIcone ? "100%" : undefined,
          alignSelf: tamanho === "grande" && !soIcone ? "stretch" : "flex-start",
          paddingHorizontal: soIcone ? 0 : metricas.paddingTexto,
          borderRadius: metricas.raio,
          backgroundColor: cores.fundo,
          // O RN desenha a borda por dentro: o tamanho do botão não muda.
          borderWidth: variante === "primario" ? 1 : 0,
          borderColor: tema.contornoBotao,
          alignItems: "center",
          justifyContent: "center",
          opacity: desativado && !carregando ? OPACIDADE_DESATIVADO : carregando ? 0.8 : 1,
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
        {icone && !soIcone ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ marginLeft: metricas.deslocamentoIcone }}
          >
            {icone}
          </View>
        ) : null}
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
    </Toque>
  );
}
