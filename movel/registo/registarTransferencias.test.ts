import { useTransferenciasStore } from "@partilhado/stores/lancamentosStore";
import {
  atualizarTransferencia,
  criarTransferencia,
  removerTransferencia,
} from "@partilhado/services/lancamentosService";
import {
  apagarTransferencia,
  editarTransferencia,
  MSG_TRANSFERENCIA_JA_NAO_EXISTE,
  registarTransferencia,
} from "./registarTransferencias";

jest.mock("@partilhado/services/lancamentosService", () => ({
  criarTransferencia: jest.fn(async () => "ID"),
  atualizarTransferencia: jest.fn(async () => {}),
  removerTransferencia: jest.fn(async () => {}),
}));
jest.mock("@partilhado/services/gravarComLimite", () => ({
  gravarComLimite: jest.fn(
    async (_u: string, e: Promise<unknown>, ok: string, avisar: (m: string) => void) => {
      await e;
      avisar(ok);
    },
  ),
}));
jest.mock("@partilhado/services/firebase", () => ({ auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));

const entrada = {
  valor: 2500,
  data: "2026-07-15",
  de: "Conta D",
  para: "Conta E",
  descricao: " Renda ",
};

beforeEach(() => {
  jest.clearAllMocks();
  useTransferenciasStore.setState({
    itens: [{ id: "t1", data: "2026-07-10", de: "Conta D", para: "Conta E", valor: 1, nota: "n" }],
    carregado: true,
    erro: false,
  });
});

describe("registarTransferencia", () => {
  it("cria com os dados montados (descrição aparada) e avisa", async () => {
    const avisos: string[] = [];
    const r = await registarTransferencia("A", entrada, (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(criarTransferencia).toHaveBeenCalledWith("A", {
      data: "2026-07-15",
      de: "Conta D",
      descricao: "Renda",
      para: "Conta E",
      valor: 2500,
    });
    expect(avisos).toEqual(["Transferência registada"]);
  });

  it("uma entrada inválida não chama o serviço", async () => {
    const r = await registarTransferencia("A", { ...entrada, valor: null });
    expect(r).toEqual({ estado: "invalido", erro: "Valor inválido." });
    expect(criarTransferencia).not.toHaveBeenCalled();
  });
});

describe("editarTransferencia", () => {
  it("grava o registo inteiro no mesmo id, sem a nota nem chaves undefined", async () => {
    await editarTransferencia("A", "t1", entrada, () => {});
    const gravado = (atualizarTransferencia as jest.Mock).mock.calls[0][1] as Record<
      string,
      unknown
    >;
    expect(gravado).toEqual({
      id: "t1",
      data: "2026-07-15",
      de: "Conta D",
      descricao: "Renda",
      para: "Conta E",
      valor: 2500,
    });
    expect("nota" in gravado).toBe(false);
  });

  it("uma descrição antiga acima de 120 guarda-se se a pessoa não lhe mexeu", async () => {
    const antiga = `${"a".repeat(100)} — ${"b".repeat(50)}`;
    const r = await editarTransferencia(
      "A",
      "t1",
      { ...entrada, descricao: antiga, descricaoDeAbertura: antiga },
      () => {},
    );
    expect(r).toEqual({ estado: "pedido" });
    expect((atualizarTransferencia as jest.Mock).mock.calls[0][1]).toMatchObject({
      descricao: antiga,
    });
    // Mexeu no texto: o limite volta a valer.
    (atualizarTransferencia as jest.Mock).mockClear();
    const cortada = await editarTransferencia("A", "t1", {
      ...entrada,
      descricao: `${antiga}!`,
      descricaoDeAbertura: antiga,
    });
    expect(cortada).toMatchObject({
      estado: "invalido",
      erro: "A descrição pode ter no máximo 120 caracteres.",
    });
    expect(atualizarTransferencia).not.toHaveBeenCalled();
  });

  it("lê a transferência de agora: se desapareceu, diz-o e não grava", async () => {
    useTransferenciasStore.setState({ itens: [] });
    const r = await editarTransferencia("A", "t1", entrada);
    expect(r).toEqual({ estado: "invalido", erro: MSG_TRANSFERENCIA_JA_NAO_EXISTE });
    expect(atualizarTransferencia).not.toHaveBeenCalled();
  });

  it("a frase da lógica vem antes da verificação da store", async () => {
    useTransferenciasStore.setState({ itens: [] });
    const r = await editarTransferencia("A", "t1", { ...entrada, para: "Conta D" });
    expect(r).toMatchObject({ erro: "Origem e destino não podem ser iguais." });
  });
});

describe("apagarTransferencia", () => {
  it("apaga pelo id e avisa", async () => {
    const avisos: string[] = [];
    await apagarTransferencia("A", "t1", (m) => avisos.push(m));
    expect(removerTransferencia).toHaveBeenCalledWith("A", "t1");
    expect(avisos).toEqual(["Transferência apagada"]);
  });

  it("já apagada: diz-o e não grava", async () => {
    useTransferenciasStore.setState({ itens: [] });
    expect(await apagarTransferencia("A", "t1")).toEqual({
      estado: "invalido",
      erro: "Esta transferência já não existe.",
    });
    expect(removerTransferencia).not.toHaveBeenCalled();
  });

  it("antes de a store carregar não afirma que já não existe", async () => {
    useTransferenciasStore.setState({ itens: [], carregado: false });
    expect(await apagarTransferencia("A", "t1")).toEqual({
      estado: "invalido",
      erro: "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
    });
  });
});
