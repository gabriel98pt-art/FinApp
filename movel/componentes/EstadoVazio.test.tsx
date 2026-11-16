import { render, screen } from "@testing-library/react-native";
import { Receipt } from "lucide-react-native";
import Botao from "./Botao";
import EstadoVazio from "./EstadoVazio";

describe("EstadoVazio", () => {
  it("mostra a mensagem como cabeçalho e a linha de apoio", async () => {
    await render(<EstadoVazio Icone={Receipt} mensagem="Nenhuma despesa" sub="Registe uma." />);
    expect(screen.getByRole("header")).toHaveTextContent("Nenhuma despesa");
    expect(screen.getByText("Registe uma.")).toBeTruthy();
  });

  it("sem sub nem ação mostra só a mensagem", async () => {
    await render(<EstadoVazio Icone={Receipt} mensagem="Nenhuma despesa" />);
    expect(screen.queryByText("Registe uma.")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("em quadro leva o fundo de vidro; sem ele não leva cartão", async () => {
    await render(<EstadoVazio Icone={Receipt} mensagem="Nenhuma despesa" emQuadro />);
    expect(screen.getByTestId("estado-vazio")).toHaveStyle({ borderWidth: 1 });
    await screen.unmount();
    await render(<EstadoVazio Icone={Receipt} mensagem="Nenhuma despesa" />);
    expect(screen.getByTestId("estado-vazio")).not.toHaveStyle({ borderWidth: 1 });
  });

  it("mostra a ação por baixo", async () => {
    await render(
      <EstadoVazio
        Icone={Receipt}
        mensagem="Nenhuma despesa"
        acao={<Botao variante="secundario">Registar</Botao>}
      />,
    );
    expect(screen.getByRole("button", { name: "Registar" })).toBeTruthy();
  });

  it("o ícone é decorativo: escondido do leitor de ecrã", async () => {
    await render(<EstadoVazio Icone={Receipt} mensagem="Nenhuma despesa" />);
    expect(screen.getAllByRole("header")).toHaveLength(1);
  });
});
