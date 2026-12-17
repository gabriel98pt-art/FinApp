import { Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Seletor, { OPCOES_PARA_FOLHA_GRANDE } from "./Seletor";
import { escuro } from "../tema";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota escuro (`escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota-escura" }));

const OPCOES = ["credit", "debit"];
const rotuloOpcao = (v: string) => (v === "credit" ? "Crédito" : "Conta");

describe("Seletor", () => {
  it("o gatilho diz de que campo é e qual o valor", async () => {
    await render(
      <Seletor
        rotulo="Tipo"
        valor="credit"
        opcoes={OPCOES}
        aoMudar={() => {}}
        rotuloOpcao={rotuloOpcao}
      />,
    );
    expect(screen.getByRole("button", { name: "Tipo, Crédito" })).toBeTruthy();
  });

  it("sem valor mostra «Escolher…» ou o rótulo de vazio", async () => {
    await render(<Seletor rotulo="Cartão" valor="" opcoes={OPCOES} aoMudar={() => {}} />);
    expect(screen.getByText("Escolher…")).toBeTruthy();
    await render(
      <Seletor rotulo="Cartão" valor="" opcoes={OPCOES} aoMudar={() => {}} rotuloVazio="Nenhum" />,
    );
    expect(screen.getByText("Nenhum")).toBeTruthy();
  });

  it("abre a lista, marca a opção atual e escolher chama aoMudar", async () => {
    const aoMudar = jest.fn();
    await render(
      <Seletor
        rotulo="Tipo"
        valor="credit"
        opcoes={OPCOES}
        aoMudar={aoMudar}
        rotuloOpcao={rotuloOpcao}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Tipo, Crédito" }));
    expect(screen.getByRole("header")).toHaveTextContent("Tipo");
    expect(screen.getAllByRole("button", { name: "Crédito" }).at(-1)).toBeSelected();
    await fireEvent.press(screen.getByRole("button", { name: "Conta" }));
    expect(aoMudar).toHaveBeenCalledWith("debit");
  });

  it("rotuloVazio acrescenta uma opção que limpa a escolha", async () => {
    const aoMudar = jest.fn();
    await render(
      <Seletor
        rotulo="Cartão"
        valor="credit"
        opcoes={OPCOES}
        aoMudar={aoMudar}
        rotuloVazio="Nenhum"
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Cartão, credit" }));
    await fireEvent.press(screen.getByRole("button", { name: "Nenhum" }));
    expect(aoMudar).toHaveBeenCalledWith("");
  });

  it("semEscolha diz o que falta sem acrescentar uma opção que limpe a escolha", async () => {
    const aoMudar = jest.fn();
    await render(
      <Seletor
        rotulo="Conta"
        valor=""
        opcoes={OPCOES}
        aoMudar={aoMudar}
        semEscolha="Escolher conta…"
      />,
    );
    expect(screen.getByText("Escolher conta…")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Conta, Escolher conta…" }));
    // Só as duas opções: nenhuma linha extra que devolva "".
    expect(screen.getAllByRole("button", { name: /^(credit|debit)$/ })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Escolher conta…" })).toBeNull();
  });

  it("sem opções mostra o aviso", async () => {
    await render(
      <Seletor rotulo="Cartão" valor="" opcoes={[]} aoMudar={() => {}} aviso="Nenhum cartão." />,
    );
    await fireEvent.press(screen.getByRole("button", { name: /Cartão/ }));
    expect(screen.getByText("Nenhum cartão.")).toBeTruthy();
  });

  it("desativado não abre", async () => {
    await render(
      <Seletor rotulo="Tipo" valor="credit" opcoes={OPCOES} aoMudar={() => {}} desativado />,
    );
    const gatilho = screen.getByRole("button", { name: /Tipo/ });
    expect(gatilho).toBeDisabled();
    await fireEvent.press(gatilho);
    expect(screen.queryByRole("header")).toBeNull();
  });

  it("desenha o ícone de cada opção quando há renderIcone", async () => {
    await render(
      <Seletor
        rotulo="Tipo"
        valor="credit"
        opcoes={OPCOES}
        aoMudar={() => {}}
        renderIcone={(v) => <Text>{`ícone ${v}`}</Text>}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: /Tipo/ }));
    expect(screen.getByText("ícone debit")).toBeTruthy();
  });

  it("as opções e o gatilho têm pelo menos 44 de alto (36 no compacto, com margem de toque)", async () => {
    await render(<Seletor rotulo="Tipo" valor="credit" opcoes={OPCOES} aoMudar={() => {}} />);
    expect(screen.getByRole("button", { name: /Tipo/ })).toHaveStyle({ minHeight: 44 });
    await render(
      <Seletor rotulo="Tipo" valor="credit" opcoes={OPCOES} aoMudar={() => {}} variante="inline" />,
    );
    const compacto = screen.getByRole("button", { name: /Tipo/ });
    expect(compacto).toHaveStyle({ minHeight: 36 });
    expect(compacto.props.hitSlop).toEqual({ top: 4, bottom: 4 });
  });

  it("variante «linha» mostra rótulo curto à esquerda mas preserva o nome acessível completo", async () => {
    await render(
      <Seletor
        variante="linha"
        rotulo="Conta/cartão (opcional; se for crédito, entra na fatura)"
        rotuloVisivel="Conta/cartão"
        valor="credit"
        opcoes={OPCOES}
        rotuloOpcao={rotuloOpcao}
        aoMudar={() => {}}
      />,
    );
    expect(screen.getByText("Conta/cartão")).toBeTruthy();
    const gatilho = screen.getByRole("button", {
      name: "Conta/cartão (opcional; se for crédito, entra na fatura), Crédito",
    });
    expect(gatilho).toHaveStyle({ minHeight: 44 });
  });

  it("campo inválido não usa vermelho (só para apagar): avisa o leitor de ecrã", async () => {
    await render(<Seletor rotulo="Tipo" valor="" opcoes={OPCOES} aoMudar={() => {}} invalido />);
    const gatilho = screen.getByRole("button", { name: /Tipo/ });
    expect(gatilho).toHaveStyle({ borderColor: escuro.contorno });
    expect(gatilho.props.accessibilityHint).toBe("Escolha uma opção");
  });

  it("uma lista longa continua toda acessível (folha grande, que rola)", async () => {
    const muitas = Array.from(
      { length: OPCOES_PARA_FOLHA_GRANDE + 4 },
      (_, i) => `Cartão ${i + 1}`,
    );
    await render(<Seletor rotulo="Cartão" valor="" opcoes={muitas} aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: /Cartão/ }));
    expect(screen.getAllByRole("button", { name: /^Cartão \d+$/ })).toHaveLength(muitas.length);
  });
});
