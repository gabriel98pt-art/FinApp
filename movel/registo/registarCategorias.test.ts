// Criar, apagar, renomear em cascata e dar ícone e cor às categorias de despesa e às fontes de receita
// (P9e). Só o ponto de escrita, a rede e o servidor são simulados: os serviços da web, o limite de
// espera e a lógica pura correm a sério. A conta é FICTÍCIA e o `update` do renomear compara-se com um
// patch escrito À MÃO e com o que o serviço da web gera para a mesma conta.
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { registrarErro } from "@partilhado/services/erroService";
import { renomearCategoria, renomearFonte } from "@partilhado/services/cfgService";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { MSG_FILA_PENDENTE } from "@partilhado/services/outbox";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { CORES_GRELHA, CORES_GRELHA_FONTE } from "@partilhado/utils/dados/montarDefinicoes";
import { MSG_NOME_COMO_CHAVE } from "@partilhado/utils/dados/renomear";
import { cfgConta, carregarConta } from "./contaCategoriasDeTeste";
import { limiteDaResposta, MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import {
  apagarItem,
  criarItem,
  escolherCorCategoria,
  escolherIconeCategoria,
  renomearItem,
} from "./registarCategorias";

const mockPacotes: Record<string, unknown>[] = [];
const mockUpdates: { caminho: string; patch: Record<string, unknown> }[] = [];
const mockEscrita = { resposta: (): Promise<void> => Promise.resolve() };
const mockRede = { erro: null as Error | null, espera: null as Promise<void> | null };
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  exigirRede: jest.fn(async () => {
    if (mockRede.espera) await mockRede.espera;
    if (mockRede.erro) throw mockRede.erro;
  }),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  // Os caminhos de um pacote com sub-árvore (`cfg`) são relativos a ela: junta-se o prefixo.
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub?: string) => {
    mockPacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
    return mockEscrita.resposta();
  }),
  estaLigado: () => true,
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "A" } },
}));
jest.mock("firebase/database", () => ({
  onValue: jest.fn(),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  // O renomear escreve direto, um só `update` na raiz da conta.
  update: jest.fn((r: { caminho: string }, patch: Record<string, unknown>) => {
    mockUpdates.push({ caminho: r.caminho, patch });
    return mockEscrita.resposta();
  }),
}));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

const UID = "A";

beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockUpdates.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockRede.erro = null;
  mockRede.espera = null;
  limiteDaResposta.ms = 15_000;
  carregarConta();
});

/** Nada chegou ao servidor, à caixa, ao ponto de desfazer, ao toast nem a `erros_app`. */
function nadaMudou() {
  expect(mockPacotes).toHaveLength(0);
  expect(mockUpdates).toHaveLength(0);
  expect(mockSnapshot).not.toHaveBeenCalled();
  expect(registrarErro).not.toHaveBeenCalled();
  expect(mostrarToast).not.toHaveBeenCalled();
}

/** Nenhum valor `undefined` em lado nenhum (o RTDB recusa-os). */
function semIndefinidos(valor: unknown, caminho = "patch"): void {
  if (valor === undefined) throw new Error(`${caminho} é undefined`);
  if (Array.isArray(valor)) valor.forEach((v, i) => semIndefinidos(v, `${caminho}[${i}]`));
  else if (valor !== null && typeof valor === "object") {
    for (const [k, v] of Object.entries(valor)) semIndefinidos(v, `${caminho}.${k}`);
  }
}

