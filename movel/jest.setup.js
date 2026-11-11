// O MMKV usa módulos nativos (Nitro) que não existem no jest; em teste o MMKV
// devolve um armazém em memória, só precisa de a importação não falhar.
jest.mock("react-native-nitro-modules", () => ({
  NitroModules: { createHybridObject: jest.fn(), hasHybridObject: jest.fn(() => false) },
  getHostComponent: jest.fn(),
}));

// O Reanimated precisa do módulo nativo; em teste usa um substituto mínimo.
jest.mock("react-native-reanimated", () => require("./jest.reanimated-mock"));

// A folha nativa (formSheet) não existe no jest: o ecrã e a pilha desenham só o conteúdo.
jest.mock("react-native-screens", () => {
  const React = require("react");
  const { View } = jest.requireActual("react-native");
  const caixa = ({ children }) => React.createElement(View, null, children);
  return {
    ...jest.requireActual("react-native-screens"),
    ScreenStack: caixa,
    Screen: caixa,
    ScreenStackItem: caixa,
  };
});
