import { describe, expect, test } from "vitest";
import { canonico, CASOS_TROCA, ID_EDITADO, ID_FIXO } from "../../testes/casosRegisto";
import type { DespesaCorrente, Receita } from "../../types";
import type { EntradaRegisto } from "./montarRegisto";
import { montarTrocaDeLado } from "./trocaDeLado";

const despesa: DespesaCorrente = {
  id: "d1",
  descricao: "Café",
  valor: 1250,
  data: "2026-07-10",
  categoria: "Alimentação",
};
const receita: Receita = {
  id: "r1",
  descricao: "Salário",
  valor: 250000,
  data: "2026-07-01",
  fonte: "Salário",
  recorrente: true,
  origem: "recon",
};
const paraReceita: EntradaRegisto = {
  tipo: "receita",
  descricao: "Café",
  valor: 1250,
  data: "2026-07-10",
  etiqueta: "TVDE",
  conta: "",
  opcoes: ["TVDE", "Outros"],
  contasCartoes: [],
};

describe("montarTrocaDeLado", () => {
  test("um só pacote: cria no caminho novo (com o id dado) e apaga o antigo", () => {
    const r = montarTrocaDeLado(despesa, paraReceita, "NOVO", [despesa]);
    expect(r).toEqual({
      ok: true,
      tipo: "receita",
      novoId: "NOVO",
      patch: {
        "receitas/NOVO": { descricao: "Café", valor: 1250, data: "2026-07-10", fonte: "TVDE" },
        "despesasCorrentes/d1": null,
      },
    });
  });

  test("o pacote não leva undefined (o RTDB não o aceita)", () => {
    const r = montarTrocaDeLado(despesa, paraReceita, "NOVO", []);
    if (!r.ok) throw new Error(r.erro);
    expect(Object.values(r.patch["receitas/NOVO"] as object)).not.toContain(undefined);
    expect(Object.keys(r.patch["receitas/NOVO"] as object)).not.toContain("conta");
  });

  test("receita para despesa: a recorrência e o recon ficam para trás, a nota atravessa", () => {
    const r = montarTrocaDeLado(
      { ...receita, nota: "n" },
      { ...paraReceita, tipo: "despesa", etiqueta: "Lazer", opcoes: ["Lazer"] },
      "NOVO",
      [],
    );
    if (!r.ok) throw new Error(r.erro);
    expect(r.patch).toEqual({
      "despesasCorrentes/NOVO": {
        descricao: "Café",
        valor: 1250,
        data: "2026-07-10",
        categoria: "Lazer",
        nota: "n",
      },
      "receitas/r1": null,
    });
  });

  test("os reembolsos ligados à despesa ficam soltos no mesmo pacote; os de outras despesas, não", () => {
    const ligado: DespesaCorrente = { ...despesa, id: "x", origem: "reemb", reembolsoDeId: "d1" };
    const doutra: DespesaCorrente = { ...ligado, id: "y", reembolsoDeId: "outra" };
    const r = montarTrocaDeLado(despesa, paraReceita, "NOVO", [despesa, ligado, doutra]);
    if (!r.ok) throw new Error(r.erro);
    expect(Object.keys(r.patch).sort()).toEqual([
      "despesasCorrentes/d1",
      "despesasCorrentes/x/reembolsoDeId",
      "receitas/NOVO",
    ]);
    expect(r.patch["despesasCorrentes/x/reembolsoDeId"]).toBeNull();
  });

  test("uma receita que vira despesa não mexe em reembolsos", () => {
    const ligado: DespesaCorrente = { ...despesa, id: "x", origem: "reemb", reembolsoDeId: "r1" };
    const r = montarTrocaDeLado(
      receita,
      { ...paraReceita, tipo: "despesa", etiqueta: "Lazer" },
      "NOVO",
      [ligado],
    );
    if (!r.ok) throw new Error(r.erro);
    expect(Object.keys(r.patch)).toHaveLength(2);
  });

  test("recusa o que não é troca, o que está bloqueado e o que não valida; nada se monta", () => {
    expect(montarTrocaDeLado(despesa, { ...paraReceita, tipo: "despesa" }, "N", [])).toEqual({
      ok: false,
      erro: "O lançamento já está desse lado.",
    });
    expect(montarTrocaDeLado({ ...despesa, origem: "fat" }, paraReceita, "N", [])).toMatchObject({
      ok: false,
    });
    expect(montarTrocaDeLado(despesa, { ...paraReceita, valor: 0 }, "N", [])).toEqual({
      ok: false,
      erro: "Valor inválido — use por exemplo 12,50.",
    });
  });

  test.each(CASOS_TROCA)("caso de paridade: $nome", (c) => {
    const antes = { id: ID_EDITADO, ...c.antes } as DespesaCorrente | Receita;
    const doNovo = c.tipo === "despesa" ? "receita" : "despesa";
    const guardadaConta = "fonte" in antes ? antes.conta : (antes as DespesaCorrente).contaCartao;
    const eraReembolso = antes.origem === "reemb";
    const r = montarTrocaDeLado(
      antes,
      {
        tipo: doNovo,
        descricao: antes.descricao,
        valor: Math.abs(antes.valor),
        data: antes.data,
        etiqueta: c.muda.etiqueta ?? "",
        conta: c.muda.conta ?? guardadaConta ?? "",
        opcoes: doNovo === "receita" ? c.fontes : c.categorias,
        contasCartoes: c.contas,
        reembolso: c.muda.reembolso ?? (doNovo === "despesa" ? false : eraReembolso),
        reembolsoDeId: c.muda.reembolsoDe,
      },
      ID_FIXO,
      [
        ...((c.existentes ?? []) as unknown as DespesaCorrente[]),
        ...(c.tipo === "despesa" ? [antes as DespesaCorrente] : []),
      ],
    );
    if ("erro" in c.esperado) {
      expect(r).toEqual({ ok: false, erro: c.esperado.erro });
      return;
    }
    if (!r.ok) throw new Error(r.erro);
    expect(canonico(r.patch)).toBe(canonico(c.esperado.pacote));
  });
});
