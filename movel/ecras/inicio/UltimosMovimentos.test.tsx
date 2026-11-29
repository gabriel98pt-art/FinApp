// Início › Últimos movimentos: tocar numa fixa, parcela, transferência, abastecimento ou despesa do
// veículo leva ao ecrã onde se gere, na aba certa, como a web (`TELA_DO_TIPO`).
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { Transacao } from "@partilhado/utils/lancamentos/transacoes";
import { irPara } from "../../navegacao/irPara";
import UltimosMovimentos from "./UltimosMovimentos";

jest.mock("../../navegacao/irPara", () => ({ irPara: jest.fn() }));

const mov = (origem: Transacao["origem"], titulo: string): Transacao => ({
  chave: `${origem}-1`,
  refId: "1",
  ordemId: "1",
  origem,
  data: "2026-07-10",
  titulo,
  valor: 1000,
  entrada: false,
});

beforeEach(() => jest.clearAllMocks());

describe("Últimos movimentos: cada tipo sem editor abre o seu ecrã", () => {
  it.each([
    ["fixa", "despesas", "fixas"],
    ["parcela", "cartoes", "parcelas"],
    ["transferencia", "cartoes", "transacoes"],
    ["carga", "veiculo", "cargas"],
    ["despesaVeiculo", "veiculo", "despesas"],
  ] as const)("%s vai para %s, aba %s", async (origem, rota, aba) => {
    await render(
      <UltimosMovimentos
        movimentos={[mov(origem, "Movimento")]}
        moeda="EUR"
        discreto={false}
        aoVerTodos={() => {}}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: /^Movimento, / }));
    expect(irPara).toHaveBeenCalledWith(rota, { aba, pedido: expect.any(String) });
  });
});
