import { montarExportacaoCaixa } from "./exportarCaixa";

// Dados inventados. O uid e o e-mail abaixo são fictícios; o que se prova é que NUNCA saem.
const UID = "uidSecreto123";
const EMAIL = "ana@exemplo.pt";

const quarentena = [
  {
    id: "q1",
    criadoEm: Date.UTC(2026, 6, 15, 9, 30),
    patch: { "despesasCorrentes/k1": { descricao: "Café", valor: 250 } },
  },
  {
    id: `q2-${UID}`,
    criadoEm: Date.UTC(2026, 6, 16, 18, 5),
    patch: {
      "despesasCorrentes/k2": { descricao: `Pago por ${UID}`, valor: 1999 },
      "receitas/r1": null,
      "cfg/contacto": EMAIL,
    },
  },
];

const copias = [
  { chave: `finapp_outbox_${UID}`, bruto: "{nao json", guardadoEm: Date.UTC(2026, 6, 14, 8, 0) },
  {
    chave: `finapp_outbox_quarentena_${UID}`,
    bruto: `[{"id":"x","dono":"${UID}"}]`,
    guardadoEm: Date.UTC(2026, 6, 14, 8, 1),
  },
  { chave: "finapp_outbox_copias_outra", bruto: "texto" },
  7,
];

const AGORA = Date.UTC(2026, 6, 17, 10, 0);

// O texto, escrito à mão (JSON com 2 espaços): o que a pessoa partilha.
const ESPERADO = `{
  "app": "FinApp",
  "formato": 1,
  "exportadoEm": "2026-07-17T10:00:00.000Z",
  "quarentena": [
    {
      "criadoEm": "2026-07-15T09:30:00.000Z",
      "descricao": [
        "Despesa: Café (€ 2,50)"
      ],
      "patch": {
        "despesasCorrentes/k1": {
          "descricao": "Café",
          "valor": 250
        }
      }
    },
    {
      "criadoEm": "2026-07-16T18:05:00.000Z",
      "descricao": [
        "Despesa: Pago por {uid} (€ 19,99)",
        "Receita: apagar",
        "Configuração"
      ],
      "patch": {
        "despesasCorrentes/k2": {
          "descricao": "Pago por {uid}",
          "valor": 1999
        },
        "receitas/r1": null,
        "cfg/contacto": "{email}"
      }
    }
  ],
  "copiasBrutas": [
    {
      "origem": "fila",
      "guardadoEm": "2026-07-14T08:00:00.000Z",
      "bruto": "{nao json"
    },
    {
      "origem": "quarentena",
      "guardadoEm": "2026-07-14T08:01:00.000Z",
      "bruto": "[{\\"id\\":\\"x\\",\\"dono\\":\\"{uid}\\"}]"
    },
    {
      "origem": "outra",
      "guardadoEm": null,
      "bruto": "texto"
    },
    {
      "origem": "outra",
      "guardadoEm": null,
      "bruto": "7"
    }
  ]
}`;

const montar = (extra: Partial<Parameters<typeof montarExportacaoCaixa>[0]> = {}) =>
  montarExportacaoCaixa({
    quarentena,
    copias,
    uid: UID,
    email: EMAIL,
    moeda: "EUR",
    agora: AGORA,
    ...extra,
  });

