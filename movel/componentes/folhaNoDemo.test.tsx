// Modo demo, de ponta a ponta numa folha: tocar no botão grava pelo `gravar` (o banco nunca responde)
// e a folha fecha com o aviso do demo, em vez de ficar a carregar sem fim.
import { useState } from "react";
import { Pressable } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { gravar, MSG_DEMO } from "../registo/registarLancamento";
import FolhaRenomear from "./FolhaRenomear";

jest.mock("./BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("../ecras/folhaDeTeste").default,
}));
jest.mock("./EcraSobreposto", () => ({
  __esModule: true,
  default: jest.requireActual("../ecras/folhaDeTeste").default,
}));
jest.mock("./PainelFlutuante", () => ({
  __esModule: true,
  default: jest.requireActual("../ecras/folhaDeTeste").default,
}));
jest.mock("../sessao/modoDemo", () => ({ demoLigado: () => true }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: {} }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));

function Caso() {
  const [nome, setNome] = useState<string | null>(null);
  return (
    <>
      <FolhaRenomear
        aberta={nome !== null}
        nomeAtual={nome}
        aviso="Aviso"
        aoFechar={() => setNome(null)}
        aoConfirmar={(uid, _a, novo, avisar) =>
          gravar(uid, () => new Promise<void>(() => {}), `Agora chama-se ${novo}`, avisar, "Erro")
        }
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="abrir"
        onPress={() => setNome("Lazer")}
      />
    </>
  );
}

it("no demo a folha fecha com o aviso do demo e volta a deixar gravar ao reabrir", async () => {
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "demo", email: null } });
  await render(<Caso />);
  await fireEvent.press(screen.getByRole("button", { name: "abrir" }));
  await fireEvent.changeText(screen.getByLabelText("Nome novo"), "Lazer e cultura");
  await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
  await waitFor(() => expect(screen.queryByLabelText("Folha Renomear Lazer")).toBeNull());
  expect(mostrarToast).toHaveBeenCalledWith(MSG_DEMO);
  // Reabrir: o botão não fica desligado.
  await fireEvent.press(screen.getByRole("button", { name: "abrir" }));
  expect(screen.getByRole("button", { name: "Renomear" })).toBeEnabled();
});
