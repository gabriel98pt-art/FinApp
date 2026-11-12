// Corre depois do ambiente de testes. Sob carga (outro jest ou um build ao lado) o `waitFor` com 1 s
// de limite falhou uma vez em `EcraCartoesEscrita.test.tsx` sem razão do código: dá-lhe folga (só
// atrasa quem falha).
require("@testing-library/react-native").configure({ asyncUtilTimeout: 4000 });
