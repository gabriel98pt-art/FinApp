// O cadastro do perfil: a leitura da marca, o patch do Concluir (conta nova e antiga, contas e
// cartões, nomes) e o Concluir sem rede. O ecrã tem os seus testes em `ecras/EcraCadastro.test.tsx`.
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { atualizarConfig, normalizarConfig } from "@partilhado/services/cfgService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { ConfigConta, ConfigContaBruta } from "@partilhado/types";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { aplicarPacote, cfgNoServidor, contaMigrada, contaPorMigrar } from "./contaContasDeTeste";
import {
  concluirCadastro,
  estadoDoCadastro,
  patchDoCadastro,
  SUGESTOES_CATEGORIAS,
  SUGESTOES_FONTES,
  type EscolhasCadastro,
} from "./cadastroPerfil";
import { semRede } from "./registarVeiculo";

jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/cfgService", () => ({
  ...jest.requireActual("@partilhado/services/cfgService"),
  atualizarConfig: jest.fn(async () => {}),
}));
jest.mock("./registarVeiculo", () => ({ semRede: jest.fn(async () => null) }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

const escolhas = (mudar: Partial<EscolhasCadastro> = {}): EscolhasCadastro => ({
  moeda: "EUR",
  categorias: ["Casa"],
  fontes: ["Salário"],
  conta: "",
  cartao: null,
  ...mudar,
});

/** Nenhum `undefined` em lado nenhum (o RTDB recusa-o). */
function semIndefinido(v: unknown): boolean {
  if (v === undefined) return false;
  if (v && typeof v === "object") return Object.values(v).every(semIndefinido);
  return true;
}

/** Aplica o patch ao que o servidor guarda e volta a ler, como a app faria. */
function lerDepois(cfg: ConfigConta, patch: Record<string, unknown>): ConfigConta {
  const servidor = {
    ...cfgNoServidor(cfg),
    categoriasDespesa: cfg.categoriasDespesa,
    fontesReceita: cfg.fontesReceita,
  };
  return normalizarConfig(aplicarPacote(servidor, patch) as ConfigContaBruta);
}

beforeEach(() => jest.clearAllMocks());

describe("estadoDoCadastro", () => {
  const com = (marca: unknown) => ({ ...CONFIG_PADRAO, cadastroConcluido: marca }) as ConfigConta;
  it("só true e false estritos contam", () => {
    expect(estadoDoCadastro(com(true))).toBe("feito");
    expect(estadoDoCadastro(com(false))).toBe("novo");
    expect(estadoDoCadastro(CONFIG_PADRAO)).toBe("antigo");
    expect(estadoDoCadastro(com("true"))).toBe("antigo");
    expect(estadoDoCadastro(com(1))).toBe("antigo");
  });
});

describe("sugestões", () => {
  it("sem nada do TVDE", () => {
    expect([...SUGESTOES_CATEGORIAS, ...SUGESTOES_FONTES].some((n) => /tvde/i.test(n))).toBe(false);
    expect(SUGESTOES_FONTES).toContain("Salário");
  });
});

describe("patchDoCadastro, conta nova", () => {
  it("leva só as escolhidas, sem TVDE, a moeda e a marca", () => {
    const patch = patchDoCadastro(
      CONFIG_PADRAO,
      escolhas({ moeda: "BRL", categorias: SUGESTOES_CATEGORIAS, fontes: SUGESTOES_FONTES }),
      true,
    );
    expect(patch).toEqual({
      currency: "BRL",
      categoriasDespesa: SUGESTOES_CATEGORIAS,
      fontesReceita: SUGESTOES_FONTES,
      cadastroConcluido: true,
    });
    expect(JSON.stringify(patch)).not.toMatch(/tvde/i);
  });

  it("pede pelo menos uma em cada lista", () => {
    expect(() => patchDoCadastro(CONFIG_PADRAO, escolhas({ categorias: [] }), true)).toThrow(
      "Escolha pelo menos uma categoria.",
    );
    expect(() => patchDoCadastro(CONFIG_PADRAO, escolhas({ fontes: [" "] }), true)).toThrow(
      "Escolha pelo menos uma fonte.",
    );
  });

  it("repetidos saem e nomes com caracteres proibidos recusam-se", () => {
    const patch = patchDoCadastro(
      CONFIG_PADRAO,
      escolhas({ categorias: ["Casa", " Casa ", "Gato"] }),
      true,
    );
    expect(patch.categoriasDespesa).toEqual(["Casa", "Gato"]);
    expect(() => patchDoCadastro(CONFIG_PADRAO, escolhas({ fontes: ["a/b"] }), true)).toThrow(
      "O nome não pode ter . # $ [ ] nem barra.",
    );
  });

  it("conta de débito e cartão com dia: a árvore inteira, os tipos e o par do dia", () => {
    const patch = patchDoCadastro(
      CONFIG_PADRAO,
      escolhas({ conta: " Conta à ordem ", cartao: { nome: "Visa", diaFecho: "5" } }),
      true,
    );
    expect(patch).toMatchObject({
      contasCartoes: ["Conta à ordem", "Visa"],
      "tipoCartao/Conta à ordem": "debit",
      "tipoCartao/Visa": "credit",
      "diaFechamentoFatura/Visa": 5,
      instituicoes: {
        "Conta à ordem": {
          nome: "Conta à ordem",
          metodos: { "Conta à ordem": { tipo: "debito" } },
        },
        Visa: { nome: "Visa", metodos: { Visa: { tipo: "credito", diaFechamentoFatura: 5 } } },
      },
    });
    expect(semIndefinido(patch)).toBe(true);
    const depois = lerDepois(CONFIG_PADRAO, patch);
    expect(depois.diaFechamentoFatura).toEqual({ Visa: 5 });
  });

  it.each(["", "0", "32"])("cartão com o dia %j: nenhuma chave do dia", (dia) => {
    const patch = patchDoCadastro(
      CONFIG_PADRAO,
      escolhas({ cartao: { nome: "Visa", diaFecho: dia } }),
      true,
    );
    expect(Object.keys(patch).some((k) => k.startsWith("diaFechamentoFatura"))).toBe(false);
    expect(patch.instituicoes).toEqual({
      Visa: { nome: "Visa", metodos: { Visa: { tipo: "credito" } } },
    });
  });

  it("conta vazia não cria conta; conta e cartão com o mesmo nome recusam-se", () => {
    expect(patchDoCadastro(CONFIG_PADRAO, escolhas({ conta: "  " }), true)).not.toHaveProperty(
      "contasCartoes",
    );
    expect(() =>
      patchDoCadastro(
        CONFIG_PADRAO,
        escolhas({ conta: "Visa", cartao: { nome: "Visa", diaFecho: "" } }),
        true,
      ),
    ).toThrow("Já existe um item com esse nome.");
  });
});

describe("patchDoCadastro, conta antiga", () => {
  it.each([
    ["por migrar", contaPorMigrar],
    ["migrada", contaMigrada],
  ])("conta %s: as listas e as contas só crescem e o TVDE fica", (_n, criar) => {
    const cfg: ConfigConta = {
      ...criar(),
      categoriasDespesa: ["Casa", "TVDE combustível"],
      fontesReceita: ["TVDE", "Salário"],
    };
    const patch = patchDoCadastro(
      cfg,
      escolhas({ categorias: ["Lazer", "Casa"], fontes: [], conta: "Poupança" }),
      false,
    );
    expect(patch.categoriasDespesa).toEqual(["Casa", "TVDE combustível", "Lazer"]);
    expect(patch.fontesReceita).toEqual(["TVDE", "Salário"]);
    const depois = lerDepois(cfg, patch);
    for (const i of cfg.instituicoes) expect(depois.instituicoes).toContainEqual(i);
    expect(depois.contasCartoes).toEqual([...cfg.contasCartoes, "Poupança"]);
    expect(semIndefinido(patch)).toBe(true);
  });

  it("acrescenta à conta por migrar sem perder as contas que ela já tinha", () => {
    const cfg: ConfigConta = { ...contaPorMigrar(), fontesReceita: ["TVDE", "Salário"] };
    const patch = patchDoCadastro(
      cfg,
      escolhas({
        categorias: ["Gato"],
        fontes: [],
        conta: "Poupança",
        cartao: { nome: "Visa", diaFecho: "10" },
      }),
      false,
    );
    expect(patch.fontesReceita).toEqual(["TVDE", "Salário"]);
    expect(patch.categoriasDespesa).toEqual([...cfg.categoriasDespesa, "Gato"]);
    const depois = lerDepois(cfg, patch);
    expect(depois.instituicoes.map((i) => i.nome)).toEqual([
      "Nubank",
      "Carteira",
      "Poupança",
      "Visa",
    ]);
    expect(depois.contasCartoes).toEqual(["Nubank", "Carteira", "Poupança", "Visa"]);
    expect(semIndefinido(patch)).toBe(true);
  });

  it("na conta migrada só escreve os ramos novos, nunca a árvore inteira", () => {
    const cfg = contaMigrada();
    const patch = patchDoCadastro(cfg, escolhas({ conta: "Poupança" }), false);
    expect(patch).not.toHaveProperty("instituicoes");
    expect(patch["instituicoes/Poupança"]).toEqual({
      nome: "Poupança",
      metodos: { Poupança: { tipo: "debito" } },
    });
    const depois = lerDepois(cfg, patch);
    expect(depois.instituicoes.map((i) => i.id)).toEqual(["Nubank", "Itaú", "Poupança"]);
  });

  it("um nome que já é de outra conta recusa-se", () => {
    expect(() => patchDoCadastro(contaMigrada(), escolhas({ conta: "Nubank" }), false)).toThrow(
      "Já existe um item com esse nome.",
    );
  });

  it("sem listas gravadas: as de omissão ficam (com o TVDE) e as novas juntam-se", () => {
    const cfg = normalizarConfig({ currency: "GBP" });
    const patch = patchDoCadastro(
      cfg,
      escolhas({ moeda: "GBP", categorias: [], fontes: ["Bolsa"] }),
      false,
    );
    expect(patch.categoriasDespesa).toEqual(cfg.categoriasDespesa);
    expect(patch.fontesReceita).toEqual([...cfg.fontesReceita, "Bolsa"]);
    expect(patch.fontesReceita).toContain("TVDE");
    expect(patch.currency).toBe("GBP");
  });
});

describe("concluirCadastro", () => {
  beforeEach(() =>
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, cadastroConcluido: false } as ConfigConta,
      carregado: true,
      erro: false,
    }),
  );

  it("sem rede não grava nada e devolve a frase", async () => {
    jest.mocked(semRede).mockResolvedValueOnce({ estado: "recusado", erro: MSG_SEM_REDE });
    const r = await concluirCadastro("A", escolhas(), true);
    expect(r).toEqual({ estado: "recusado", erro: MSG_SEM_REDE });
    expect(atualizarConfig).not.toHaveBeenCalled();
  });

  it("com rede grava tudo num só pedido, com a marca", async () => {
    const r = await concluirCadastro("A", escolhas({ conta: "Banco" }), true);
    expect(r.estado).toBe("pedido");
    expect(atualizarConfig).toHaveBeenCalledTimes(1);
    expect(jest.mocked(atualizarConfig).mock.calls[0][1]).toMatchObject({
      cadastroConcluido: true,
      categoriasDespesa: ["Casa"],
      contasCartoes: ["Banco"],
    });
  });

  it("conta por sincronizar não grava", async () => {
    useCfgStore.setState({ carregado: false });
    const r = await concluirCadastro("A", escolhas(), true);
    expect(r.estado).toBe("invalido");
    expect(atualizarConfig).not.toHaveBeenCalled();
  });

  it("conta nova sem nenhuma categoria não grava", async () => {
    const r = await concluirCadastro("A", escolhas({ categorias: [] }), true);
    expect(r).toEqual({ estado: "invalido", erro: "Escolha pelo menos uma categoria." });
    expect(atualizarConfig).not.toHaveBeenCalled();
  });

  it("segue a decisão do ecrã (conta antiga), mesmo que a marca mude entretanto", async () => {
    const r = await concluirCadastro("A", escolhas({ categorias: ["Gato"] }), false);
    expect(r.estado).toBe("pedido");
    expect(jest.mocked(atualizarConfig).mock.calls[0][1]).toMatchObject({
      categoriasDespesa: [...CONFIG_PADRAO.categoriasDespesa, "Gato"],
    });
  });
});
