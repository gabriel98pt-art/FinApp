import { act, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { useToastStore } from "@partilhado/stores/toastStore";
import Botao from "../componentes/Botao";
import CampoTexto from "../componentes/CampoTexto";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import LinhaDefinicao from "../componentes/LinhaDefinicao";
import Seletor from "../componentes/Seletor";
import Toast from "../componentes/Toast";
import { adaptarAoIdioma, useIdiomaStore } from "./idioma";

const definir = (p: "pt-PT" | "pt-BR") => useIdiomaStore.setState({ preferencia: p });
afterEach(() => definir("pt-PT"));

describe("pontos de saída com PT-BR", () => {
  it("Botao, LinhaDefinicao e CampoTexto adaptam os textos e os nomes acessíveis", async () => {
    definir("pt-BR");
    await render(
      <>
        <Botao variante="primario" aoTocar={() => {}}>
          Guardar
        </Botao>
        <LinhaDefinicao titulo="Registo rápido" valor="3 ficheiros" aoTocar={() => {}} />
        <CampoTexto rotulo="Nome do ficheiro" placeholder="Escolha o ecrã" value="Registo civil" />
      </>,
    );
    expect(screen.getByText("Salvar")).toBeTruthy();
    expect(screen.getByLabelText("Registro rápido, 3 arquivos")).toBeTruthy();
    expect(screen.getByLabelText("Nome do arquivo")).toBeTruthy();
    expect(screen.getByPlaceholderText("Escolha a tela")).toBeTruthy();
    // O valor escrito é dado da pessoa.
    expect(screen.getByDisplayValue("Registo civil")).toBeTruthy();
  });

  it("Seletor adapta o rótulo mas não as opções (dados da pessoa)", async () => {
    definir("pt-BR");
    await render(
      <Seletor rotulo="Ficheiro" valor="Registo" opcoes={["Registo"]} aoMudar={() => {}} />,
    );
    expect(screen.getByLabelText("Arquivo, Registo")).toBeTruthy();
  });

  it("com PT-PT tudo fica como estava", async () => {
    await render(
      <>
        <Botao variante="primario">Guardar</Botao>
        <LinhaDefinicao titulo="Registo rápido" aoTocar={() => {}} />
      </>,
    );
    expect(screen.getByText("Guardar")).toBeTruthy();
    expect(screen.getByLabelText("Registo rápido")).toBeTruthy();
  });

  it("Toast e alertas adaptam", async () => {
    definir("pt-BR");
    await render(<Toast />);
    await act(async () => useToastStore.setState({ mensagem: "Ficheiro guardado", visivel: true }));
    expect(screen.getByText("Arquivo salvo")).toBeTruthy();

    const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    void confirmarAcao(adaptarAoIdioma("Apagar o registo?\nO ficheiro fica no ecrã"), {
      verbo: "Guardar",
      perigo: false,
    });
    expect(alerta).toHaveBeenCalledWith(
      "Apagar o registro?",
      "O arquivo fica na tela",
      expect.arrayContaining([expect.objectContaining({ text: "Salvar" })]),
      expect.anything(),
    );
    alerta.mockRestore();
  });
});