describe("sem rede ou com registos por enviar", () => {
  it.each([
    ["sem rede", MSG_SEM_REDE],
    ["com a fila por enviar", MSG_FILA_PENDENTE],
  ])(
    "criar, apagar e renomear %s: a frase tal e qual, nada gravado, nada em erros_app",
    async (_n, frase) => {
      mockRede.erro = new Error(frase);
      const esperado = { estado: "recusado", erro: frase };
      expect(await criarItem(UID, "categoriasDespesa", "Viagens")).toEqual(esperado);
      expect(await criarItem(UID, "fontesReceita", "Prémio")).toEqual(esperado);
      expect(await apagarItem(UID, "categoriasDespesa", "Casa")).toEqual(esperado);
      expect(await apagarItem(UID, "fontesReceita", "Extra")).toEqual(esperado);
      expect(await renomearItem(UID, "categoriasDespesa", "Mercado", "Super")).toEqual(esperado);
      expect(await renomearItem(UID, "fontesReceita", "Salário", "Ordenado")).toEqual(esperado);
      nadaMudou();
    },
  );

  it("depois de uma recusa sem rede, a trava não fica presa", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await criarItem(UID, "categoriasDespesa", "Viagens");
    mockRede.erro = null;
    expect((await criarItem(UID, "categoriasDespesa", "Viagens")).estado).toBe("pedido");
  });

  it("o ícone e a cor não pedem rede: vão pela caixa", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    expect(
      (await escolherIconeCategoria(UID, "categoriasDespesa", "Casa", "utensils")).estado,
    ).toBe("pedido");
    expect(
      (await escolherCorCategoria(UID, "categoriasDespesa", "Casa", CORES_GRELHA[2])).estado,
    ).toBe("pedido");
    expect(mockPacotes).toHaveLength(2);
  });
});

describe("configuração por carregar ou com erro", () => {
  it.each([
    ["por carregar", { carregado: false, erro: false }],
    ["com erro", { carregado: true, erro: true }],
  ])("%s: tudo recusa com «não sincronizaram» e nada é gravado", async (_n, estado) => {
    useCfgStore.setState(estado);
    const esperado = { estado: "invalido", erro: MSG_SEM_SINCRONIZAR };
    expect(await criarItem(UID, "categoriasDespesa", "Viagens")).toEqual(esperado);
    expect(await apagarItem(UID, "categoriasDespesa", "Casa")).toEqual(esperado);
    expect(await renomearItem(UID, "categoriasDespesa", "Mercado", "Super")).toEqual(esperado);
    expect(await escolherIconeCategoria(UID, "categoriasDespesa", "Casa", "utensils")).toEqual(
      esperado,
    );
    expect(await escolherCorCategoria(UID, "fontesReceita", "Extra", CORES_GRELHA[0])).toEqual(
      esperado,
    );
    nadaMudou();
  });
});

describe("criar", () => {
  it("grava a lista inteira com o nome aparado e avisa", async () => {
    const avisar = jest.fn();
    expect(await criarItem(UID, "categoriasDespesa", "  Viagens ", avisar)).toEqual({
      estado: "pedido",
    });
    expect(mockPacotes).toEqual([
      { "cfg/categoriasDespesa": ["Mercado", "Casa", "Lazer", "Viagens"] },
    ]);
    expect(avisar).toHaveBeenCalledWith("Viagens registado");
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
  });

  it("uma fonte grava a lista das fontes", async () => {
    await criarItem(UID, "fontesReceita", "Prémio", jest.fn());
    expect(mockPacotes).toEqual([{ "cfg/fontesReceita": ["Salário", "Extra", "Prémio"] }]);
  });

  it("nome vazio ou só espaços: «Escreva um nome primeiro.»", async () => {
    for (const nome of ["", "   "]) {
      expect(await criarItem(UID, "categoriasDespesa", nome)).toEqual({
        estado: "invalido",
        erro: "Escreva um nome primeiro.",
      });
    }
    nadaMudou();
  });

  it.each([".", "#", "$", "[", "]", "/"])("recusa o nome com «%s»", async (c) => {
    expect(await criarItem(UID, "categoriasDespesa", `Casa${c}Jardim`)).toEqual({
      estado: "invalido",
      erro: "O nome não pode ter . # $ [ ] nem barra.",
    });
    nadaMudou();
  });

  it("recusa o nome repetido (também com espaços à volta)", async () => {
    for (const nome of ["Casa", "  Casa "]) {
      expect(await criarItem(UID, "categoriasDespesa", nome)).toEqual({
        estado: "invalido",
        erro: "Já existe um item com esse nome.",
      });
    }
    // Uma fonte pode ter o nome de uma categoria: as listas são separadas.
    expect((await criarItem(UID, "fontesReceita", "Casa", jest.fn())).estado).toBe("pedido");
    expect(mockPacotes).toHaveLength(1);
  });
});

