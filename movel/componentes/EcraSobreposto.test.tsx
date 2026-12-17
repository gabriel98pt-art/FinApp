import { Alert, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import EcraSobreposto, {
  AnfitriaoSobrepostos,
  EntradaEscalonada,
  TEMPO_DA_SAIDA_MS,
} from "./EcraSobreposto";
import { duracao } from "../tema";

const movimento = jest.requireMock("react-native-reanimated").reduzir as {
  valor: boolean;
  molas: number;
  atrasos: number[];
  duracoes: (number | undefined)[];
};

afterEach(() => {
  movimento.valor = false;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const ecra = (extra: Partial<Parameters<typeof EcraSobreposto>[0]> = {}) => (
  <EcraSobreposto aberta aoFechar={() => {}} titulo="Visa A" {...extra}>
    <Text>conteúdo</Text>
  </EcraSobreposto>
);

describe("EcraSobreposto", () => {
  it("fechado não desenha nada", async () => {
    await render(ecra({ aberta: false }));
    expect(screen.queryByText("conteúdo")).toBeNull();
    expect(screen.queryByRole("header", { name: "Visa A" })).toBeNull();
  });

  it("aberto mostra o título, o conteúdo e a seta de voltar de 44", async () => {
    await render(ecra());
    expect(screen.getByRole("header", { name: "Visa A" })).toBeTruthy();
    expect(screen.getByText("conteúdo")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltar" })).toHaveStyle({ width: 44, height: 44 });
  });

  it("a seta fecha; com `aoVoltar` volta um passo e não fecha", async () => {
    const aoFechar = jest.fn();
    const aoVoltar = jest.fn();
    const { rerender } = await render(ecra({ aoFechar }));
    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
    await rerender(ecra({ aoFechar, aoVoltar, rotuloVoltar: "Voltar à conta" }));
    await fireEvent.press(screen.getByRole("button", { name: "Voltar à conta" }));
    expect(aoVoltar).toHaveBeenCalledTimes(1);
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("o escape do leitor de ecrã fecha, ou volta um passo, ou pergunta se há alterações", async () => {
    const aoFechar = jest.fn();
    const aoVoltar = jest.fn();
    const alerta = jest.spyOn(Alert, "alert").mockImplementation();
    const { rerender } = await render(ecra({ aoFechar }));
    const escapar = () => fireEvent(screen.getByTestId("ecra-sobreposto"), "accessibilityEscape");
    await escapar();
    expect(aoFechar).toHaveBeenCalledTimes(1);
    await rerender(ecra({ aoFechar, aoVoltar }));
    await escapar();
    expect(aoVoltar).toHaveBeenCalledTimes(1);
    await rerender(ecra({ aoFechar, temAlteracoes: true }));
    await escapar();
    expect(alerta).toHaveBeenCalledWith("Descartar alterações?", undefined, expect.any(Array));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("ao fechar fica à vista até a saída acabar e só então avisa, uma vez", async () => {
    jest.useFakeTimers();
    const aoFicarFechada = jest.fn();
    const { rerender } = await render(ecra({ aoFicarFechada }));
    await rerender(ecra({ aberta: false, aoFicarFechada }));
    expect(screen.getByText("conteúdo")).toBeTruthy();
    expect(aoFicarFechada).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(TEMPO_DA_SAIDA_MS));
    expect(screen.queryByText("conteúdo")).toBeNull();
    expect(aoFicarFechada).toHaveBeenCalledTimes(1);
  });

  it("voltar a abrir durante a saída cancela-a (sem avisar que fechou)", async () => {
    jest.useFakeTimers();
    const aoFicarFechada = jest.fn();
    const { rerender } = await render(ecra({ aoFicarFechada }));
    await rerender(ecra({ aberta: false, aoFicarFechada }));
    await rerender(ecra({ aoFicarFechada }));
    await act(async () => jest.advanceTimersByTime(TEMPO_DA_SAIDA_MS * 2));
    expect(screen.getByText("conteúdo")).toBeTruthy();
    expect(aoFicarFechada).not.toHaveBeenCalled();
  });

  it("entra em mola", async () => {
    movimento.molas = 0;
    await render(ecra());
    expect(movimento.molas).toBeGreaterThan(0);
  });

  it("com movimento reduzido só desvanece, sem mola", async () => {
    movimento.valor = true;
    movimento.molas = 0;
    movimento.duracoes.length = 0;
    await render(ecra());
    expect(movimento.molas).toBe(0);
    expect(movimento.duracoes).toContain(duracao.rapido);
  });

  it("com anfitrião desenha-se nele e sai com o componente", async () => {
    const { rerender } = await render(
      <>
        <AnfitriaoSobrepostos />
        {ecra()}
      </>,
    );
    expect(screen.getByText("conteúdo")).toBeTruthy();
    expect(screen.getAllByText("conteúdo")).toHaveLength(1);
    await rerender(<AnfitriaoSobrepostos />);
    expect(screen.queryByText("conteúdo")).toBeNull();
  });

  it("dois ecrãs sobrepostos: o conteúdo de cada um fica no seu", async () => {
    await render(
      <>
        <AnfitriaoSobrepostos />
        {ecra({ titulo: "Primeiro" })}
        {ecra({ titulo: "Segundo" })}
      </>,
    );
    expect(screen.getByRole("header", { name: "Primeiro" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Segundo" })).toBeTruthy();
  });
});

describe("EntradaEscalonada", () => {
  it("atrasa cada bloco pela sua posição", async () => {
    movimento.atrasos.length = 0;
    await render(
      <EntradaEscalonada indice={3}>
        <Text>bloco</Text>
      </EntradaEscalonada>,
    );
    expect(screen.getByText("bloco")).toBeTruthy();
    expect(movimento.atrasos).toContain(3 * duracao.escalonar);
  });

  it("com movimento reduzido aparece logo, sem atraso", async () => {
    movimento.valor = true;
    movimento.atrasos.length = 0;
    await render(
      <EntradaEscalonada indice={3}>
        <Text>bloco</Text>
      </EntradaEscalonada>,
    );
    expect(screen.getByText("bloco")).toBeTruthy();
    expect(movimento.atrasos).toEqual([]);
  });
});
