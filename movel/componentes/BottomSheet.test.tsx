import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { Alert, ScrollView, Text } from "react-native";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import { useIdiomaStore } from "../idioma/idioma";
import BottomSheet, { TEMPO_MAXIMO_DA_SAIDA_MS } from "./BottomSheet";

// A folha nativa não existe no jest: o substituto guarda as props de cada ecrã para os testes
// confirmarem o que se pede ao sistema, e desenha só o conteúdo.
const mockEcras: Record<string, unknown>[] = [];
const mockPilhas: Record<string, unknown>[] = [];
jest.mock("react-native-screens", () => {
  const { View } = jest.requireActual("react-native");
  return {
    ScreenStack: (props: { children: unknown }) => {
      mockPilhas.push(props as Record<string, unknown>);
      return <View>{props.children as never}</View>;
    },
    Screen: () => <View />,
    ScreenStackItem: (props: { children?: unknown }) => {
      mockEcras.push(props as Record<string, unknown>);
      return <View>{props.children as never}</View>;
    },
  };
});

/** Props da folha (o ecrã com `formSheet`) no último desenho. */
const folha = () =>
  [...mockEcras].reverse().find((p) => p.stackPresentation === "formSheet") as {
    sheetAllowedDetents: unknown;
    preventNativeDismiss: boolean;
    onDismissed: () => void;
    onNativeDismissCancelled: () => void;
    onDisappear: () => void;
    screenId: string;
    children: ReactElement;
  };

/** A pilha que hospeda a folha, no último desenho. */
const pilha = () => mockPilhas.at(-1) as { onFinishTransitioning: () => void };

beforeEach(() => {
  mockEcras.length = 0;
  mockPilhas.length = 0;
});

describe("BottomSheet: idioma", () => {
  afterEach(() => useIdiomaStore.setState({ preferencia: "pt-PT" }));

  it("com PT-BR adapta só o título fixo; o título com dados da pessoa fica como está", async () => {
    useIdiomaStore.setState({ preferencia: "pt-BR" });
    await render(
      <>
        <BottomSheet aberta aoFechar={() => {}} titulo="Registo rápido" tituloFixo>
          <Text>a</Text>
        </BottomSheet>
        <BottomSheet aberta aoFechar={() => {}} titulo="Registo civil">
          <Text>b</Text>
        </BottomSheet>
      </>,
    );
    expect(screen.getByText("Registro rápido")).toBeTruthy();
    expect(screen.getByText("Registo civil")).toBeTruthy();
  });
});

