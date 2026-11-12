// Os testes correm sempre em Lisboa, com horário de verão (ver `vite.config.ts` na raiz): em UTC um dia
// nunca tem 23 ou 25 horas e uma conta de dias sem `Math.round` passaria no CI. Fixa-se antes de os
// workers arrancarem.
process.env.TZ = "Europe/Lisbon";

// O transformador do jest-expo com um plugin a mais (ver `jest.import-dinamico.js`).
const [babelJest, opcoesBabel] = require("jest-expo/jest-preset").transform["\\.[jt]sx?$"];

module.exports = {
  preset: "jest-expo",
  transform: {
    "\\.[jt]sx?$": [
      babelJest,
      { ...opcoesBabel, plugins: [require.resolve("./jest.import-dinamico.js")] },
    ],
  },
  moduleNameMapper: {
    "^@partilhado/(.*)$": "<rootDir>/../src/$1",
    // O ponto de entrada ESM (.mjs) do lucide não corre no jest: usar o CommonJS.
    "^lucide-react-native$":
      "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
    // Um só React e um só zustand: os ficheiros de ../src resolveriam os da raiz (dois Reacts).
    "^react$": "<rootDir>/node_modules/react",
    "^zustand$": "<rootDir>/node_modules/zustand",
    "^zustand/(.*)$": "<rootDir>/node_modules/zustand/$1",
    // Um só Firebase: os serviços de ../src resolveriam o da raiz, e um `jest.mock` daqui não os apanhava.
    "^firebase/(.*)$": "<rootDir>/node_modules/firebase/$1",
    // Espelha o Metro (`metro.config.js`): as stores de `src/` importam `./persistenciaAdiada`,
    // e na nativa isso é o substituto em MMKV. Sem isto os testes provariam a versão da web.
    "^\\./persistenciaAdiada$": "<rootDir>/substitutos/persistenciaAdiada.native.ts",
    // Idem para a caixa de saída e a rota dos relatórios de erro (importadas por `outbox.ts`).
    "^\\./plataformaOutbox$": "<rootDir>/substitutos/plataformaOutbox.native.ts",
    "^\\./localAtual$": "<rootDir>/substitutos/localAtual.native.ts",
  },
  // Como o preset, mais o MMKV e os nitro modules (publicados em ESM).
  transformIgnorePatterns: [
    "/node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-mmkv|react-native-nitro-modules|nitro-core)",
  ],
  setupFiles: ["<rootDir>/jest.setup.js"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup-testes.js"],
  testPathIgnorePatterns: ["/node_modules/", "/ios/", "/android/", "/build/"],
  modulePathIgnorePatterns: ["<rootDir>/build/"],
};
