import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraPlaneamento from "./EcraPlaneamento";

jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({
      aberta,
      titulo,
      children,
    }: {
      aberta: boolean;
      titulo: string;
      children: unknown;
    }) =>
      aberta ? (
        <View testID="folha">
          <Text accessibilityRole="header">{titulo}</Text>
          {children as never}
        </View>
      ) : null,
  };
});

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => carregarContaExemplo());

describe("EcraPlaneamento", () => {
  it("tem as três abas da web e abre no Calendário, que é o que existe nesta fase", async () => {
    await render(<EcraPlaneamento />);
    expect(screen.getAllByRole("tab").map((t) => t.props.accessibilityLabel)).toEqual([
      "Orçamento",
      "Metas",
      "Calendário",
    ]);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Calendário",
    );
    expect(screen.getByText("Próximos 7 dias")).toBeTruthy();
  });

  it("Orçamento e Metas dizem que chegam numa próxima fase, sem inventar nada", async () => {
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText("Orçamento"));
    expect(screen.getByText("Em breve")).toBeTruthy();
    expect(screen.queryByText("Próximos 7 dias")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Metas"));
    expect(screen.getByText(/As metas chega/)).toBeTruthy();
  });
});

describe("Calendário", () => {
  it("a grelha tem os dias do mês (e os vizinhos), com hoje assinalado", async () => {
    await render(<EcraPlaneamento />);
    // Julho de 2026 começa a uma quarta; com a semana a começar à segunda há 5 semanas de 7 dias.
    expect(screen.getAllByLabelText(/^Dia \d+/)).toHaveLength(35);
    expect(screen.getAllByLabelText(/de outro mês/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/^Dia 15, hoje/)).toBeTruthy();
  });

  it("tocar num dia abre o que lá há, sem botões para registar ou apagar", async () => {
    await render(<EcraPlaneamento />);
    expect(screen.queryByTestId("folha")).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Dia 17/));
    const folha = within(screen.getByTestId("folha"));
    expect(folha.getByText("17/07")).toBeTruthy();
    expect(folha.getByLabelText("Dentista, € 60,00")).toBeTruthy();
    expect(screen.queryByLabelText("Apagar evento")).toBeNull();
    expect(screen.queryByText(/Registar evento/)).toBeNull();
  });

  it("um dia sem nada diz que não há eventos", async () => {
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText(/^Dia 1$/));
    expect(screen.getByText("Nenhum evento neste dia.")).toBeTruthy();
  });

  it("mudar de mês fecha o detalhe do dia", async () => {
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText(/^Dia 17/));
    expect(screen.getByTestId("folha")).toBeTruthy();
    await act(async () => useMesVisivelStore.setState({ mes: "2026-08" }));
    expect(screen.queryByTestId("folha")).toBeNull();
  });

  it("lista os próximos 7 dias com a data e o valor", async () => {
    await render(<EcraPlaneamento />);
    expect(screen.getByLabelText(/^Dentista, 17\/07/)).toBeTruthy();
  });

  it("sem eventos nenhuns convida a registar", async () => {
    useEventosStore.setState({ itens: [] });
    await render(<EcraPlaneamento />);
    expect(screen.getByText("Ainda não há eventos")).toBeTruthy();
  });

  it("com a sincronização caída avisa que o calendário pode estar incompleto", async () => {
    useEventosStore.setState({ erro: true });
    await render(<EcraPlaneamento />);
    expect(screen.getByText(/O calendário pode estar incompleto/)).toBeTruthy();
    expect(screen.queryByText("Ainda não há eventos")).toBeNull();
  });
});
