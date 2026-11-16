// Substituto mínimo do Reanimated para o jest: o mock oficial exige o módulo nativo.
// Os valores animados ficam logo no destino e `Animated.View` é uma View normal.
const React = require("react");
const { View } = require("react-native");

// Controlo dos testes: `valor` liga o reduzir movimento; `molas` e `repeticoes` contam os
// withSpring e os withRepeat (pulsos) pedidos; `duracoes` guarda a duração de cada withTiming.
const reduzir = { valor: false, molas: 0, repeticoes: 0, duracoes: [] };

function valorPartilhado(inicial) {
  const v = { value: inicial };
  v.get = () => v.value;
  v.set = (novo) => {
    v.value = novo;
  };
  return v;
}

module.exports = {
  __esModule: true,
  reduzir,
  default: { View, createAnimatedComponent: (C) => C },
  useSharedValue: (inicial) => React.useRef(valorPartilhado(inicial)).current,
  useAnimatedStyle: (fn) => fn(),
  useAnimatedProps: (fn) => fn(),
  useReducedMotion: () => reduzir.valor,
  FadeIn: { duration: () => ({}) },
  interpolate: () => 1,
  withSpring: (valor) => {
    reduzir.molas += 1;
    return valor;
  },
  withTiming: (valor, opcoes) => {
    reduzir.duracoes.push(opcoes?.duration);
    return valor;
  },
  withDelay: (_atraso, valor) => valor,
  withSequence: (...valores) => valores[valores.length - 1],
  withRepeat: (valor) => {
    reduzir.repeticoes += 1;
    return valor;
  },
};
