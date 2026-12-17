import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import { confirmarAcao } from "./ConfirmarAcao";
import PainelEditarReceita from "./PainelEditarReceita";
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
    avisar?.("Virou despesa");
    return { estado: "pedido" as const };
  }),
  apagarLancamento: jest.fn(async () => ({ estado: "pedido" as const })),
}));

const RECEITA = {
  id: "r1",
  descricao: "Salário",
  valor: 250000,
  data: "2026-07-01",
  fonte: "Salário",
  conta: "Conta",
};

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "u1", email: null } });
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
  useReceitasStore.setState({ itens: [RECEITA], carregado: true });
  useDespesasStore.setState({ itens: [], carregado: true });
});

async function montar(aoFechar = jest.fn()) {
  await render(
    <View>
      <PainelEditarReceita aberta receitaId="r1" aoFechar={aoFechar} />
      <AnfitriaoPaineis />
    </View>,
  );
  return aoFechar;
}

describe("PainelEditarReceita", () => {
  it("abre com os campos da receita, troca fonte e conta nos passos internos e guarda", async () => {
    const aoFechar = await montar();
    expect(screen.getByRole("header", { name: "Editar receita" })).toBeTruthy();
    expect(screen.getByLabelText("Descrição")).toHaveDisplayValue("Salário");

    await fireEvent.press(screen.getByRole("button", { name: "Fonte, Salário" }));
    expect(screen.getByRole("header", { name: "Fonte" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Extra" }));

    expect(screen.getByRole("header", { name: "Editar receita" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fonte, Extra" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Conta, Conta" }));
    expect(screen.getByRole("header", { name: "Conta" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Visa · crédito" }));
    expect(screen.getByRole("button", { name: "Conta, Visa · crédito" })).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    });
    expect(atualizarLancamento).toHaveBeenCalledWith(
      "u1",
      RECEITA,
      expect.objectContaining({ tipo: "receita", etiqueta: "Extra", conta: "Visa" }),
      expect.any(Function),
    );
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("permite virar despesa quando lançada do lado errado e grava por trocarLadoLancamento", async () => {
    await montar();
    await fireEvent.press(screen.getByRole("button", { name: "Virar despesa" }));
    expect(screen.getByRole("header", { name: "Virar despesa" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Categoria, Alimentação" }));
    await fireEvent.press(screen.getByRole("button", { name: "Lazer" }));
    expect(screen.getByRole("button", { name: "Categoria, Lazer" })).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    });
    expect(trocarLadoLancamento).toHaveBeenCalledWith(
      "u1",
      RECEITA,
      expect.objectContaining({ tipo: "despesa", etiqueta: "Lazer" }),
      [],
      expect.any(Function),
    );
  });

  it("o botão pequeno de lixeira pede confirmação e só apaga se confirmada", async () => {
    (confirmarAcao as jest.Mock).mockResolvedValueOnce(false);
    const aoFechar = await montar();

    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Apagar receita" }));
    });
    expect(confirmarAcao).toHaveBeenCalledWith("Apagar Salário?");
    expect(apagarLancamento).not.toHaveBeenCalled();
    expect(aoFechar).not.toHaveBeenCalled();

    (confirmarAcao as jest.Mock).mockResolvedValueOnce(true);
    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Apagar receita" }));
    });
    expect(apagarLancamento).toHaveBeenCalledWith("u1", "receita", "r1");
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});
