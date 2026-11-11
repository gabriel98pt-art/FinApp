// O MMKV usa módulos nativos (Nitro) que não existem no jest; em teste o MMKV
// devolve um armazém em memória, só precisa de a importação não falhar.
jest.mock("react-native-nitro-modules", () => ({
  NitroModules: { createHybridObject: jest.fn(), hasHybridObject: jest.fn(() => false) },
  getHostComponent: jest.fn(),
}));
