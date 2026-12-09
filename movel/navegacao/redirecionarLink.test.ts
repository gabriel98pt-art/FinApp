import { MSG_FICHEIRO_RECUSADO, redirecionarLink } from "./redirecionarLink";
import { useToastStore } from "@partilhado/stores/toastStore";
import { usePedidoRegistoStore } from "./pedidoRegisto";
import { useFicheiroRecebidoStore } from "./ficheiroRecebido";

jest.mock("expo-file-system", () => ({
  Paths: { document: { uri: "file:///var/app/Documents/" } },
  File: class {
    delete() {}
  },
}));
import * as modoDemo from "../sessao/modoDemo";

beforeEach(() => {
  usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 });
  useFicheiroRecebidoStore.setState({ ficheiro: null, recebidoEm: 0 });
  useToastStore.setState({ mensagem: "", visivel: false });
});
const recebido = () => useFicheiroRecebidoStore.getState().ficheiro;
const pendente = () => usePedidoRegistoStore.getState().pedido;

describe("redirecionarLink (o que o expo-router chama com cada URL)", () => {
  it("ficheiro na Inbox: guarda-o e vai ao Importar, a frio e a quente", () => {
    const path = "file:///var/app/Documents/Inbox/extrato%20maio.csv";
    for (const initial of [true, false]) {
      useFicheiroRecebidoStore.setState({ ficheiro: null });
      expect(redirecionarLink({ path, initial })).toBe("/importar");
      expect(recebido()).toEqual({ uri: path, name: "extrato maio.csv", pasta: "Documents/Inbox" });
    }
    expect(pendente()).toBeNull();
    expect(useToastStore.getState().visivel).toBe(false);
  });

  it("ficheiro em tmp/<id>-Inbox (Partilhar a partir de outra app): aceite", () => {
    const path = "file:///private/var/app/tmp/com.x.finapp-Inbox/account-statement_2026.csv";
    expect(redirecionarLink({ path, initial: false })).toBe("/importar");
    expect(recebido()?.pasta).toBe("tmp/Inbox");
  });

  it("file:// fora da Inbox: nunca segue para o router (raiz a frio, nada a quente)", () => {
    const path = "file:///var/app/Documents/outro.json";
    expect(redirecionarLink({ path, initial: true })).toBe("/");
    expect(redirecionarLink({ path, initial: false })).toBeNull();
    expect(recebido()).toBeNull();
    // Em vez de silêncio, avisa.
    expect(useToastStore.getState()).toMatchObject({
      mensagem: MSG_FICHEIRO_RECUSADO,
      visivel: true,
    });
  });

  it("link do registo: guarda o pedido; com a app aberta não navega, no arranque vai à raiz", () => {
    expect(
      redirecionarLink({ path: "finapp://registo/despesa?valor=3", initial: false }),
    ).toBeNull();
    expect(pendente()).toEqual({ tipo: "despesa", valor: 300 });
    usePedidoRegistoStore.setState({ pedido: null });
    expect(redirecionarLink({ path: "finapp://registo/receita", initial: true })).toBe("/");
    expect(pendente()).toEqual({ tipo: "receita" });
  });

  it("tipo desconhecido: não guarda nada e não navega (no arranque, raiz)", () => {
    expect(redirecionarLink({ path: "finapp://registo/xpto", initial: false })).toBeNull();
    expect(redirecionarLink({ path: "finapp://registo/xpto", initial: true })).toBe("/");
    expect(pendente()).toBeNull();
  });

  it("um tipo desconhecido não apaga um pedido válido que esperava", () => {
    redirecionarLink({ path: "finapp://registo/despesa", initial: true });
    redirecionarLink({ path: "finapp://registo/xpto", initial: false });
    expect(pendente()).toEqual({ tipo: "despesa" });
  });

  it("qualquer outro URL segue para o router como veio (inclui o arranque do dev client)", () => {
    for (const path of [
      "finapp://definicoes",
      "exp+finapp://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081",
      "/caixa",
    ]) {
      expect(redirecionarLink({ path, initial: false })).toBe(path);
      expect(redirecionarLink({ path, initial: true })).toBe(path);
    }
    expect(pendente()).toBeNull();
  });
});

describe("redirecionarLink: links do modo demo", () => {
  it("demo e sair-demo vão à raiz quando o dev client os aceita; fora dele seguem como vieram", () => {
    const pedir = jest.spyOn(modoDemo, "pedirDemo");
    pedir.mockReturnValue(true);
    expect(redirecionarLink({ path: "finapp-dev://demo", initial: true })).toBe("/");
    expect(pedir).toHaveBeenLastCalledWith(true);
    expect(redirecionarLink({ path: "finapp-dev://sair-demo", initial: false })).toBe("/");
    expect(pedir).toHaveBeenLastCalledWith(false);
    pedir.mockReturnValue(false);
    expect(redirecionarLink({ path: "finapp://demo", initial: true })).toBe("finapp://demo");
    pedir.mockClear();
    redirecionarLink({ path: "finapp-dev://demonstracao", initial: true });
    expect(pedir).not.toHaveBeenCalled();
    pedir.mockRestore();
  });
});
