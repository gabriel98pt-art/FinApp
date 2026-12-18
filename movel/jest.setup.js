// O MMKV usa módulos nativos (Nitro) que não existem no jest; em teste o MMKV
// devolve um armazém em memória, só precisa de a importação não falhar.
jest.mock("react-native-nitro-modules", () => ({
  NitroModules: { createHybridObject: jest.fn(), hasHybridObject: jest.fn(() => false) },
  getHostComponent: jest.fn(),
}));

// O Reanimated precisa do módulo nativo; em teste usa um substituto mínimo.
jest.mock("react-native-reanimated", () => require("./jest.reanimated-mock"));

// A fonte editorial (`Plus Jakarta Sans`) já está pronta nos testes de componente.
jest.mock("expo-font", () => ({
  useFonts: () => [true, null],
  loadAsync: jest.fn(async () => {}),
  isLoaded: () => true,
}));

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

// O expo-router real não corre no jest (módulos ESM da navegação). Só interessa o `router`
// imperativo; cada teste que precise de mais declara o seu `jest.mock("expo-router")`.
jest.mock("expo-router", () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  // Sem navegação no jest, o ecrã está sempre em foco: corre o efeito ao montar.
  useFocusEffect: (efeito) => require("react").useEffect(efeito, [efeito]),
}));

// O desfoque é uma vista nativa que não existe no jest: um View que deixa ver as props.
jest.mock("expo-blur", () => {
  const { View } = jest.requireActual("react-native");
  return { BlurView: (props) => require("react").createElement(View, props) };
});

// A vibração é nativa e não existe no jest: funções que resolvem, para os testes verem o que se
// pediu. Só `componentes/vibrar.ts` importa o pacote.
jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

// O `Settings` do iOS (NSUserDefaults, onde chegam os argumentos de arranque do modo demo) é
// nativo e não existe no jest: um armazém vazio. Quem precisa de valores espia `Settings.get`.
jest.mock("react-native/Libraries/Settings/NativeSettingsManager", () => ({
  __esModule: true,
  default: {
    getConstants: () => ({ settings: {} }),
    setValues: jest.fn(),
    deleteValues: jest.fn(),
  },
}));

// Entrar com a Apple e com o Google (`conta/entrarSocial.ts`): módulos nativos que não existem no
// jest. O botão oficial da Apple fica um View que deixa ver as props; quem precisa de respostas
// declara o seu `jest.mock` ou usa `jest.mocked(...)`.
jest.mock("expo-apple-authentication", () => {
  const { View } = jest.requireActual("react-native");
  return {
    signInAsync: jest.fn(),
    AppleAuthenticationButton: (props) => require("react").createElement(View, props),
    AppleAuthenticationButtonType: { SIGN_IN: 0, CONTINUE: 1, SIGN_UP: 2 },
    AppleAuthenticationButtonStyle: { WHITE: 0, WHITE_OUTLINE: 1, BLACK: 2 },
    AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  };
});
jest.mock("expo-crypto", () => ({
  randomUUID: jest.fn(() => "abc"),
  digestStringAsync: jest.fn(async () => "hash"),
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
}));
jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(async () => true),
    signIn: jest.fn(),
    signOut: jest.fn(async () => null),
  },
  isErrorWithCode: (e) => typeof e === "object" && e !== null && "code" in e,
  statusCodes: { SIGN_IN_CANCELLED: "SIGN_IN_CANCELLED" },
}));
