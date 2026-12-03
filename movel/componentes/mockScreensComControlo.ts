// Só para testes: o mock de `react-native-screens` do setup do jest, mais um controlo para acabar a
// saída das folhas. O sistema nunca avisa que a saída acabou (`onFinishTransitioning`) no jest, e uma
// folha pedida de novo durante a saída espera por esse aviso (`BottomSheet`). Os testes que reabrem
// uma folha logo a seguir a fechá-la usam, no próprio ficheiro:
//   jest.mock("react-native-screens", () => jest.requireActual("./mockScreensComControlo").criarMock());
// e chamam `terminarSaidasDeTeste()` (ver `terminarSaidasDeTeste.ts`). Os outros testes ficam com o
// mock do setup e a folha entra pela rede de segurança de 1,5 s.
import { createElement, useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";

type Pilha = { aoTerminar?: () => void };
const pilhas = new Set<Pilha>();

/** Chamado por `terminarSaidasDeTeste`: avisa todas as pilhas que a saída acabou. */
export function terminarSaidas() {
  pilhas.forEach((p) => p.aoTerminar?.());
}

export function criarMock() {
  const caixa = ({ children }: { children?: ReactNode }) => createElement(View, null, children);
  const PilhaDeTeste = ({
    children,
    onFinishTransitioning,
  }: {
    children?: ReactNode;
    onFinishTransitioning?: () => void;
  }) => {
    const ref = useRef<Pilha>({});
    ref.current.aoTerminar = onFinishTransitioning;
    useEffect(() => {
      const atual = ref.current;
      pilhas.add(atual);
      return () => {
        pilhas.delete(atual);
      };
    }, []);
    return createElement(View, null, children);
  };
  return {
    ...jest.requireActual("react-native-screens"),
    ScreenStack: PilhaDeTeste,
    Screen: caixa,
    ScreenStackItem: caixa,
  };
}