describe("apagar", () => {
  it("grava a lista sem o item e avisa; o resto fica", async () => {
    const avisar = jest.fn();
    expect(await apagarItem(UID, "categoriasDespesa", "Casa", avisar)).toEqual({
      estado: "pedido",
    });
    // Só a lista: o teto, o ícone, a cor e os lançamentos do nome apagado ficam como estão.
    expect(mockPacotes).toEqual([{ "cfg/categoriasDespesa": ["Mercado", "Lazer"] }]);
    expect(avisar).toHaveBeenCalledWith("Casa apagado");
  });

  it("um item que já não existe", async () => {
    expect(await apagarItem(UID, "categoriasDespesa", "Viagens")).toEqual({
      estado: "invalido",
      erro: "Esta categoria já não existe.",
    });
    expect(await apagarItem(UID, "fontesReceita", "Prémio")).toEqual({
      estado: "invalido",
      erro: "Esta fonte já não existe.",
    });
    nadaMudou();
  });

  it("o último não se apaga", async () => {
    carregarConta({ ...cfgConta(), categoriasDespesa: ["Casa"], fontesReceita: ["Extra"] });
    for (const [lista, nome] of [
      ["categoriasDespesa", "Casa"],
      ["fontesReceita", "Extra"],
    ] as const) {
      expect(await apagarItem(UID, lista, nome)).toEqual({
        estado: "invalido",
        erro: "Tem de ficar pelo menos uma.",
      });
    }
    nadaMudou();
  });
});

describe("renomear: a conta tem de estar toda carregada", () => {
  const stores = [
    ["cfg", useCfgStore],
    ["despesas", useDespesasStore],
    ["despesas fixas", useDespesasFixasStore],
    ["transferências", useTransferenciasStore],
    ["parcelas", useParcelasStore],
    ["veículo", useVeiculoStore],
    ["receitas", useReceitasStore],
  ] as const;

  it.each(stores)("%s por carregar: «não sincronizaram» e nada é gravado", async (_n, store) => {
    (store as { setState: (s: object) => void }).setState({ carregado: false });
    const esperado = { estado: "invalido", erro: MSG_SEM_SINCRONIZAR };
    expect(await renomearItem(UID, "categoriasDespesa", "Mercado", "Super")).toEqual(esperado);
    expect(await renomearItem(UID, "fontesReceita", "Salário", "Ordenado")).toEqual(esperado);
    nadaMudou();
  });

  it.each(stores)("%s com erro: o mesmo", async (_n, store) => {
    (store as { setState: (s: object) => void }).setState({ erro: true });
    expect((await renomearItem(UID, "categoriasDespesa", "Mercado", "Super")).estado).toBe(
      "invalido",
    );
    nadaMudou();
  });
});

