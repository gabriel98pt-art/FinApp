// Corre depois do ambiente de testes. Sob carga (outro jest ou um build ao lado) o `waitFor` com 1 s
// de limite falhou uma vez em `EcraCartoesEscrita.test.tsx` sem razão do código: dá-lhe folga (só
// atrasa quem falha).
require("@testing-library/react-native").configure({ asyncUtilTimeout: 4000 });

// O jest-expo dá `fontScale` 2 por omissão, o que ligaria `useLetraGrande()` em todos os testes e
// esconderia o aspeto com a letra normal. Aqui a escala é a do telemóvel normal (1); os testes da
// letra grande pedem a sua com `definirEscalaDeLetra` (`componentes/escalaDeLetraDeTeste.ts`).
const { Dimensions } = require("react-native");
const comEscala1 = (medida) => ({ ...medida, fontScale: 1 });
// `set` troca as duas medidas de uma vez: tem de levar a janela e o ecrã juntos.
Dimensions.set({
  window: comEscala1(Dimensions.get("window")),
  screen: comEscala1(Dimensions.get("screen")),
});
