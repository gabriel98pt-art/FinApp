import { useState } from "react";
import { Pressable } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import type { ResultadoRegisto } from "../registo/registarLancamento";
import FolhaRenomear from "./FolhaRenomear";

// A folha nativa é do sistema: aqui mostra o conteúdo quando aberta.
jest.mock("./BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("../ecras/folhaDeTeste").default,
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: {} }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));

const AVISO = "Os abastecimentos já registados passam a mostrar o nome novo.";

/** Uma folha com o botão que a abre, como o ecrã que a usa. */
function Caso({
  aoConfirmar,
}: {
  aoConfirmar: (
    uid: string,
    antigo: string,
    novo: string,
    avisar: (m: string) => void,
  ) => Promise<ResultadoRegisto>;
}) {
  const [nome, setNome] = useState<string | null>(null);
  return (
    <>
      <FolhaRenomear
        aberta={nome !== null}
        nomeAtual={nome}
        aviso={AVISO}
        aoFechar={() => setNome(null)}
        aoConfirmar={aoConfirmar}
      />
      {/* Abrir de fora: o ecrã põe o nome a renomear. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="abrir"
        onPress={() => setNome("Hub Norte")}
      />
    </>
  );
}

beforeEach(() => {
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("FolhaRenomear", () => {
  it("abre com o nome atual escrito, o aviso e um só primário «Renomear»", async () => {
    await render(<Caso aoConfirmar={jest.fn()} />);
    await fireEvent.press(screen.getByRole("button", { name: "abrir" }));
    expect(screen.getByRole("header", { name: "Renomear Hub Norte" })).toBeTruthy();
    expect(screen.getByLabelText("Nome novo").props.value).toBe("Hub Norte");
    expect(screen.getByLabelText("Nome novo").props.maxLength).toBe(60);
    expect(screen.getByText(AVISO)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Renomear" })).toHaveLength(1);
    // O primário é o grande, a toda a largura (52 de altura), como nas outras folhas.
    expect(screen.getByRole("button", { name: "Renomear" })).toHaveStyle({
      minHeight: 52,
      alignSelf: "stretch",
    });
  });

  it("confirma com o uid, o nome antigo e o novo; o aviso de sucesso fecha a folha", async () => {
    const aoConfirmar = jest.fn(
      async (_u: string, _a: string, novo: string, avisar: (m: string) => void) => {
        avisar(`Agora chama-se ${novo}`);
        return { estado: "pedido" } as const;
      },
    );
    await render(<Caso aoConfirmar={aoConfirmar} />);
    await fireEvent.press(screen.getByRole("button", { name: "abrir" }));
    await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Hub Sul");
    await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
    await waitFor(() =>
      expect(aoConfirmar).toHaveBeenCalledWith("A", "Hub Norte", "Hub Sul", expect.any(Function)),
    );
    await waitFor(() => expect(screen.queryByLabelText("Folha Renomear Hub Norte")).toBeNull());
  });

  it("uma recusa deixa a folha aberta com a frase e deixa repetir", async () => {
    const aoConfirmar = jest
      .fn<Promise<ResultadoRegisto>, [string, string, string, (m: string) => void]>()
      .mockResolvedValueOnce({ estado: "invalido", erro: "Já existe um item com esse nome." })
      .mockResolvedValueOnce({ estado: "pedido" });
    await render(<Caso aoConfirmar={aoConfirmar} />);
    await fireEvent.press(screen.getByRole("button", { name: "abrir" }));
    await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByText("Já existe um item com esse nome.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
    await waitFor(() => expect(aoConfirmar).toHaveBeenCalledTimes(2));
  });

  it("dois toques seguidos pedem uma só vez", async () => {
    let responder: (r: ResultadoRegisto) => void = () => {};
    const aoConfirmar = jest.fn(() => new Promise<ResultadoRegisto>((r) => (responder = r)));
    await render(<Caso aoConfirmar={aoConfirmar} />);
    await fireEvent.press(screen.getByRole("button", { name: "abrir" }));
    const botao = screen.getByRole("button", { name: "Renomear" });
    await fireEvent.press(botao);
    await fireEvent.press(botao);
    expect(aoConfirmar).toHaveBeenCalledTimes(1);
    await act(async () => responder({ estado: "pedido" }));
  });
});