describe("renomear", () => {
  // O patch, escrito à mão para a conta acima.
  const PATCH_CATEGORIA = {
    "cfg/categoriasDespesa": ["Supermercado", "Casa", "Lazer"],
    "cfg/categoriaIcone/Supermercado": "shopping-cart",
    "cfg/categoriaIcone/Mercado": null,
    "cfg/categoriaCor/Supermercado": CORES_GRELHA[0],
    "cfg/categoriaCor/Mercado": null,
    "cfg/orcamentos/Supermercado": 30000,
    "cfg/orcamentos/Mercado": null,
    "despesasCorrentes/d1/categoria": "Supermercado",
    "despesasFixas/f1/categoria": "Supermercado",
    "veiculo/despesasFixas/vf1/categoria": "Supermercado",
    "veiculo/despesas/dv1/categoria": "Supermercado",
    "parcelas/p1/categoria": "Supermercado",
  };
  const PATCH_FONTE = {
    "cfg/fontesReceita": ["Ordenado", "Extra"],
    "cfg/categoriaIcone/Ordenado": "banknote",
    "cfg/categoriaIcone/Salário": null,
    "cfg/categoriaCor/Ordenado": CORES_GRELHA[1],
    "cfg/categoriaCor/Salário": null,
    "receitas/r1/fonte": "Ordenado",
  };

  it("uma categoria: UM update na raiz da conta com o patch certo, sem a caixa", async () => {
    const avisar = jest.fn();
    expect(
      await renomearItem(UID, "categoriasDespesa", "Mercado", " Supermercado ", avisar),
    ).toEqual({ estado: "pedido" });
    expect(mockUpdates).toHaveLength(1);
    expect(mockUpdates[0].caminho).toBe("users/A/fin_v5");
    expect(canonico(mockUpdates[0].patch)).toBe(canonico(PATCH_CATEGORIA));
    semIndefinidos(mockUpdates[0].patch);
    // Nada pela caixa de saída; um só ponto de desfazer; o aviso da web.
    expect(mockPacotes).toHaveLength(0);
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(avisar).toHaveBeenCalledWith("Agora chama-se Supermercado");
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("uma fonte: o patch certo, com a receita dela e sem teto", async () => {
    const avisar = jest.fn();
    await renomearItem(UID, "fontesReceita", "Salário", "Ordenado", avisar);
    expect(mockUpdates).toHaveLength(1);
    expect(canonico(mockUpdates[0].patch)).toBe(canonico(PATCH_FONTE));
    semIndefinidos(mockUpdates[0].patch);
    expect(mockPacotes).toHaveLength(0);
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    expect(avisar).toHaveBeenCalledWith("Agora chama-se Ordenado");
  });

  it("é, byte a byte, o patch do serviço da web para a mesma conta", async () => {
    await renomearItem(UID, "categoriasDespesa", "Mercado", "Supermercado", jest.fn());
    await renomearItem(UID, "fontesReceita", "Salário", "Ordenado", jest.fn());
    const nativa = mockUpdates.map((u) => canonico(u.patch));
    mockUpdates.length = 0;
    // O serviço da web, chamado direto, sobre a mesma conta.
    const cfg = useCfgStore.getState().cfg;
    await renomearCategoria(UID, cfg, "categoriasDespesa", "Mercado", "Supermercado");
    await renomearFonte(UID, cfg, "Salário", "Ordenado");
    expect(mockUpdates.map((u) => canonico(u.patch))).toEqual(nativa);
  });

  it("um item sem ícone, cor nem teto leva a lista e a cor que já tinha (a bolha não muda)", async () => {
    const cfg = useCfgStore.getState().cfg;
    const antes = corDaCategoriaVisual(cfg, "Lazer");
    // Sem isto a cor vinha do nome novo, que dá outra.
    expect(corDaCategoriaVisual(cfg, "Cinema")).not.toBe(antes);
    await renomearItem(UID, "categoriasDespesa", "Lazer", "Cinema", jest.fn());
    expect(mockUpdates).toHaveLength(1);
    expect(mockUpdates[0].patch).toEqual({
      "cfg/categoriasDespesa": ["Mercado", "Casa", "Cinema"],
      "cfg/categoriaCor/Cinema": antes,
      "cfg/categoriaCor/Lazer": null,
    });
  });

  it("recusas: não existe, o mesmo nome, repetido, vazio, com barra", async () => {
    const casos: [string, string, string][] = [
      ["Viagens", "Voos", "Esta categoria já não existe."],
      ["Mercado", "Mercado", "O nome é o mesmo."],
      ["Mercado", "Casa", "Já existe um item com esse nome."],
      ["Mercado", "   ", "Nome vazio."],
      ["Mercado", "Super/Mercado", "O nome não pode ter . # $ [ ] nem barra."],
    ];
    for (const [de, para, erro] of casos) {
      expect(await renomearItem(UID, "categoriasDespesa", de, para)).toEqual({
        estado: "invalido",
        erro,
      });
    }
    expect(await renomearItem(UID, "fontesReceita", "Prémio", "X")).toEqual({
      estado: "invalido",
      erro: "Esta fonte já não existe.",
    });
    nadaMudou();
  });

  it("o servidor recusa dentro do limite: a frase, e o erro vai para erros_app", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("Sem permissão para isto."));
    expect(await renomearItem(UID, "categoriasDespesa", "Mercado", "Super", jest.fn())).toEqual({
      estado: "recusado",
      erro: "Sem permissão para isto.",
    });
    expect(registrarErro).toHaveBeenCalledTimes(1);
  });
});

