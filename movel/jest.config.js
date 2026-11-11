module.exports = {
  preset: "jest-expo",
  moduleNameMapper: {
    "^@partilhado/(.*)$": "<rootDir>/../src/$1",
    // O ponto de entrada ESM (.mjs) do lucide não corre no jest: usar o CommonJS.
    "^lucide-react-native$":
      "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
    // Um só React e um só zustand: os ficheiros de ../src resolveriam os da raiz (dois Reacts).
    "^react$": "<rootDir>/node_modules/react",
    "^zustand$": "<rootDir>/node_modules/zustand",
    "^zustand/(.*)$": "<rootDir>/node_modules/zustand/$1",
  },
  // Como o preset, mais o MMKV e os nitro modules (publicados em ESM).
  transformIgnorePatterns: [
    "/node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-mmkv|react-native-nitro-modules|nitro-core)",
  ],
  setupFiles: ["<rootDir>/jest.setup.js"],
  testPathIgnorePatterns: ["/node_modules/", "/ios/", "/android/"],
};
