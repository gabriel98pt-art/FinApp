// Substituto mínimo do Reanimated para o jest: o mock oficial exige o módulo nativo.
// Os valores animados ficam logo no destino e `Animated.View` é uma View normal.
const React = require("react");
const { View } = require("react-native");

// Controlo dos testes: `valor` liga o reduzir movimento; `molas` e `repeticoes` contam os
// withSpring e os withRepeat (pulsos) pedidos; `duracoes` guarda a duração de cada withTiming e
// `atrasos` o de cada withDelay.
const reduzir = { valor: false, molas: 0, repeticoes: 0, duracoes: [], atrasos: [] };

// Mudar `.value` volta a desenhar o componente (o Reanimated real redesenha o estilo animado);
// assim os testes veem o valor final de um `withTiming` posto num efeito.
function valorPartilhado(inicial, redesenhar) {
  let atual = inicial;
  const v = {
    get value() {
      return atual;
    },
    set value(novo) {
      if (Object.is(atual, novo)) return;
      atual = novo;
      redesenhar();
    },
  };
  v.get = () => v.value;
  v.set = (novo) => {
    v.value = novo;
  };
  return v;
}

module.exports = {
  __esModule: true,
  reduzir,
  default: {
    View,
    // `animatedProps` junta-se às props, como no real.
    createAnimatedComponent: (C) =>
      function Animado({ animatedProps, ...resto }) {
        return React.createElement(C, { ...resto, ...animatedProps });
      },
  },
  useSharedValue: (inicial) => {
    const [, redesenhar] = React.useReducer((n) => n + 1, 0);
    return React.useRef(valorPartilhado(inicial, redesenhar)).current;
  },
  Easing: { out: (f) => f, cubic: (t) => t },
  useAnimatedStyle: (fn) => fn(),
  useAnimatedProps: (fn) => fn(),
  useReducedMotion: () => reduzir.valor,
  FadeIn: { duration: () => ({}) },
  FadeOut: { duration: () => ({}) },
  LinearTransition: { duration: () => ({}) },
  interpolate: () => 1,
  withSpring: (valor) => {
    reduzir.molas += 1;
    return valor;
  },
  withTiming: (valor, opcoes) => {
    reduzir.duracoes.push(opcoes?.duration);
    return valor;
  },
  withDelay: (atraso, valor) => {
    reduzir.atrasos.push(atraso);
    return valor;
  },
  withSequence: (...valores) => valores[valores.length - 1],
  withRepeat: (valor) => {
    reduzir.repeticoes += 1;
    return valor;
  },
};
