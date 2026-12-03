import { montarRegisto, type EntradaRegisto } from "@partilhado/utils/lancamentos/montarRegisto";
import {
  agendadasDoBanco,
  agendadasFuturas,
  agendadasParaConfirmar,
  detalheDaAgendada,
  entradaDaAgendada,
  LIMITE_DE_AVISOS,
  montarAgendada,
  montarConfirmacao,
  montarConfirmacaoDeEntrada,
  MSG_CONTA_JA_NAO_EXISTE,
  planoDeAvisos,
  type Agendada,
} from "./agendadas";

const entrada: EntradaRegisto = {
  tipo: "despesa",
  descricao: "Renda",
  valor: 85000,
  data: "2026-12-20",
  etiqueta: "",
  conta: "",
  opcoes: ["Casa", "Outros"],
  contasCartoes: [],
};

const ag = (id: string, data: string, extra: Partial<Agendada> = {}): Agendada => ({
  id,
  tipo: "despesa",
  descricao: `Item ${id}`,
  valor: 1000,
  data,
  etiqueta: "Casa",
  conta: "",
  criadoEm: 1,
  ...extra,
});

const cfg = {
  categoriasDespesa: ["Casa", "Outros"],
  fontesReceita: ["Salário", "Outros"],
  contasCartoes: ["Visa", "Conta"],
};

describe("montarAgendada", () => {
  it("monta os 7 campos com cêntimos inteiros, data futura e sem undefined", () => {
    const r = montarAgendada(entrada, 1234);
    expect(r).toEqual({
      ok: true,
      dados: {
        tipo: "despesa",
        descricao: "Renda",
        valor: 85000,
        data: "2026-12-20",
        // Sem escolha cai em «Outros», como o registo normal.
        etiqueta: "Outros",
        conta: "",
        criadoEm: 1234,
      },
    });
    if (!r.ok) throw new Error("devia montar");
    expect(Object.values(r.dados).every((v) => v !== undefined)).toBe(true);
    expect(Number.isInteger(r.dados.valor)).toBe(true);
  });

  it("recusa valor zero, fração, descrição vazia e data impossível", () => {
    expect(montarAgendada({ ...entrada, valor: 0 }, 1).ok).toBe(false);
    expect(montarAgendada({ ...entrada, valor: 10.5 }, 1).ok).toBe(false);
    expect(montarAgendada({ ...entrada, valor: null }, 1).ok).toBe(false);
    expect(montarAgendada({ ...entrada, descricao: "  " }, 1).ok).toBe(false);
    expect(montarAgendada({ ...entrada, data: "2026-02-30" }, 1).ok).toBe(false);
  });

  it("com cartões na conta, escolher um é obrigatório", () => {
    expect(montarAgendada({ ...entrada, contasCartoes: ["Visa"] }, 1).ok).toBe(false);
    expect(montarAgendada({ ...entrada, contasCartoes: ["Visa"], conta: "Visa" }, 1).ok).toBe(true);
  });
});

describe("agendadasDoBanco", () => {
  it("lê o mapa do banco e deixa de fora o que não tem a forma certa", () => {
    const bom = { ...ag("x", "2026-12-20"), id: undefined };
    const lista = agendadasDoBanco({
      a1: bom,
      a2: { ...bom, valor: 10.5 },
      a3: { ...bom, valor: -5 },
      a4: { ...bom, tipo: "outra" },
      a5: { ...bom, data: "20/12/2026" },
      a6: "lixo",
      a7: null,
    });
    expect(lista.map((a) => a.id)).toEqual(["a1"]);
    expect(agendadasDoBanco(null)).toEqual([]);
    expect(agendadasDoBanco([bom])).toEqual([]);
  });
});

describe("agendadasParaConfirmar e futuras", () => {
  const lista = [
    ag("futura", "2026-12-25"),
    ag("hoje", "2026-12-03", { criadoEm: 5 }),
    ag("antiga", "2026-11-28"),
    ag("hoje2", "2026-12-03", { criadoEm: 2 }),
    ag("amanha", "2026-12-04"),
  ];

  it("hoje e atrasadas, da mais antiga para a mais nova; empate pela criação", () => {
    expect(agendadasParaConfirmar(lista, "2026-12-03").map((a) => a.id)).toEqual([
      "antiga",
      "hoje2",
      "hoje",
    ]);
  });

  it("as futuras ficam de fora e vêm da mais próxima para a mais distante", () => {
    expect(agendadasFuturas(lista, "2026-12-03").map((a) => a.id)).toEqual(["amanha", "futura"]);
  });

  it("o detalhe diz «hoje» ou «há N dias»", () => {
    expect(detalheDaAgendada(ag("a", "2026-12-03"), "2026-12-03")).toBe("hoje");
    expect(detalheDaAgendada(ag("a", "2026-12-02"), "2026-12-03")).toBe("há 1 dia");
    expect(detalheDaAgendada(ag("a", "2026-11-28"), "2026-12-03")).toBe("há 5 dias");
  });
});

