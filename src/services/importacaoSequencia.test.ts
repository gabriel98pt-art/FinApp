// Como a importação pede as gravações: na web (sem caixa de saída) uma de cada vez, esperando por
// cada, exatamente como sempre; na nativa todas antes de esperar por qualquer uma, para ficarem
// logo todas guardadas no telemóvel.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { LinhaAnalisada } from "../types";

let comCaixa = false;
vi.mock("./plataformaOutbox", () => ({ armazem: () => (comCaixa ? {} : null) }));
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("../stores/historicoStore", () => ({
  snapshotHistorico: vi.fn(),
  comHistoricoSuprimido: async <T>(fn: () => Promise<T>) => fn(),
}));
vi.mock("firebase/database", () => ({
  ref: () => ({}),
  push: () => ({ key: "id" }),
  update: vi.fn(async () => undefined),
}));
vi.mock("./veiculoService", async (original) => ({
  ...(await original<typeof import("./veiculoService")>()),
  criarCarga: vi.fn(),
  removerCarga: vi.fn(),
}));
vi.mock("./lancamentosService", async (original) => ({
  ...(await original<typeof import("./lancamentosService")>()),
  removerReceita: vi.fn(),
  removerDespesa: vi.fn(),
}));

import { apagarExistentes, confirmarImportacao } from "./importacaoService";
import { criarCarga, removerCarga } from "./veiculoService";
import { removerReceita, removerDespesa } from "./lancamentosService";

/** Uma gravação que só termina quando se mandar. */
function controlada() {
  const terminar: (() => void)[] = [];
  const fn = () => new Promise<void>((r) => terminar.push(r));
  return { fn, terminar };
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const carga = (id: number) =>
  ({
    id,
    data: "2026-08-02",
    descricao: `Carga ${id}`,
    valor: -500,
    acao: "import",
    destino: "carga",
    localCarga: "Posto",
    kwhCarga: "10",
    notaEscolhida: "",
  }) as unknown as LinhaAnalisada;

const existente = (id: string) => ({ origem: "receita", id, mes: undefined }) as never;

beforeEach(() => {
  vi.mocked(criarCarga).mockReset();
  vi.mocked(removerReceita).mockReset();
  vi.mocked(removerDespesa).mockReset();
  vi.mocked(removerCarga).mockReset();
});

describe("confirmarImportacao: web", () => {
  beforeEach(() => {
    comCaixa = false;
  });

  test("grava uma carga de cada vez: a segunda só é pedida depois de a primeira terminar", async () => {
    const { fn, terminar } = controlada();
    vi.mocked(criarCarga).mockImplementation(fn as never);
    const feito = confirmarImportacao("u1", [carga(1), carga(2), carga(3)]);
    await assentar();
    expect(criarCarga).toHaveBeenCalledTimes(1);
    terminar[0]();
    await assentar();
    expect(criarCarga).toHaveBeenCalledTimes(2);
    terminar[1]();
    await assentar();
    terminar[2]();
    await expect(feito).resolves.toBe(3);
  });

  test("se uma falha, as seguintes nem chegam a ser pedidas", async () => {
    vi.mocked(criarCarga).mockRejectedValueOnce(new Error("recusada"));
    await expect(confirmarImportacao("u1", [carga(1), carga(2)])).rejects.toThrow("recusada");
    expect(criarCarga).toHaveBeenCalledTimes(1);
  });

  test("apagarExistentes apaga um de cada vez, pela ordem", async () => {
    const { fn, terminar } = controlada();
    vi.mocked(removerReceita).mockImplementation(fn as never);
    const feito = apagarExistentes("u1", [existente("a"), existente("b")], [], []);
    await assentar();
    expect(removerReceita).toHaveBeenCalledTimes(1);
    terminar[0]();
    await assentar();
    expect(removerReceita).toHaveBeenCalledTimes(2);
    terminar[1]();
    await feito;
  });
});

describe("confirmarImportacao: nativa (com caixa de saída)", () => {
  beforeEach(() => {
    comCaixa = true;
  });

  test("pede todas as cargas antes de esperar por qualquer uma, e só devolve quando todas terminam", async () => {
    const { fn, terminar } = controlada();
    vi.mocked(criarCarga).mockImplementation(fn as never);
    let devolveu = false;
    const feito = confirmarImportacao("u1", [carga(1), carga(2), carga(3)]).then((n) => {
      devolveu = true;
      return n;
    });
    await assentar();
    expect(criarCarga).toHaveBeenCalledTimes(3);
    expect(vi.mocked(criarCarga).mock.calls.map((c) => c[1].local)).toEqual([
      "Posto",
      "Posto",
      "Posto",
    ]);
    terminar.slice(0, 2).forEach((t) => t());
    await assentar();
    expect(devolveu).toBe(false);
    terminar[2]();
    await expect(feito).resolves.toBe(3);
  });

  test("apagarExistentes pede todas antes de esperar", async () => {
    const { fn, terminar } = controlada();
    vi.mocked(removerReceita).mockImplementation(fn as never);
    const feito = apagarExistentes("u1", [existente("a"), existente("b")], [], []);
    await assentar();
    expect(removerReceita).toHaveBeenCalledTimes(2);
    terminar.forEach((t) => t());
    await feito;
  });
});
