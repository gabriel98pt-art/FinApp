import { fireEvent, render, screen } from "@testing-library/react-native";
import { cfgImportacao } from "@partilhado/testes/casosImportacaoEscrita";
import AcoesEmMassa from "./AcoesEmMassa";
import { opcaoDeConta } from "../prova/opcaoDeConta";

jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const props = () => ({
  cfg: cfgImportacao(),
  contaEmMassa: "",
  aoAceitarAutoClassificadas: jest.fn(),
  aoMarcarTodas: jest.fn(),
  aoMarcarContaParaTodas: jest.fn(),
});

describe("AcoesEmMassa", () => {
  it("os botões e a conta de todas, com os textos da web", async () => {
    const p = props();
    await render(<AcoesEmMassa {...p} />);
    await fireEvent.press(screen.getByRole("button", { name: "Aceitar auto-classificadas" }));
    await fireEvent.press(screen.getByRole("button", { name: "Marcar tudo p/ importar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Marcar tudo p/ pular" }));
    expect(p.aoAceitarAutoClassificadas).toHaveBeenCalledTimes(1);
    expect(p.aoMarcarTodas.mock.calls).toEqual([["import"], ["skip"]]);
    await fireEvent.press(
      screen.getByRole("button", { name: "Conta de todas as linhas, Conta de todas…" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta("Conta D") }));
    expect(p.aoMarcarContaParaTodas).toHaveBeenCalledWith("Conta D");
  });

  it("sem contas guardadas a folha diz onde se criam", async () => {
    await render(<AcoesEmMassa {...props()} cfg={cfgImportacao({ contasCartoes: [] })} />);
    await fireEvent.press(
      screen.getByRole("button", { name: "Conta de todas as linhas, Conta de todas…" }),
    );
    expect(screen.getByText("Nenhuma conta guardada. As contas vêm de Definições.")).toBeTruthy();
  });

  it("mostra a conta escolhida pelo nome atual", async () => {
    await render(<AcoesEmMassa {...props()} contaEmMassa="Visa A" />);
    expect(
      screen.getByRole("button", { name: "Conta de todas as linhas, Visa A · crédito" }),
    ).toBeTruthy();
  });
});
