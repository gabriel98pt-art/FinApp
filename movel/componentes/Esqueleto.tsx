import { useEffect, type ReactNode } from "react";
import { View, type DimensionValue } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { duracao, espaco, raio, useTema, altura } from "../tema";
import { useReduzirMovimento } from "./base";
import { adaptarAoIdioma } from "../idioma/idioma";

/** Esqueleto de carregamento: formas suaves no lugar do que ainda não chegou, com a MESMA
 *  altura do conteúdo final. Só aparece se os dados demorarem mais de ~150 ms (o atraso é da
 *  própria animação). Pulsa devagar, só a opacidade; com movimento reduzido não pulsa. */

/** Uma forma. */
export function EsqueletoBloco({
  largura = "100%",
  altura = 16,
  canto = raio.pequeno,
  testID,
}: {
  largura?: DimensionValue;
  altura?: number;
  canto?: number;
  testID?: string;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const opacidade = useSharedValue(0);

  useEffect(() => {
    const surge = withDelay(
      150,
      withTiming(1, { duration: reduzir ? duracao.rapido : duracao.entrada }),
    );
    opacidade.set(
      reduzir
        ? surge
        : withSequence(
            surge,
            withRepeat(
              withSequence(
                withTiming(0.55, { duration: duracao.pulso }),
                withTiming(1, { duration: duracao.pulso }),
              ),
              -1,
            ),
          ),
    );
  }, [reduzir, opacidade]);

  const animado = useAnimatedStyle(() => ({ opacity: opacidade.get() }));
  return (
    <Animated.View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: largura,
          height: altura,
          maxWidth: "100%",
          borderRadius: canto,
          backgroundColor: tema.superficie3,
        },
        animado,
      ]}
    />
  );
}

/** Região que carrega: um só aviso («A carregar …») para o leitor de ecrã. */
export function EsqueletoRegiao({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <View
      accessible
      accessibilityLabel={adaptarAoIdioma(`A carregar ${rotulo}…`)}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
    >
      {children}
    </View>
  );
}

/** As linhas de uma lista de lançamentos (54 de altura, como as reais): descrição e detalhe à
 *  esquerda, valor à direita. */
export function EsqueletoLista({ linhas = 4 }: { linhas?: number }) {
  return (
    <View>
      {Array.from({ length: linhas }, (_, i) => (
        <View
          key={i}
          testID="esqueleto-linha"
          style={{
            minHeight: altura.linhaLista,
            flexDirection: "row",
            alignItems: "center",
            gap: espaco.bloco,
          }}
        >
          <EsqueletoBloco largura={32} altura={32} canto={raio.pequeno} />
          <View style={{ flex: 1, gap: espaco.pequeno }}>
            <EsqueletoBloco largura="46%" altura={15} />
            <EsqueletoBloco largura="70%" altura={12} />
          </View>
          <EsqueletoBloco largura={56} altura={16} />
        </View>
      ))}
    </View>
  );
}
