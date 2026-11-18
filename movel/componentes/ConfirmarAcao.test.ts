import { Alert, type AlertButton } from "react-native";
import { fraseComDado, useIdiomaStore } from "../idioma/idioma";
import { confirmarAcao } from "./ConfirmarAcao";

/** Os botões e as opções do último alerta pedido. */
function ultimoAlerta(espia: jest.SpyInstance) {
  const [titulo, mensagem, botoes, opcoes] = espia.mock.calls.at(-1) as [
    string,
    string | undefined,
    AlertButton[],
    { onDismiss?: () => void },
  ];
  return { titulo, mensagem, botoes, opcoes };
}

describe("confirmarAcao", () => {
  let espia: jest.SpyInstance;
  beforeEach(() => {
    espia = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });
  afterEach(() => espia.mockRestore());

  it("a 1.ª linha é o título e o resto a explicação", () => {
    void confirmarAcao("Apagar este lançamento?\nNão dá para desfazer.\nTem a certeza.");
    const a = ultimoAlerta(espia);
    expect(a.titulo).toBe("Apagar este lançamento?");
    expect(a.mensagem).toBe("Não dá para desfazer.\nTem a certeza.");
  });

  it("sem explicação não há mensagem", () => {
    void confirmarAcao("Pagar a fatura?", { verbo: "Pagar" });
    expect(ultimoAlerta(espia).mensagem).toBeUndefined();
  });

  it("por omissão o botão é «Apagar», vermelho (destrutivo), e confirmar resolve true", async () => {
    const resposta = confirmarAcao("Apagar?");
    const { botoes } = ultimoAlerta(espia);
    expect(botoes.map((b) => b.text)).toEqual(["Cancelar", "Apagar"]);
    expect(botoes[1].style).toBe("destructive");
    botoes[1].onPress?.();
    await expect(resposta).resolves.toBe(true);
  });

  it("sem perigo o botão que aceita não é vermelho", () => {
    void confirmarAcao("Pagar?", { verbo: "Pagar" });
    const { botoes } = ultimoAlerta(espia);
    expect(botoes[1]).toMatchObject({ text: "Pagar", style: "default" });
  });

  it("cancelar resolve false", async () => {
    const resposta = confirmarAcao("Apagar?");
    const { botoes } = ultimoAlerta(espia);
    expect(botoes[0].style).toBe("cancel");
    botoes[0].onPress?.();
    await expect(resposta).resolves.toBe(false);
  });

  it("tocar fora do alerta resolve false", async () => {
    const resposta = confirmarAcao("Apagar?");
    ultimoAlerta(espia).opcoes.onDismiss?.();
    await expect(resposta).resolves.toBe(false);
  });

  it("PT-BR: a parte fixa adapta-se, o dado da pessoa fica intacto, título e botões adaptam-se", () => {
    useIdiomaStore.getState().definirIdioma("pt-BR");
    try {
      void confirmarAcao(fraseComDado("Guardar {}?\nGuardar o resto.", "Guardar gasóleo"), {
        verbo: "Guardar",
      });
      const a = ultimoAlerta(espia);
      expect(a.titulo).toContain("Guardar gasóleo");
      expect(a.mensagem).toBe("Salvar o resto.");
      expect(a.botoes.map((b) => b.text)).toEqual(["Cancelar", "Salvar"]);
    } finally {
      useIdiomaStore.getState().definirIdioma("automatico");
    }
  });
});