describe("um pedido de cada vez", () => {
  it("um segundo pedido enquanto o primeiro espera pela rede diz «em curso»", async () => {
    let soltar: () => void = () => {};
    mockRede.espera = new Promise<void>((r) => (soltar = r));
    const primeiro = criarItem(UID, "categoriasDespesa", "Viagens", jest.fn());
    expect(await criarItem(UID, "fontesReceita", "Prémio")).toEqual({
      estado: "invalido",
      erro: "Há um pedido de categorias em curso. Aguarde.",
    });
    expect(await apagarItem(UID, "categoriasDespesa", "Casa")).toEqual({
      estado: "invalido",
      erro: "Há um pedido de categorias em curso. Aguarde.",
    });
    soltar();
    expect((await primeiro).estado).toBe("pedido");
    expect(mockPacotes).toHaveLength(1);
    // Acabou: o seguinte já entra.
    mockRede.espera = null;
    expect((await criarItem(UID, "fontesReceita", "Prémio", jest.fn())).estado).toBe("pedido");
  });

  it("sem resposta do servidor: a trava só sai quando a resposta chegar", async () => {
    limiteDaResposta.ms = 20;
    let responder: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (responder = r));
    const avisar = jest.fn();
    expect(await renomearItem(UID, "categoriasDespesa", "Mercado", "Super", avisar)).toEqual({
      estado: "pedido",
    });
    expect(mostrarToast).toHaveBeenCalledWith(
      "Sem resposta do servidor. Confira o nome antes de o renomear outra vez.",
    );
    expect(avisar).not.toHaveBeenCalled();
    // Enquanto a resposta não chega nenhum pedido entra (o nome pode estar a mudar no servidor).
    mockEscrita.resposta = () => Promise.resolve();
    expect(await criarItem(UID, "categoriasDespesa", "Viagens")).toEqual({
      estado: "invalido",
      erro: "Há um pedido de categorias em curso. Aguarde.",
    });
    expect(mockPacotes).toHaveLength(0);
    // A resposta chega: o aviso de sucesso diz-se e o pedido seguinte já entra.
    responder();
    await new Promise((r) => setTimeout(r, 0));
    expect(avisar).toHaveBeenCalledWith("Agora chama-se Super");
    expect((await criarItem(UID, "fontesReceita", "Prémio", jest.fn())).estado).toBe("pedido");
  });

  it("sem resposta e depois uma recusa tardia: toast com a frase e a trava sai", async () => {
    limiteDaResposta.ms = 20;
    let recusar: (e: Error) => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((_r, rej) => (recusar = rej));
    await renomearItem(UID, "categoriasDespesa", "Mercado", "Super", jest.fn());
    recusar(new Error("Sem permissão para isto."));
    await new Promise((r) => setTimeout(r, 0));
    expect(mostrarToast).toHaveBeenCalledWith("Sem permissão para isto.");
    mockEscrita.resposta = () => Promise.resolve();
    expect((await criarItem(UID, "fontesReceita", "Prémio", jest.fn())).estado).toBe("pedido");
  });
});

