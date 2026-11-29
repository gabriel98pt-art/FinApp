// `montarFixaGeral`: as frases e a ordem de validação de `salvarFixa` da web, e os campos que ela
// grava (os `undefined` saem depois, no serviço). Valores esperados escritos à mão, em cêntimos.
import {
  descricaoAoAbrir,
  montarFixaGeral,
  pacoteCamposFixa,
  type EntradaFixaGeral,
} from "./montarFixaGeral";

const base: EntradaFixaGeral = {
  valor: 4590,
  descricao: "  Internet  ",
  dia: "8",
  categoria: "Casa",
  conta: "Visa",
  inicio: "2026-08",
  fim: "",
  autoDebit: true,
};

describe("montarFixaGeral", () => {
  it("monta os campos como a web: descrição aparada, nota fora, vazios como undefined", () => {
    expect(montarFixaGeral(base, ["Outros"])).toEqual({
      ok: true,
      campos: {
        descricao: "Internet",
        nota: undefined,
        valor: 4590,
        categoria: "Casa",
        contaCartao: "Visa",
        diaVencimento: 8,
        inicio: "2026-08",
        fim: undefined,
        autoDebit: true,
      },
    });
  });

  it("sem categoria usa a primeira da conta e, sem nenhuma, Outros", () => {
    const sem = { ...base, categoria: "" };
    const a = montarFixaGeral(sem, ["Lazer", "Casa"]);
    const b = montarFixaGeral(sem, []);
    expect(a.ok && a.campos.categoria).toBe("Lazer");
    expect(b.ok && b.campos.categoria).toBe("Outros");
  });

  it("sem dia, sem conta e sem débito direto: as chaves ficam undefined", () => {
    const r = montarFixaGeral({ ...base, dia: " ", conta: "", autoDebit: false }, []);
    expect(r.ok && [r.campos.diaVencimento, r.campos.contaCartao, r.campos.autoDebit]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it.each([
    [{ valor: null }, "Valor inválido."],
    [{ valor: 0 }, "Valor inválido."],
    [{ valor: -100 }, "Valor inválido."],
    [{ descricao: "   " }, "Descrição obrigatória."],
    [{ dia: "0" }, "Dia do vencimento deve ser entre 1 e 31."],
    [{ dia: "32" }, "Dia do vencimento deve ser entre 1 e 31."],
    [{ dia: "1e1" }, "Dia do vencimento deve ser entre 1 e 31."],
    // A ordem é a da web: o valor primeiro.
    [{ valor: null, descricao: "" }, "Valor inválido."],
  ] as const)("recusa %j", (parte, erro) => {
    expect(montarFixaGeral({ ...base, ...parte }, [])).toEqual({ ok: false, erro });
  });

  it("abre uma fixa antiga com nome e nota juntos, como a web", () => {
    expect(descricaoAoAbrir({ descricao: "Seguro", nota: "casa" })).toBe("Seguro — casa");
    expect(descricaoAoAbrir({ descricao: "Seguro" })).toBe("Seguro");
  });
});

describe("pacoteCamposFixa", () => {
  const renda = {
    id: "f1",
    descricao: "Renda",
    nota: "casa",
    valor: 60000,
    categoria: "Casa",
    diaVencimento: 5,
    autoDebit: true,
    pagoPorMes: { "2026-07": true },
  };

  it("só os campos que mudam, cada um no seu caminho; o que sai vai a null; nunca pagoPorMes", () => {
    const r = montarFixaGeral(
      {
        ...base,
        valor: 60000,
        descricao: "Renda casa",
        dia: "5",
        categoria: "Casa",
        conta: "",
        inicio: "",
        autoDebit: false,
      },
      [],
    );
    expect(r.ok && pacoteCamposFixa(renda, r.campos)).toEqual({
      "despesasFixas/f1/descricao": "Renda casa",
      "despesasFixas/f1/nota": null,
      "despesasFixas/f1/autoDebit": null,
    });
  });

  it("encerrar é só o fim; sem mudanças o pacote fica vazio", () => {
    expect(pacoteCamposFixa(renda, { fim: "2026-07" })).toEqual({
      "despesasFixas/f1/fim": "2026-07",
    });
    expect(pacoteCamposFixa(renda, { valor: 60000, categoria: "Casa" })).toEqual({});
  });
});