describe("BottomSheet", () => {
  it("aberta mostra o título (cabeçalho) e o conteúdo", async () => {
    await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="Nova despesa">
        <Text>Conteúdo</Text>
      </BottomSheet>,
    );
    expect(screen.getByRole("header")).toHaveTextContent("Nova despesa");
    expect(screen.getByText("Conteúdo")).toBeTruthy();
  });

  it("fechada nunca montada não mostra nada", async () => {
    await render(
      <BottomSheet aberta={false} aoFechar={() => {}} titulo="Nova despesa">
        <Text>Conteúdo</Text>
      </BottomSheet>,
    );
    expect(screen.queryByText("Conteúdo")).toBeNull();
  });

  it("é uma folha nativa que ajusta a altura ao conteúdo", async () => {
    await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="T">
        <Text>x</Text>
      </BottomSheet>,
    );
    expect(folha().sheetAllowedDetents).toBe("fitToContents");
    expect(folha().preventNativeDismiss).toBe(false);
  });

  it("tamanho grande usa uma altura fixa de quase o ecrã", async () => {
    await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="T" tamanho="grande">
        <Text>x</Text>
      </BottomSheet>,
    );
    expect(folha().sheetAllowedDetents).toEqual([0.94]);
  });

  it("grande liga à folha só dois filhos: o título (sem collapsable) e a ScrollView com margens", async () => {
    await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="T" tamanho="grande">
        <Text>x</Text>
      </BottomSheet>,
    );
    // O react-native-screens só ajusta bem a lista de um formSheet quando ela e o título são
    // filhos diretos da folha (RNSScreenContentWrapper.mm). Os fragmentos não criam vista nativa.
    const dentro = folha().children as ReactElement<{ children: ReactNode }>;
    const filhos = Children.toArray(isValidElement(dentro) ? dentro.props.children : dentro);
    expect(filhos).toHaveLength(2);
    const [titulo, lista] = filhos as ReactElement<Record<string, unknown>>[];
    expect(titulo.props.collapsable).toBe(false);
    expect(titulo.props.style).toMatchObject({ paddingHorizontal: 16 });
    expect(lista.type).toBe(ScrollView);
    expect(lista.props.contentContainerStyle).toMatchObject({ paddingHorizontal: 16 });
    expect(lista.props.style).not.toHaveProperty("paddingHorizontal");
  });

  it("conteudo continua numa só caixa com margens, sem ScrollView", async () => {
    await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="T">
        <Text>x</Text>
      </BottomSheet>,
    );
    const caixa = folha().children as ReactElement<{ style: Record<string, unknown> }>;
    expect(caixa.type).not.toBe(ScrollView);
    expect(caixa.props.style).toMatchObject({ paddingHorizontal: 16 });
  });

  it("arrastar para fechar chama aoFechar", async () => {
    const aoFechar = jest.fn();
    await render(
      <BottomSheet aberta aoFechar={aoFechar} titulo="T">
        <Text>x</Text>
      </BottomSheet>,
    );
    folha().onDismissed();
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("com alterações barra o arrasto e pergunta «Descartar alterações?»", async () => {
    const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const aoFechar = jest.fn();
    await render(
      <BottomSheet aberta aoFechar={aoFechar} titulo="T" temAlteracoes>
        <Text>x</Text>
      </BottomSheet>,
    );
    expect(folha().preventNativeDismiss).toBe(true);
    folha().onNativeDismissCancelled();
    expect(aoFechar).not.toHaveBeenCalled();
    expect(alerta).toHaveBeenCalledWith("Descartar alterações?", undefined, [
      { text: "Continuar a editar", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: aoFechar },
    ]);
    alerta.mockRestore();
  });

  it("o gesto de escape do VoiceOver fecha, pergunta com alterações e volta com seta", async () => {
    const escape = () => fireEvent(screen.getByText("x"), "accessibilityEscape");
    const aoFechar = jest.fn();
    const { rerender } = await render(
      <BottomSheet aberta aoFechar={aoFechar} titulo="T">
        <Text>x</Text>
      </BottomSheet>,
    );
    await escape();
    expect(aoFechar).toHaveBeenCalledTimes(1);

    // Na folha grande, tanto o título como a lista respondem.
    await rerender(
      <BottomSheet aberta aoFechar={aoFechar} titulo="T" tamanho="grande">
        <Text>x</Text>
      </BottomSheet>,
    );
    await escape();
    await fireEvent(screen.getByText("T"), "accessibilityEscape");
    expect(aoFechar).toHaveBeenCalledTimes(3);

    const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await rerender(
      <BottomSheet aberta aoFechar={aoFechar} titulo="T" temAlteracoes>
        <Text>x</Text>
      </BottomSheet>,
    );
    await escape();
    expect(alerta).toHaveBeenCalledWith("Descartar alterações?", undefined, expect.any(Array));
    expect(aoFechar).toHaveBeenCalledTimes(3);
    alerta.mockRestore();

    const aoVoltar = jest.fn();
    await rerender(
      <BottomSheet aberta aoFechar={aoFechar} titulo="T" aoVoltar={aoVoltar}>
        <Text>x</Text>
      </BottomSheet>,
    );
    await escape();
    expect(aoVoltar).toHaveBeenCalledTimes(1);
    expect(aoFechar).toHaveBeenCalledTimes(3);
  });

  it("aoVoltar mostra a seta com o nome «Voltar»", async () => {
    const aoVoltar = jest.fn();
    await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="T" aoVoltar={aoVoltar}>
        <Text>x</Text>
      </BottomSheet>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(aoVoltar).toHaveBeenCalledTimes(1);
  });

  it("fechar pelo pai tira a folha da pilha e só avisa quando o sistema acaba a animação", async () => {
    const aoFicarFechada = jest.fn();
    const folhaFechada = (aberta: boolean) => (
      <BottomSheet aberta={aberta} aoFechar={() => {}} titulo="T" aoFicarFechada={aoFicarFechada}>
        <Text>Conteúdo</Text>
      </BottomSheet>
    );
    const { rerender } = await render(folhaFechada(true));
    await rerender(folhaFechada(false));
    // A folha saiu da pilha (o sistema anima a saída), mas ainda não avisou.
    expect(screen.queryByText("Conteúdo")).toBeNull();
    expect(aoFicarFechada).not.toHaveBeenCalled();
    await act(async () => {
      pilha().onFinishTransitioning();
    });
    expect(aoFicarFechada).toHaveBeenCalledTimes(1);
    // Uma transição a mais não repete o aviso.
    await act(async () => {
      pilha()?.onFinishTransitioning?.();
    });
    expect(aoFicarFechada).toHaveBeenCalledTimes(1);
  });

  // Reabrir durante a animação de saída punha o mesmo ecrã de volta: o iOS recusava e a folha
  // deixava de abrir até reiniciar a app.
  it("reaberta durante a saída espera o fim dela e entra com chave nova, sem ficar presa", async () => {
    const aoFicarFechada = jest.fn();
    const folhaCom = (aberta: boolean) => (
      <BottomSheet aberta={aberta} aoFechar={() => {}} titulo="T" aoFicarFechada={aoFicarFechada}>
        <Text>Conteúdo</Text>
      </BottomSheet>
    );
    const { rerender } = await render(folhaCom(true));
    const antes = folha().screenId;
    await rerender(folhaCom(false));
    await rerender(folhaCom(true));
    // A saída ainda corre: nada de pôr o mesmo ecrã de volta.
    expect(screen.queryByText("Conteúdo")).toBeNull();
    expect(aoFicarFechada).not.toHaveBeenCalled();
    await act(async () => {
      pilha().onFinishTransitioning();
    });
    expect(screen.getByText("Conteúdo")).toBeTruthy();
    expect(folha().screenId).not.toBe(antes);
    // A folha não chegou a fechar: quem a abriu não é avisado (uma ação pendente correria por cima).
    expect(aoFicarFechada).not.toHaveBeenCalled();
    // A transição de entrada que se segue não a fecha.
    await act(async () => {
      pilha().onFinishTransitioning();
    });
    expect(screen.getByText("Conteúdo")).toBeTruthy();
    expect(aoFicarFechada).not.toHaveBeenCalled();
    // E fecha como sempre.
    await rerender(folhaCom(false));
    await act(async () => {
      pilha().onFinishTransitioning();
    });
    expect(screen.queryByText("Conteúdo")).toBeNull();
    expect(aoFicarFechada).toHaveBeenCalledTimes(1);
  });

  it("a transição de entrada não conta como fecho", async () => {
    const aoFicarFechada = jest.fn();
    await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="T" aoFicarFechada={aoFicarFechada}>
        <Text>x</Text>
      </BottomSheet>,
    );
    await act(async () => {
      pilha().onFinishTransitioning();
    });
    expect(aoFicarFechada).not.toHaveBeenCalled();
  });

  it("arrastar para fechar avisa o pai e conta como fechada", async () => {
    const aoFicarFechada = jest.fn();
    const aoFechar = jest.fn();
    await render(
      <BottomSheet aberta aoFechar={aoFechar} titulo="T" aoFicarFechada={aoFicarFechada}>
        <Text>x</Text>
      </BottomSheet>,
    );
    await act(async () => {
      folha().onDismissed();
    });
    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(aoFicarFechada).toHaveBeenCalledTimes(1);
  });

  // Teste de toques 3: escolher o Cartão e tocar em Registar logo a seguir pedia «Descartar
  // alterações?» (o toque chegava à folha principal como toque fora dela) e a folha ficava presa.
  describe("folha com uma folha filha (Seletor dentro do Registo rápido)", () => {
    const arvore = (filhaAberta: boolean, aoFechar = jest.fn()) => (
      <BottomSheet aberta aoFechar={aoFechar} titulo="Mae" temAlteracoes tamanho="grande">
        <Text>Valor 12,50</Text>
        <BottomSheet aberta={filhaAberta} aoFechar={() => {}} titulo="Cartão">
          <Text>Visa</Text>
        </BottomSheet>
      </BottomSheet>
    );

    it("enquanto a filha está no ecrã (mesmo a sair), um fecho barrado da mãe não pergunta", async () => {
      const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
      const { rerender } = await render(arvore(true));
      // A filha fecha (escolheu o cartão) mas ainda está a animar a saída.
      await rerender(arvore(false));
      folha().onNativeDismissCancelled();
      expect(alerta).not.toHaveBeenCalled();
      // A filha acabou de sair: a mãe volta a perguntar.
      await act(async () => pilha().onFinishTransitioning());
      folha().onNativeDismissCancelled();
      expect(alerta).toHaveBeenCalledTimes(1);
      alerta.mockRestore();
    });

    it("tirada à força pelo sistema com alterações, volta a apresentar-se com os dados", async () => {
      const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
      const aoFechar = jest.fn();
      await render(
        <BottomSheet aberta aoFechar={aoFechar} titulo="T" temAlteracoes>
          <Text>Valor 12,50</Text>
        </BottomSheet>,
      );
      const antes = folha().screenId;
      await act(async () => {
        folha().onNativeDismissCancelled();
        folha().onDisappear();
      });
      // «Continuar a editar» não faz nada: a folha já está de novo no ecrã, com o mesmo conteúdo.
      expect(folha().screenId).not.toBe(antes);
      expect(screen.getByText("Valor 12,50")).toBeTruthy();
      expect(aoFechar).not.toHaveBeenCalled();
      alerta.mockRestore();
    });

    it("tapada por outra coisa (sem fecho barrado) não se reapresenta", async () => {
      await render(
        <BottomSheet aberta aoFechar={() => {}} titulo="T" temAlteracoes>
          <Text>x</Text>
        </BottomSheet>,
      );
      const antes = folha().screenId;
      await act(async () => folha().onDisappear());
      expect(folha().screenId).toBe(antes);
    });
  });
});

// No fim do ficheiro de propósito: depois de `jest.useRealTimers()` o `setTimeout` global deixa de
// existir neste ambiente de teste, e os testes que vinham a seguir falhavam.
describe("BottomSheet: rede de segurança da saída", () => {
  it("reaberta durante a saída sem aviso do sistema entra pela rede de segurança", async () => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    try {
      const folhaCom = (aberta: boolean) => (
        <BottomSheet aberta={aberta} aoFechar={() => {}} titulo="T">
          <Text>Conteúdo</Text>
        </BottomSheet>
      );
      const { rerender } = await render(folhaCom(true));
      await rerender(folhaCom(false));
      await rerender(folhaCom(true));
      expect(screen.queryByText("Conteúdo")).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(TEMPO_MAXIMO_DA_SAIDA_MS);
      });
      expect(screen.getByText("Conteúdo")).toBeTruthy();
    } finally {
      // Desmonta antes de repor o relógio: depois de `useRealTimers` o `clearTimeout` global deixa
      // de existir neste ambiente de teste (ver SeletorData.test.tsx).
      await cleanup();
      jest.useRealTimers();
    }
  });
});
