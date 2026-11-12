import { Text } from "react-native";
import { Check } from "lucide-react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import ItemComMenu from "./ItemComMenu";

describe("ItemComMenu", () => {
  const montar = (
    extra?: Partial<
      Pick<
        React.ComponentProps<typeof ItemComMenu>,
        "valor" | "detalhe" | "extra" | "fio" | "acaoExtra"
      >
    >,
  ) => {
    const aoEditar = jest.fn();
    const aoExcluir = jest.fn();
    const ecra = render(
      <ItemComMenu
        nome="Renda"
        detalhe="Dia 1 · Casa"
        valor="€ 650,00"
        aoEditar={aoEditar}
        aoExcluir={aoExcluir}
        {...extra}
      />,
    );
    return { aoEditar, aoExcluir, ecra };
  };

  it("mostra nome, detalhe e valor; o nome acessível junta nome e valor", async () => {
    await montar().ecra;
    expect(screen.getByText("Renda")).toBeTruthy();
    expect(screen.getByText("Dia 1 · Casa")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Renda, € 650,00" })).toBeTruthy();
  });

  it("sem valor, o nome acessível é só o nome", async () => {
    await montar({ valor: undefined }).ecra;
    expect(screen.getByRole("button", { name: "Renda" })).toBeTruthy();
  });

  it("tocar na linha abre o menu Editar e Apagar", async () => {
    await montar().ecra;
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: /Renda/ }));
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
  });

  it("uma ação extra entra no menu ENTRE Editar e Apagar", async () => {
    const aoTocar = jest.fn();
    await montar({
      acaoExtra: { rotulo: "Registar receita", Icone: Check, aoTocar },
    }).ecra;
    await fireEvent.press(screen.getByRole("button", { name: /Renda/ }));
    // A ordem no menu: a posição de cada rótulo na árvore.
    const arvore = JSON.stringify(screen.toJSON());
    const [editar, extra, apagar] = ["Editar", "Registar receita", "Apagar"].map((t) =>
      arvore.indexOf(`"${t}"`),
    );
    expect(editar).toBeGreaterThan(-1);
    expect(extra).toBeGreaterThan(editar);
    expect(apagar).toBeGreaterThan(extra);
    expect(aoTocar).not.toHaveBeenCalled();
  });

  it("a linha tem pelo menos 44 de altura e aceita um detalhe com ícone", async () => {
    await montar({ detalhe: <Text>dia 5 com ícone</Text> }).ecra;
    expect(screen.getByRole("button", { name: /Renda/ })).toHaveStyle({ minHeight: 54 });
    expect(screen.getByText("dia 5 com ícone")).toBeTruthy();
  });

  it("o extra fica fora da área tocável da linha", async () => {
    await montar({ extra: <Text>Pago</Text> }).ecra;
    const linha = screen.getByRole("button", { name: /Renda/ });
    expect(linha).not.toHaveTextContent("Pago");
    expect(screen.getByText("Pago")).toBeTruthy();
  });

  it("o fio de cima só aparece quando pedido", async () => {
    await montar({ fio: true }).ecra;
    expect(screen.toJSON()).toMatchObject({ props: { style: { borderTopWidth: 1 } } });
    await montar().ecra;
    expect(screen.toJSON()).toMatchObject({ props: { style: { borderTopWidth: 0 } } });
  });
  it("nos tipos, ou os dois handlers ou somenteLeitura sem nenhum (o typecheck prova)", () => {
    const semExcluir = (
      // @ts-expect-error falta aoExcluir
      <ItemComMenu nome="x" detalhe="y" aoEditar={() => undefined} />
    );
    const leituraComHandler = (
      // @ts-expect-error uma linha só de leitura não tem handlers
      <ItemComMenu somenteLeitura nome="x" detalhe="y" aoEditar={() => undefined} />
    );
    expect([semExcluir, leituraComHandler]).toHaveLength(2);
  });

  describe("somenteLeitura (P8a)", () => {
    it("não é tocável, não abre menu e não deixa Editar nem Apagar", async () => {
      await render(
        <ItemComMenu somenteLeitura nome="Leasing" detalhe="Veículo · dia 10" valor="€ 250,00" />,
      );
      expect(screen.getByText("Leasing")).toBeTruthy();
      expect(screen.getByText("Veículo · dia 10")).toBeTruthy();
      expect(screen.getByText("€ 250,00")).toBeTruthy();
      expect(screen.queryByRole("button")).toBeNull();
      expect(screen.queryByText("Editar")).toBeNull();
    });

    it("o leitor de ecrã diz o rótulo pedido, ou o nome e o valor", async () => {
      await render(
        <ItemComMenu
          somenteLeitura
          nome="Leasing"
          detalhe="Veículo"
          valor="••••"
          rotuloLido="Leasing, Veículo, valor oculto, pago"
          extra={<Text>Pago</Text>}
        />,
      );
      expect(screen.getByLabelText("Leasing, Veículo, valor oculto, pago")).toBeTruthy();
      // O selo `extra` vê-se, ao lado da linha.
      expect(screen.getByText("Pago")).toBeTruthy();
      await render(<ItemComMenu somenteLeitura nome="Casa" detalhe="x" valor="€ 1,00" />);
      expect(screen.getByLabelText("Casa, € 1,00")).toBeTruthy();
    });

    it("mantém a altura mínima de 54 e o fio de cima", async () => {
      await render(<ItemComMenu somenteLeitura fio nome="A" detalhe="b" />);
      expect(screen.toJSON()).toMatchObject({
        props: { style: { minHeight: 54, borderTopWidth: 1 } },
      });
    });
  });
});

describe("ItemComMenu com letra muito grande (P13b)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  const selo = <Text>A pagar</Text>;
  const montar = () =>
    render(
      <ItemComMenu
        nome="Seguro do automóvel trimestral completo"
        detalhe="Veículo"
        valor="€ 1.234,56"
        extra={selo}
        aoEditar={() => {}}
        aoExcluir={() => {}}
      />,
    );
  // Text do nome > View do texto > Pressable (a linha) > contentor da linha e do selo.
  const contentor = () =>
    screen.getByText("Seguro do automóvel trimestral completo").parent?.parent?.parent;

  it("com letra normal o selo fica ao lado da linha, que ocupa o que sobra", async () => {
    await montar();
    expect(contentor()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    expect(screen.getByRole("button", { name: /^Seguro/ })).toHaveStyle({ flex: 1 });
  });

  it("com letra muito grande o selo passa para baixo da linha, com todo o texto no ecrã", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await montar();
    expect(contentor()).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
    expect(screen.getByRole("button", { name: /^Seguro/ })).toHaveStyle({ alignSelf: "stretch" });
    expect(screen.getByRole("button", { name: /^Seguro/ })).not.toHaveStyle({ flex: 1 });
    expect(screen.getByText("€ 1.234,56")).toBeTruthy();
    expect(screen.getByText("A pagar")).toBeTruthy();
  });

  it("só leitura: o mesmo contentor em coluna", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(
      <ItemComMenu somenteLeitura nome="Casa" detalhe="x" valor="€ 1,00" extra={selo} />,
    );
    expect(screen.toJSON()).toMatchObject({
      props: { style: { flexDirection: "column", alignItems: "flex-start" } },
    });
  });
});
