import { View } from "react-native";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import {
  leituraDoAnel,
  preenchimentoDoAnel,
  textoDoAnel,
} from "@partilhado/utils/analise/textosAnalise";
import { letra, useTema, peso } from "../../tema";
import { comOpacidade, numeros } from "../base";
import { useCrescer } from "../BarraCresce";
import Texto from "../Texto";
import { useValorVivo } from "../useValorVivo";
import { adaptarAoIdioma } from "../../idioma/idioma";

const CirculoAnimado = Animated.createAnimatedComponent(Circle);

const TAMANHO = 84;
const RAIO = 16;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO;

/** O anel da taxa de poupança (porte de `AnelTaxa` em `components/analise/Graficos.tsx`), para o
 *  cartão terracota: `pct` de 0 a 100, ou `null` («—») sem receitas. Uma taxa negativa deixa o
 *  anel vazio (só o trilho); o número diz o resto. O número é texto nativo por cima do desenho. */
export default function AnelTaxa({ pct }: { pct: number | null }) {
  const tema = useTema();
  const cheio = preenchimentoDoAnel(pct);
  const texto = textoDoAnel(pct);
  const textoVivo = useValorVivo(texto);
  const fracao = useCrescer(cheio / 100);
  const propsDoAnel = useAnimatedProps(() => ({
    strokeDasharray: `${fracao.value * CIRCUNFERENCIA} ${CIRCUNFERENCIA}`,
  }));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={adaptarAoIdioma(leituraDoAnel(pct))}
      style={{ width: TAMANHO, height: TAMANHO, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={TAMANHO} height={TAMANHO} viewBox="0 0 42 42" style={{ position: "absolute" }}>
        <Circle
          cx={21}
          cy={21}
          r={RAIO}
          fill="none"
          stroke={comOpacidade(tema.sobreDegrade, 0.28)}
          strokeWidth={5}
        />
        {cheio > 0 && (
          <CirculoAnimado
            animatedProps={propsDoAnel}
            cx={21}
            cy={21}
            r={RAIO}
            fill="none"
            stroke={tema.sobreDegrade}
            strokeWidth={5}
            strokeLinecap="round"
            // Começa em cima, como o da web.
            transform="rotate(-90 21 21)"
          />
        )}
      </Svg>
      {/* O anel tem tamanho fixo: o número dentro não cresce com a letra do sistema. */}
      <Texto
        literal
        allowFontScaling={false}
        style={{
          color: tema.sobreDegrade,
          fontSize: texto.length > 3 ? letra.titulo : letra.destaque,
          fontWeight: peso.medio,
          ...numeros,
        }}
      >
        {textoVivo}
      </Texto>
    </View>
  );
}
