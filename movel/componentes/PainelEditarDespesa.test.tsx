import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import { confirmarAcao } from "./ConfirmarAcao";
import PainelEditarDespesa from "./PainelEditarDespesa";
import { AnfitriaoPaineis } from "./PainelFlutuante";
import {
  apagarLancamento,
  atualizarLancamento,
  trocarLadoLancamento,
} from "../registo/registarLancamento";

jest.mock("./ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));
jest.mock("./vibrar", () => ({ vibrarSucesso: jest.fn(), vibrarLeve: jest.fn() }));
jest.mock("../registo/registarLancamento", () => ({
  MSG_SEM_SESSAO: "Sem sessão",
  atualizarLancamento: jest.fn(async (_uid, _ed, _en, avisar) => {
    avisar?.("Alterações guardadas");
    return { estado: "pedido" as const };
  }),
  trocarLadoLancamento: jest.fn(async (_uid, _ed, _en, _desp, avisar) => {
    avisar?.("Virou receita");
    return { estado: "pedido" as const };
  }),
  apagarLancamento: jest.fn(async () => ({ estado: "pedido" as const })),
}));

const DESPESA = {
  id: "d1",
  descricao: "Supermercado",
  valor: 5180,
  data: "2026-07-10",
  categoria: "Alimentação",
  contaCartao: "Visa",
};

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "u1", email: null } });
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
  useDespesasStore.setState({ itens: [DESPESA], carregado: true });
});

async function montar(aoFechar = jest.fn()) {
  await render(
    <View>
      <PainelEditarDespesa aberta despesaId="d1" aoFechar={aoFechar} />
      <AnfitriaoPaineis />
    </View>,
  );
  return aoFechar;
}

describe("PainelEditarDespesa", () => {
  it("abre com os campos da despesa, troca categoria num passo do mesmo cartão e guarda", async () => {
    const aoFechar = await montar();
    expect(screen.getByRole("header", { name: "Editar lançamento" })).toBeTruthy();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Supermercado");

    await fireEvent.press(screen.getByRole("button", { name: "Categoria, Alimentação" }));
    expect(screen.getByRole("header", { name: "Categoria" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Lazer" }));

    expect(screen.getByRole("header", { name: "Editar lançamento" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Categoria, Lazer" })).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    });
    expect(atualizarLancamento).toHaveBeenCalledWith(
      "u1",
      DESPESA,
      expect.objectContaining({ tipo: "despesa", etiqueta: "Lazer", conta: "Visa" }),
      expect.any(Function),
    );
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("permite virar receita quando lançada do lado errado e grava por trocarLadoLancamento", async () => {
    await montar();
    await fireEvent.press(screen.getByRole("button", { name: "Virar receita" }));
    expect(screen.getByRole("header", { name: "Virar receita" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Fonte, Escolher…" }));
    await fireEvent.press(screen.getByRole("button", { name: "Extra" }));
    expect(screen.getByRole("button", { name: "Fonte, Extra" })).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    });
    expect(trocarLadoLancamento).toHaveBeenCalledWith(
      "u1",
      DESPESA,
      expect.objectContaining({ tipo: "receita", etiqueta: "Extra" }),
      [DESPESA],
      expect.any(Function),
    );
  });

  it("o botão pequeno de lixeira pede confirmação e só apaga se confirmada", async () => {
    (confirmarAcao as jest.Mock).mockResolvedValueOnce(false);
    const aoFechar = await montar();

    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    });
    expect(confirmarAcao).toHaveBeenCalledWith("Apagar Supermercado?");
    expect(apagarLancamento).not.toHaveBeenCalled();
    expect(aoFechar).not.toHaveBeenCalled();

    (confirmarAcao as jest.Mock).mockResolvedValueOnce(true);
    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    });
    expect(apagarLancamento).toHaveBeenCalledWith("u1", "despesa", "d1");
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});