describe("montarConfirmacao", () => {
  it("um só pacote: cria o lançamento com os mesmos dados do registo normal e apaga o agendado", () => {
    const a = ag("g1", "2026-12-03", { conta: "Visa" });
    const r = montarConfirmacao(a, cfg, "NOVO");
    const esperado = montarRegisto(entradaDaAgendada(a, cfg));
    if (!r.ok || !esperado.ok) throw new Error("devia montar");
    expect(r.tipo).toBe("despesa");
    expect(Object.keys(r.patch).sort()).toEqual(["agendadas/g1", "despesasCorrentes/NOVO"]);
    expect(r.patch["despesasCorrentes/NOVO"]).toEqual(esperado.dados);
    expect(r.patch["agendadas/g1"]).toBeNull();
  });

  it("uma receita vai para `receitas` com a fonte", () => {
    const a = ag("g2", "2026-12-03", { tipo: "receita", etiqueta: "Salário", conta: "Conta" });
    const r = montarConfirmacao(a, cfg, "NOVO");
    if (!r.ok) throw new Error("devia montar");
    expect(r.patch["receitas/NOVO"]).toMatchObject({ fonte: "Salário", valor: 1000 });
  });

  it("sem conta escolhida nada fica undefined no pacote", () => {
    const r = montarConfirmacao(ag("g3", "2026-12-03"), { ...cfg, contasCartoes: [] }, "NOVO");
    if (!r.ok) throw new Error("devia montar");
    expect(JSON.stringify(r.patch)).not.toContain("undefined");
    expect(Object.keys(r.patch["despesasCorrentes/NOVO"] as object)).not.toContain("contaCartao");
  });

  it("um cartão que já não existe não se confirma às cegas", () => {
    const r = montarConfirmacao(ag("g4", "2026-12-03", { conta: "Antigo" }), cfg, "NOVO");
    expect(r).toEqual({ ok: false, erro: MSG_CONTA_JA_NAO_EXISTE });
  });

  it("«Editar e confirmar» usa o que está no formulário", () => {
    const r = montarConfirmacaoDeEntrada("g5", { ...entrada, valor: 999, data: "2026-12-03" }, "N");
    if (!r.ok) throw new Error("devia montar");
    expect(r.patch["despesasCorrentes/N"]).toMatchObject({ valor: 999, data: "2026-12-03" });
    expect(r.patch["agendadas/g5"]).toBeNull();
    expect(montarConfirmacaoDeEntrada("g5", { ...entrada, valor: null }, "N").ok).toBe(false);
  });
});

describe("planoDeAvisos", () => {
  const agora = new Date(2026, 11, 3, 8, 0);

  it("agenda às 9h locais do dia, com o texto combinado", () => {
    const plano = planoDeAvisos(
      [ag("a", "2026-12-20", { descricao: "Renda", valor: 85000 })],
      "2026-12-03",
      agora,
    );
    expect(plano).toHaveLength(1);
    expect(plano[0].identificador).toBe("agendada-a");
    expect(plano[0].quando).toEqual(new Date(2026, 11, 20, 9, 0, 0));
    expect(plano[0].titulo).toBe("Confirmar lançamento");
    expect(plano[0].corpo).toBe("Hoje: Renda, € 850,00. Aconteceu? Abra a app para confirmar.");
  });

  it("hoje antes das 9h agenda; depois das 9h e as atrasadas saltam", () => {
    const lista = [ag("hoje", "2026-12-03"), ag("passada", "2026-12-01")];
    expect(planoDeAvisos(lista, "2026-12-03", agora).map((p) => p.identificador)).toEqual([
      "agendada-hoje",
    ]);
    expect(planoDeAvisos(lista, "2026-12-03", new Date(2026, 11, 3, 9, 30))).toEqual([]);
  });

  it("agenda no máximo 60, as mais próximas, por ordem", () => {
    const lista = Array.from({ length: 70 }, (_, i) =>
      ag(`i${i}`, `2027-01-${String((i % 28) + 1).padStart(2, "0")}`, { criadoEm: i }),
    );
    const plano = planoDeAvisos(lista, "2026-12-03", agora);
    expect(plano).toHaveLength(LIMITE_DE_AVISOS);
    const instantes = plano.map((p) => p.quando.getTime());
    expect(instantes).toEqual([...instantes].sort((x, y) => x - y));
    // As 10 que ficaram de fora são as mais distantes.
    const fora = lista.filter((a) => !plano.some((p) => p.identificador === `agendada-${a.id}`));
    expect(fora).toHaveLength(10);
    const ultimo = instantes[instantes.length - 1];
    for (const a of fora) {
      const [y, m, d] = a.data.split("-").map(Number);
      expect(new Date(y, m - 1, d, 9).getTime()).toBeGreaterThanOrEqual(ultimo);
    }
  });
});
