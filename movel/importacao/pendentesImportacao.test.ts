import { linhaDe } from "@partilhado/testes/casosImportacaoEscrita";
import {
  desmarcadosParaGuardar,
  juntarPendentes,
  tirarTratados,
  usePendentesImportacao,
  type Pendente,
} from "./pendentesImportacao";

const P = (descricao: string, valor: number, data = "2026-07-02"): Pendente => ({
  data,
  descricao,
  valor,
  guardadoEm: 1,
});

describe("pendentesImportacao", () => {
  it("guarda só os desmarcados que não são prováveis duplicatas", () => {
    const linhas = [
      linhaDe({ id: 0, descricao: "Entra", valor: -1 }),
      { ...linhaDe({ id: 1, descricao: "Fora", valor: -2 }), acao: "skip" as const },
      {
        ...linhaDe({ id: 2, descricao: "Dup", valor: -3 }),
        acao: "skip" as const,
        decisao: "duplicata_provavel" as const,
      },
    ];
    expect(desmarcadosParaGuardar(linhas).map((l) => l.descricao)).toEqual(["Fora"]);
    // Os da Meu TVDE voltam ao reimportar o ficheiro (guardados perdiam os kWh).
    const tvde = { ...linhas[1], idExterno: "X1" };
    expect(desmarcadosParaGuardar([tvde])).toEqual([]);
  });

  it("juntar não repete o mesmo movimento", () => {
    const r = juntarPendentes([P("A", -1)], [P("A", -1), P("B", -1), P("A", -1, "2026-07-03")]);
    expect(r.map((p) => `${p.descricao}${p.data}`)).toEqual([
      "A2026-07-02",
      "B2026-07-02",
      "A2026-07-03",
    ]);
  });

  it("tirar conta a conta: duas compras iguais no mesmo dia, uma linha só tira uma", () => {
    const atuais = [P("Café", -120), P("Café", -120), P("Pão", -50)];
    const r = tirarTratados(atuais, [{ data: "2026-07-02", descricao: "CAFE X", valor: -120 }]);
    expect(r.map((p) => p.descricao)).toEqual(["Café", "Pão"]);
    expect(tirarTratados(atuais, [{ data: "2026-07-03", descricao: "x", valor: -120 }])).toEqual(
      atuais,
    );
  });

  it("cada conta tem os seus e descartar só limpa a dela", () => {
    const s = usePendentesImportacao.getState();
    s.guardar("A", [{ data: "2026-07-02", descricao: "A1", valor: -1 }]);
    s.guardar("B", [{ data: "2026-07-02", descricao: "B1", valor: -1 }]);
    expect(usePendentesImportacao.getState().porConta.A.map((p) => p.descricao)).toEqual(["A1"]);
    usePendentesImportacao
      .getState()
      .tirar("A", [{ data: "2026-07-02", descricao: "", valor: -1 }]);
    expect(usePendentesImportacao.getState().porConta.A).toEqual([]);
    usePendentesImportacao.getState().descartarTodos("A");
    expect(usePendentesImportacao.getState().porConta).toEqual({
      B: [expect.objectContaining({ descricao: "B1" })],
    });
  });
});
