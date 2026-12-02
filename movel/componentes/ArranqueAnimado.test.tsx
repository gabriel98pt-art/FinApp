import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { FUNDO_ARRANQUE } from "../app.config";
import { useContaPronta } from "../sessao/syncEstado";
import { CORES_ARRANQUE, duracao } from "../tema";
import ArranqueAnimado from "./ArranqueAnimado";

// O mock comum do Reanimated não tem `Easing.inOut` nem `Easing.linear` (o ficheiro é protegido):
// juntam-se aqui, só para este teste. O objeto `reduzir` é o mesmo.
const mockCancelar = jest.fn();
jest.mock("react-native-reanimated", () => {
  const base = jest.requireActual("../jest.reanimated-mock");
  const igual = (f: unknown) => f;
  return {
    ...base,
    Easing: { ...base.Easing, inOut: igual, linear: igual },
    cancelAnimation: (v: unknown) => mockCancelar(v),
  };
});
jest.mock("../sessao/syncEstado", () => ({ useContaPronta: jest.fn() }));

const movimento = jest.requireMock("react-native-reanimated").reduzir as {
  valor: boolean;
  repeticoes: number;
  duracoes: (number | undefined)[];
  atrasos: number[];
};
const contaPronta = jest.mocked(useContaPronta);

const avancar = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
const camada = () => screen.queryByTestId("arranque-animado", { includeHiddenElements: true });

beforeEach(() => {
  jest.useFakeTimers();
  contaPronta.mockReturnValue(false);
  mockCancelar.mockClear();
  Object.assign(movimento, { valor: false, repeticoes: 0, duracoes: [], atrasos: [] });
});
afterEach(() => jest.useRealTimers());

describe("ArranqueAnimado", () => {
  it("ao montar, a camada existe com o fundo do ecrã de arranque", async () => {
    await render(<ArranqueAnimado />);
    const c = camada();
    expect(c).not.toBeNull();
    expect(StyleSheet.flatten(c?.props.style).backgroundColor).toBe(FUNDO_ARRANQUE);
    expect(FUNDO_ARRANQUE).toBe(CORES_ARRANQUE.fundo);
    expect(c?.props.pointerEvents).toBe("auto");
  });

  it("conta pronta aos 300 ms: espera pelo mínimo e sai aos 1400", async () => {
    const aoSair = jest.fn();
    const { rerender } = await render(<ArranqueAnimado aoSair={aoSair} />);
    await avancar(300);
    contaPronta.mockReturnValue(true);
    await rerender(<ArranqueAnimado aoSair={aoSair} />);
    await avancar(1099);
    expect(aoSair).not.toHaveBeenCalled();
    expect(camada()).not.toBeNull();
    expect(movimento.duracoes).not.toContain(duracao.saida);
    await avancar(1);
    expect(aoSair).toHaveBeenCalledTimes(1);
    expect(movimento.duracoes).toContain(duracao.saida);
  });

  it("conta pronta aos 2500 ms: sai logo", async () => {
    const aoSair = jest.fn();
    const { rerender } = await render(<ArranqueAnimado aoSair={aoSair} />);
    await avancar(2499);
    expect(aoSair).not.toHaveBeenCalled();
    contaPronta.mockReturnValue(true);
    await rerender(<ArranqueAnimado aoSair={aoSair} />);
    expect(aoSair).toHaveBeenCalledTimes(1);
  });

  it("conta nunca pronta: sai aos 4200 e não antes", async () => {
    const aoSair = jest.fn();
    await render(<ArranqueAnimado aoSair={aoSair} />);
    await avancar(4199);
    expect(aoSair).not.toHaveBeenCalled();
    await avancar(1);
    expect(aoSair).toHaveBeenCalledTimes(1);
  });

  it("a saída tapa os toques até desvanecer e depois a camada desmonta", async () => {
    contaPronta.mockReturnValue(true);
    await render(<ArranqueAnimado />);
    await avancar(duracao.arranqueMinimo);
    expect(camada()?.props.pointerEvents).toBe("none");
    await avancar(duracao.saida - 1);
    expect(camada()).not.toBeNull();
    await avancar(1);
    expect(camada()).toBeNull();
  });

  it("pede ao Reanimated a volta de 1200 e as linhas nos tempos do desenho", async () => {
    await render(<ArranqueAnimado />);
    // Duas linhas escuras (300), a rosa curta (220) e a volta do anel (1200; o 0 é o regresso).
    expect(movimento.duracoes).toEqual([300, 300, 220, 1200, 0]);
    expect(movimento.atrasos).toEqual([200, 560, 920, duracao.arranquePausa]);
    expect(movimento.repeticoes).toBe(1);
  });

  it("reduzir movimento: sem giro, linhas juntas em 150 e saída aos 600", async () => {
    movimento.valor = true;
    contaPronta.mockReturnValue(true);
    const aoSair = jest.fn();
    await render(<ArranqueAnimado aoSair={aoSair} />);
    expect(movimento.repeticoes).toBe(0);
    expect(movimento.duracoes).toEqual([150, 150, 150]);
    expect(movimento.atrasos).toEqual([150, 150, 150]);
    await avancar(599);
    expect(aoSair).not.toHaveBeenCalled();
    await avancar(1);
    expect(aoSair).toHaveBeenCalledTimes(1);
    expect(movimento.duracoes).toContain(duracao.saida);
  });

  it("depois de sair, mudar o estado da conta não a volta a montar", async () => {
    contaPronta.mockReturnValue(true);
    const { rerender } = await render(<ArranqueAnimado />);
    await avancar(duracao.arranqueMinimo);
    await avancar(duracao.saida);
    expect(camada()).toBeNull();
    contaPronta.mockReturnValue(false);
    await rerender(<ArranqueAnimado />);
    contaPronta.mockReturnValue(true);
    await rerender(<ArranqueAnimado />);
    await avancar(duracao.arranqueMaximo);
    expect(camada()).toBeNull();
  });

  it("fica escondida do leitor de ecrã", async () => {
    await render(<ArranqueAnimado />);
    expect(camada()?.props.accessibilityElementsHidden).toBe(true);
    expect(camada()?.props.importantForAccessibility).toBe("no-hide-descendants");
  });

  it("desmontar a meio não deixa temporizadores pendentes e pára o giro", async () => {
    await render(<ArranqueAnimado />);
    await avancar(500);
    expect(jest.getTimerCount()).toBeGreaterThan(0);
    await screen.unmount();
    expect(jest.getTimerCount()).toBe(0);
    expect(mockCancelar).toHaveBeenCalled();
  });

  it("ao sair pára o giro (a volta não fica a repetir-se com a camada já desmontada)", async () => {
    contaPronta.mockReturnValue(true);
    await render(<ArranqueAnimado />);
    await avancar(duracao.arranqueMinimo);
    await avancar(duracao.saida);
    expect(camada()).toBeNull();
    expect(mockCancelar).toHaveBeenCalled();
  });
});
