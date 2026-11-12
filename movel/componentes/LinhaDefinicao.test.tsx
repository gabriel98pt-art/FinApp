import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { Inbox } from "lucide-react-native";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import LinhaDefinicao from "./LinhaDefinicao";

describe("LinhaDefinicao", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  it("com letra muito grande o valor passa para baixo do título, à esquerda, sem teto de largura", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<LinhaDefinicao titulo="Veículo" valor="Elétrico" aoTocar={() => {}} />);
    const valor = screen.getByText("Elétrico");
    expect(valor).not.toHaveStyle({ textAlign: "right" });
    expect(valor).not.toHaveStyle({ maxWidth: "50%" });
  });

  it("com letra normal o valor fica à direita do título", async () => {
    await render(<LinhaDefinicao titulo="Veículo" valor="Elétrico" aoTocar={() => {}} />);
    expect(screen.getByText("Elétrico")).toHaveStyle({ textAlign: "right" });
  });

  it("tocável: um botão com «título, valor», que toca e mostra o valor", async () => {
    const aoTocar = jest.fn();
    await render(<LinhaDefinicao titulo="Veículo" valor="Elétrico" aoTocar={aoTocar} />);
    const linha = screen.getByRole("button", { name: "Veículo, Elétrico" });
    expect(screen.getByText("Elétrico")).toBeTruthy();
    await fireEvent.press(linha);
    expect(aoTocar).toHaveBeenCalledTimes(1);
  });

  it("a descrição vai para o nome acessível quando não há valor", async () => {
    await render(
      <LinhaDefinicao
        titulo="Caixa de saída"
        descricao="Tudo enviado"
        Icone={Inbox}
        aoTocar={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Caixa de saída, Tudo enviado" })).toBeTruthy();
    expect(screen.getByText("Tudo enviado")).toBeTruthy();
  });

  it("sem valor nem descrição o nome é só o título", async () => {
    await render(<LinhaDefinicao titulo="Backup" aoTocar={() => {}} />);
    expect(screen.getByRole("button", { name: "Backup" })).toBeTruthy();
  });

  it("tem pelo menos 44 de altura", async () => {
    await render(<LinhaDefinicao titulo="Backup" aoTocar={() => {}} />);
    const altura = screen.getByRole("button", { name: "Backup" }).props.style;
    const estilo = Array.isArray(altura) ? Object.assign({}, ...altura) : altura;
    expect(estilo.minHeight).toBeGreaterThanOrEqual(44);
  });

  it("o valor nunca é cortado: sem limite de linhas, parte-se em vez de reticências", async () => {
    await render(<LinhaDefinicao titulo="Veículo" valor="Híbrido" aoTocar={() => {}} />);
    const valor = screen.getByText("Híbrido");
    expect(valor.props.numberOfLines).toBeUndefined();
    const estilo = Array.isArray(valor.props.style)
      ? Object.assign({}, ...valor.props.style)
      : valor.props.style;
    expect(estilo.flexShrink).toBe(1);
    expect(estilo.textAlign).toBe("right");
  });

  it("desativada: continua à vista, diz que está desativada e não toca", async () => {
    const aoTocar = jest.fn();
    await render(
      <LinhaDefinicao titulo="Cor do Veículo" valor="Padrão" desativado aoTocar={aoTocar} />,
    );
    const linha = screen.getByRole("button", { name: "Cor do Veículo, Padrão" });
    expect(linha.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(linha);
    expect(aoTocar).not.toHaveBeenCalled();
  });

  it("com um controlo não é um botão: mostra o controlo à direita e o título", async () => {
    await render(<LinhaDefinicao titulo="Tema" controlo={<Text>escolha</Text>} />);
    expect(screen.getByText("Tema")).toBeTruthy();
    expect(screen.getByText("escolha")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