describe("montarExportacaoCaixa", () => {
  it("dá o texto esperado, escrito à mão, byte a byte", () => {
    expect(montar()).toBe(ESPERADO);
  });

  it("não deixa sair o uid, o e-mail, as chaves do armazém nem nada de sessão", () => {
    const texto = montar();
    for (const proibido of [UID, EMAIL, "finapp_outbox_", "token", "firebase:", "chave"]) {
      expect(texto).not.toContain(proibido);
    }
  });

  it("sem nada: um texto válido com as duas listas vazias", () => {
    expect(montar({ quarentena: [], copias: [] })).toBe(`{
  "app": "FinApp",
  "formato": 1,
  "exportadoEm": "2026-07-17T10:00:00.000Z",
  "quarentena": [],
  "copiasBrutas": []
}`);
  });

  it("um pacote com mais de 3 caminhos diz «e mais N»", () => {
    const patch = {
      "receitas/a": null,
      "receitas/b": null,
      "receitas/c": null,
      "receitas/d": null,
    };
    const texto = JSON.parse(
      montar({ quarentena: [{ id: "q", criadoEm: 0, patch }], copias: [] }),
    ) as { quarentena: { descricao: string[] }[] };
    expect(texto.quarentena[0].descricao).toEqual([
      "Receita: apagar",
      "Receita: apagar",
      "Receita: apagar",
      "e mais 1",
    ]);
  });

  it("uma data que não é data sai como null e não lança", () => {
    const texto = JSON.parse(
      montar({
        quarentena: [{ id: "q", criadoEm: 1e20, patch: {} }],
        copias: [{ chave: "x", bruto: "y", guardadoEm: "ontem" }],
        agora: Number.NaN,
      }),
    ) as {
      exportadoEm: unknown;
      quarentena: { criadoEm: unknown }[];
      copiasBrutas: { guardadoEm: unknown }[];
    };
    expect(texto.exportadoEm).toBeNull();
    expect(texto.quarentena[0].criadoEm).toBeNull();
    expect(texto.copiasBrutas[0].guardadoEm).toBeNull();
  });

  it("sem e-mail ou com uid vazio não procura nada (nunca parte o texto em pedaços)", () => {
    const base = { quarentena, copias: [], moeda: "EUR" as const, agora: AGORA };
    const semUid = montarExportacaoCaixa({ ...base, uid: "", email: null });
    expect(semUid).toContain(`Pago por ${UID}`);
    expect(semUid).toContain(EMAIL);
    expect(semUid).toContain('"descricao": "Café"');
  });

  it("uid e e-mail com símbolos de expressão regular e aspas saem na mesma", () => {
    const uid = 'a.b$c(d)"e';
    const email = "a+b.c@x.pt";
    const texto = montarExportacaoCaixa({
      quarentena: [{ id: "q", criadoEm: 0, patch: { "cfg/x": `${uid} e ${email} e ${uid}` } }],
      copias: [],
      uid,
      email,
      moeda: "EUR",
      agora: AGORA,
    });
    expect(texto).toContain('"cfg/x": "{uid} e {email} e {uid}"');
    expect(texto).not.toContain("a+b");
    expect(texto).not.toContain("a.b$c");
  });

  it("numa só passagem: o «{email}» posto não volta a ser trocado pelo uid", () => {
    const texto = montarExportacaoCaixa({
      quarentena: [{ id: "q", criadoEm: 0, patch: { "cfg/x": "ana@exemplo.pt" } }],
      copias: [],
      uid: "mail",
      email: EMAIL,
      moeda: "EUR",
      agora: AGORA,
    });
    expect(texto).toContain('"cfg/x": "{email}"');
  });

  it("o e-mail sai em qualquer mistura de maiúsculas e minúsculas; o uid só como está", () => {
    const base = { quarentena: [], moeda: "EUR" as const, agora: AGORA, uid: "AbC123" };
    const bruto = (b: string) => ({ chave: "x", bruto: b, guardadoEm: 0 });
    const texto = montarExportacaoCaixa({
      ...base,
      email: "Ana@Exemplo.pt",
      copias: [bruto("ana@exemplo.pt ANA@EXEMPLO.PT aNa@exEMPLo.pt Ana@Exemplo.pt abc123 AbC123")],
    });
    // O e-mail em qualquer caixa; o uid distingue maiúsculas («abc123» não é o uid).
    expect(texto).toContain('"bruto": "{email} {email} {email} {email} abc123 {uid}"');
  });

  it("um uid ou e-mail escrito com escapes \\uXXXX dentro de um bruto também sai", () => {
    const base = { quarentena: [], moeda: "EUR" as const, agora: AGORA };
    // `bruto` é texto de JSON do armazém: aqui o JSON traz o uid e o e-mail com escapes (hex nas duas caixas).
    const bruto = '{"a":"\\u0075id\\u0053ecreto","b":"\\u0041na@exemplo\\u002Ept"}';
    const texto = montarExportacaoCaixa({
      ...base,
      uid: "uidSecreto",
      email: "ana@exemplo.pt",
      copias: [{ chave: "x", bruto, guardadoEm: 0 }],
    });
    expect(texto).not.toMatch(/uid[Ss]ecreto|ana@|u0053|u002[Ee]/i);
    expect(texto).toContain("{uid}");
    expect(texto).toContain("{email}");
    const marcas = texto.match(/\{uid\}|\{email\}/g);
    expect(marcas).toEqual(["{uid}", "{email}"]);
  });

  it("não muda o que recebe", () => {
    const antes = JSON.stringify({ quarentena, copias });
    montar();
    expect(JSON.stringify({ quarentena, copias })).toBe(antes);
  });
});
