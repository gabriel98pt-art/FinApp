import { Redirect } from "expo-router";

/** Um link que não existe (ex.: `finapp://demo` na produção) vai para o Início, em vez do ecrã de
 *  erro do expo-router, em inglês. Sem sessão, o layout de `(conta)` leva ao login. */
export default function NaoEncontrado() {
  return <Redirect href="/" />;
}