describe("ícone e cor", () => {
  it("o ícone grava um valor absoluto numa só posição, sem aviso de sucesso", async () => {
    const avisar = jest.fn();
    expect(
      await escolherIconeCategoria(UID, "categoriasDespesa", "Casa", "shopping-cart", avisar),
    ).toEqual({ estado: "pedido" });
    expect(mockPacotes).toEqual([{ "cfg/categoriaIcone/Casa": "shopping-cart" }]);
    expect(avisar).not.toHaveBeenCalled();
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
  });

  it("«Sem ícone» e «Cor automática» (null) apagam a escolha", async () => {
    await escolherIconeCategoria(UID, "fontesReceita", "Salário", null);
    await escolherCorCategoria(UID, "fontesReceita", "Salário", null);
    expect(mockPacotes).toEqual([
      { "cfg/categoriaIcone/Salário": null },
      { "cfg/categoriaCor/Salário": null },
    ]);
  });

  it("recusa um ícone que não é da lista e uma cor que não é da grelha", async () => {
    expect(await escolherIconeCategoria(UID, "categoriasDespesa", "Casa", "xyz")).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    expect(await escolherCorCategoria(UID, "categoriasDespesa", "Casa", "#123456")).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    nadaMudou();
  });

  it("um nome fora da lista: «já não existe»", async () => {
    expect(await escolherIconeCategoria(UID, "categoriasDespesa", "Viagens", "utensils")).toEqual({
      estado: "invalido",
      erro: "Esta categoria já não existe.",
    });
    expect(await escolherCorCategoria(UID, "fontesReceita", "Casa", CORES_GRELHA[0])).toEqual({
      estado: "invalido",
      erro: "Esta fonte já não existe.",
    });
    nadaMudou();
  });

  it("um nome com barra (a web deixava criá-lo) recusa antes de gravar", async () => {
    carregarConta({ ...cfgConta(), categoriasDespesa: ["Mercado", "Casa/Jardim"] });
    expect(
      await escolherIconeCategoria(UID, "categoriasDespesa", "Casa/Jardim", "utensils"),
    ).toEqual({ estado: "invalido", erro: MSG_NOME_COMO_CHAVE });
    expect(
      await escolherCorCategoria(UID, "categoriasDespesa", "Casa/Jardim", CORES_GRELHA[0]),
    ).toEqual({ estado: "invalido", erro: MSG_NOME_COMO_CHAVE });
    nadaMudou();
  });

  it("o verde só passa nas fontes de receita", async () => {
    const verde = CORES_GRELHA_FONTE[0];
    expect(CORES_GRELHA).not.toContain(verde);
    expect(await escolherCorCategoria(UID, "categoriasDespesa", "Casa", verde)).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    expect(mockPacotes).toHaveLength(0);
    expect((await escolherCorCategoria(UID, "fontesReceita", "Extra", verde)).estado).toBe(
      "pedido",
    );
    expect(mockPacotes).toEqual([{ "cfg/categoriaCor/Extra": verde }]);
    // Uma fonte também aceita as cores da grelha normal.
    expect(
      (await escolherCorCategoria(UID, "fontesReceita", "Extra", CORES_GRELHA[3])).estado,
    ).toBe("pedido");
  });

  it("reenviar dá o mesmo pacote (valor absoluto)", async () => {
    await escolherCorCategoria(UID, "categoriasDespesa", "Casa", CORES_GRELHA[4]);
    await escolherCorCategoria(UID, "categoriasDespesa", "Casa", CORES_GRELHA[4]);
    expect(mockPacotes[0]).toEqual(mockPacotes[1]);
  });
});
