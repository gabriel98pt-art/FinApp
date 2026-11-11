import {
  lerLinkRegisto,
  lerTextoDoLink,
  lerValorDoLink,
  MAX_DESCRICAO,
  TETO_VALOR_CENTIMOS,
} from "./linkRegisto";

const pedido = (url: string) => {
  const r = lerLinkRegisto(url);
  if (!r.ehRegisto) throw new Error(`não é um link do registo: ${url}`);
  return r.pedido;
};

describe("lerLinkRegisto: o tipo", () => {
  it.each(["despesa", "receita", "carga", "despesaVeiculo"] as const)("abre %s", (tipo) => {
    expect(pedido(`finapp://registo/${tipo}`)).toEqual({ tipo });
    expect(pedido(`finapp-dev://registo/${tipo}`)).toEqual({ tipo });
  });

  it("aceita as formas do mesmo endereço (barra final, uma barra, endereço em maiúsculas)", () => {
    expect(pedido("finapp://registo/despesa/")).toEqual({ tipo: "despesa" });
    expect(pedido("finapp:/registo/despesa")).toEqual({ tipo: "despesa" });
    expect(pedido("finapp:///registo/despesa")).toEqual({ tipo: "despesa" });
    expect(pedido("FINAPP://Registo/despesa")).toEqual({ tipo: "despesa" });
    expect(pedido("finapp://registo/despesa#qualquer")).toEqual({ tipo: "despesa" });
  });

  it("tipo desconhecido, em falta, com maiúsculas ou com caminho a mais: é nosso, mas nada abre", () => {
    for (const url of [
      "finapp://registo",
      "finapp://registo/",
      "finapp://registo/transferencia",
      "finapp://registo/Despesa",
      "finapp://registo/despesa/extra",
      "finapp://registo/..%2Fdespesa",
      "finapp://registo/despesa%00",
      "finapp://registo//",
      "finapp://registo/?valor=10",
    ]) {
      expect(lerLinkRegisto(url)).toEqual({ ehRegisto: true, pedido: null });
    }
  });

  it("outros links não são do registo (seguem para o router tal como vieram)", () => {
    for (const url of [
      "",
      "lixo",
      "finapp://",
      "finapp://definicoes",
      "finapp://registos/despesa",
      "finapp://outro/registo/despesa",
      "exp+finapp://expo-development-client/?url=http%3A%2F%2F192.168.1.2%3A8081",
      "https://exemplo.pt/registo/despesa?valor=10",
    ]) {
      expect(lerLinkRegisto(url)).toEqual({ ehRegisto: false });
    }
  });
});

describe("lerValorDoLink", () => {
  it("aceita decimais limpos com ponto ou vírgula e devolve cêntimos", () => {
    expect(lerValorDoLink("12,50")).toBe(1250);
    expect(lerValorDoLink("12.50")).toBe(1250);
    expect(lerValorDoLink("12,5")).toBe(1250);
    expect(lerValorDoLink("12.5")).toBe(1250);
    expect(lerValorDoLink("12")).toBe(1200);
    expect(lerValorDoLink("0,01")).toBe(1);
    expect(lerValorDoLink("0.5")).toBe(50);
    expect(lerValorDoLink("007")).toBe(700);
    expect(lerValorDoLink(" 3,10 ")).toBe(310);
    expect(lerValorDoLink("12,50\n")).toBe(1250);
    expect(lerValorDoLink("1000000")).toBe(TETO_VALOR_CENTIMOS);
    expect(lerValorDoLink("1000000,00")).toBe(TETO_VALOR_CENTIMOS);
  });

  it("recusa tudo o que não é um decimal limpo", () => {
    for (const mau of [
      "",
      " ",
      "abc",
      "NaN",
      "Infinity",
      "-5",
      "+5",
      "0",
      "0,00",
      "0.00",
      "00",
      ",5",
      ".5",
      "5,",
      "5.",
      "1.234",
      "1,234",
      "1.234,56",
      "1,234.56",
      "12,345",
      "12,50,3",
      "12..5",
      "1e3",
      "0x10",
      "12abc",
      "€12",
      "12 €",
      "12 50",
      "(12)",
      "٣,٥٠",
      "１２",
      "12,50\u0000",
      "1000000,01",
      "99999999",
      "9".repeat(400),
      `${"9".repeat(300)},99`,
    ]) {
      expect([mau, lerValorDoLink(mau)]).toEqual([mau, null]);
    }
  });

  it("o teto é exato", () => {
    expect(lerValorDoLink("999999,99")).toBe(99_999_999);
    expect(lerValorDoLink("1000000,01")).toBeNull();
  });
});

describe("lerTextoDoLink", () => {
  it("apara e junta espaços e mudanças de linha", () => {
    expect(lerTextoDoLink("  Café   Central ")).toBe("Café Central");
    expect(lerTextoDoLink("linha1\nlinha2\t\tfim")).toBe("linha1 linha2 fim");
  });

  it("recusa vazio, só espaços, grande de mais e controlo invisível", () => {
    expect(lerTextoDoLink("")).toBeNull();
    expect(lerTextoDoLink(" \n\t ")).toBeNull();
    expect(lerTextoDoLink("a".repeat(MAX_DESCRICAO))).toBe("a".repeat(MAX_DESCRICAO));
    expect(lerTextoDoLink("a".repeat(MAX_DESCRICAO + 1))).toBeNull();
    expect(lerTextoDoLink("a".repeat(100_000))).toBeNull();
    expect(lerTextoDoLink("a\u0000b")).toBeNull();
    expect(lerTextoDoLink("a\u0007b")).toBeNull();
    expect(lerTextoDoLink("a\u007fb")).toBeNull();
    expect(lerTextoDoLink("a‮b")).toBeNull();
    expect(lerTextoDoLink("a​b")).toBeNull();
    expect(lerTextoDoLink("a⁦b")).toBeNull();
  });

  // Invisíveis que ficam fora dos intervalos de controlo e de formatação: um teste por caractere.
  it.each([
    ["marca de letra árabe U+061C", "؜"],
    ["hífen suave U+00AD", "­"],
    ["junção de grafemas U+034F", "͏"],
    ["preenchimento hangul U+3164", "ㅤ"],
    ["tag U+E0000 (par de substitutos)", String.fromCodePoint(0xe0000)],
    ["tag U+E0020 (espaço de tag)", String.fromCodePoint(0xe0020)],
    ["tag U+E0041 (A de tag)", String.fromCodePoint(0xe0041)],
    ["tag U+E007F (cancelar tag)", String.fromCodePoint(0xe007f)],
  ])("recusa %s, no meio, no início e no fim", (_nome, c) => {
    expect(lerTextoDoLink(`a${c}b`)).toBeNull();
    expect(lerTextoDoLink(`${c}Loja`)).toBeNull();
    expect(lerTextoDoLink(`Loja${c}`)).toBeNull();
  });

  it("os tags começam num par de substitutos 0xDB40 e o par recusa-se mesmo sozinho", () => {
    expect(String.fromCodePoint(0xe0000).charCodeAt(0)).toBe(0xdb40);
    expect(String.fromCodePoint(0xe007f).charCodeAt(0)).toBe(0xdb40);
    expect(lerTextoDoLink("\udb40")).toBeNull();
  });

  it("os invisíveis também são recusados quando chegam no link, e o outro campo salva-se", () => {
    expect(pedido("finapp://registo/despesa?descricao=a%CD%8Fb&comerciante=Loja")).toEqual({
      tipo: "despesa",
      descricao: "Loja",
    });
    expect(pedido("finapp://registo/despesa?descricao=a%F3%A0%80%80b")).toEqual({
      tipo: "despesa",
    });
  });

  it("guarda como texto o que parece HTML, e acentos e emojis (nada é interpretado)", () => {
    expect(lerTextoDoLink("<b>Loja</b> & Cia")).toBe("<b>Loja</b> & Cia");
    expect(lerTextoDoLink("Pastelaria São João ☕")).toBe("Pastelaria São João ☕");
  });
});

describe("lerLinkRegisto: parâmetros", () => {
  it("valor com vírgula ou ponto e descrição pré-preenchem", () => {
    expect(pedido("finapp://registo/despesa?valor=12,50&descricao=Teste")).toEqual({
      tipo: "despesa",
      valor: 1250,
      descricao: "Teste",
    });
    expect(
      pedido("finapp://registo/receita?valor=100.5&descricao=Pr%C3%A9mio%20Caf%C3%A9"),
    ).toEqual({ tipo: "receita", valor: 10050, descricao: "Prémio Café" });
    expect(pedido("finapp://registo/despesa?valor=12%2C50")).toEqual({
      tipo: "despesa",
      valor: 1250,
    });
  });

  it("o + vale um espaço, como nos formulários", () => {
    expect(pedido("finapp://registo/despesa?descricao=Café+da+manhã")).toEqual({
      tipo: "despesa",
      descricao: "Café da manhã",
    });
  });

  it("comerciante serve de descrição; descricao manda quando as duas vêm", () => {
    expect(pedido("finapp://registo/despesa?comerciante=Continente")).toEqual({
      tipo: "despesa",
      descricao: "Continente",
    });
    expect(pedido("finapp://registo/despesa?descricao=A&comerciante=B")).toEqual({
      tipo: "despesa",
      descricao: "A",
    });
    // Descrição inválida: cai para o comerciante.
    expect(pedido(`finapp://registo/despesa?descricao=%00&comerciante=B`)).toEqual({
      tipo: "despesa",
      descricao: "B",
    });
  });

  it("campos inválidos ignoram-se um a um, sem partir a abertura", () => {
    expect(pedido("finapp://registo/despesa?valor=abc&descricao=Ok")).toEqual({
      tipo: "despesa",
      descricao: "Ok",
    });
    expect(pedido("finapp://registo/despesa?valor=12,50&descricao=")).toEqual({
      tipo: "despesa",
      valor: 1250,
    });
    expect(pedido("finapp://registo/despesa?valor=NaN&descricao=%00")).toEqual({
      tipo: "despesa",
    });
    expect(pedido("finapp://registo/despesa?valor=99999999999999999999")).toEqual({
      tipo: "despesa",
    });
  });

  it("o abastecimento só leva o valor (não tem descrição)", () => {
    expect(pedido("finapp://registo/carga?valor=20&descricao=Ionity")).toEqual({
      tipo: "carga",
      valor: 2000,
    });
    expect(pedido("finapp://registo/despesaVeiculo?valor=20&descricao=Revisão")).toEqual({
      tipo: "despesaVeiculo",
      valor: 2000,
      descricao: "Revisão",
    });
  });

  it("um parâmetro repetido é ambíguo e ignora-se; os outros seguem", () => {
    expect(pedido("finapp://registo/despesa?valor=1&valor=2&descricao=Ok")).toEqual({
      tipo: "despesa",
      descricao: "Ok",
    });
    expect(pedido("finapp://registo/despesa?valor=1&descricao=A&descricao=B")).toEqual({
      tipo: "despesa",
      valor: 100,
    });
    expect(pedido("finapp://registo/despesa?valor=1&valor=1")).toEqual({ tipo: "despesa" });
  });

  it("não lê nada além de valor, descricao e comerciante (nem categoria, conta, tipo ou data)", () => {
    expect(
      pedido(
        "finapp://registo/despesa?categoria=Lazer&conta=Cartão&cartao=X&data=2020-01-01&tipo=receita&fonte=Y&id=1",
      ),
    ).toEqual({ tipo: "despesa" });
    expect(pedido("finapp://registo/despesa?__proto__=x&constructor=y&valor=2")).toEqual({
      tipo: "despesa",
      valor: 200,
    });
  });

  it("percentagens mal formadas e símbolos estranhos não rebentam", () => {
    for (const url of [
      "finapp://registo/despesa?valor=%",
      "finapp://registo/despesa?valor=%E0%A4%A",
      "finapp://registo/despesa?descricao=%ZZ",
      "finapp://registo/despesa?%=1",
      "finapp://registo/despesa?&&&=&=&",
      "finapp://registo/despesa?valor",
      "finapp://registo/despesa?=12",
      "finapp://registo/despesa??valor=1",
      "finapp://registo/despesa?valor==1",
    ]) {
      expect(pedido(url)).toEqual({ tipo: "despesa" });
    }
    expect(pedido("finapp://registo/despesa?descricao=%F0%9F%A5%90%20p%C3%A3o")).toEqual({
      tipo: "despesa",
      descricao: "🥐 pão",
    });
  });

  it("cadeias enormes: parâmetro, URL inteiro e número de parâmetros", () => {
    const grande = "a".repeat(5000);
    expect(pedido(`finapp://registo/despesa?descricao=${grande}&valor=3`)).toEqual({
      tipo: "despesa",
    });
    expect(pedido(`finapp://registo/despesa?valor=3&x=${"y".repeat(3000)}`)).toEqual({
      tipo: "despesa",
    });
    // Mais de 20 parâmetros: nenhum campo é lido, venha o valor antes ou depois do lixo.
    const muitos = Array.from({ length: 50 }, (_, i) => `p${i}=1`).join("&");
    expect(pedido(`finapp://registo/despesa?${muitos}&valor=5`)).toEqual({ tipo: "despesa" });
    expect(pedido(`finapp://registo/despesa?valor=5&${muitos}`)).toEqual({ tipo: "despesa" });
    const vinte = Array.from({ length: 19 }, (_, i) => `p${i}=1`).join("&");
    expect(pedido(`finapp://registo/despesa?valor=5&${vinte}`)).toEqual({
      tipo: "despesa",
      valor: 500,
    });
    expect(pedido(`finapp://registo/despesa?valor=5&${vinte}&x=1`)).toEqual({ tipo: "despesa" });
    // O tipo desconhecido com um URL gigante continua a não abrir nada.
    expect(lerLinkRegisto(`finapp://registo/${grande}?valor=1`)).toEqual({
      ehRegisto: true,
      pedido: null,
    });
  });

  it("o fragmento (#) não entra nos parâmetros", () => {
    expect(pedido("finapp://registo/despesa?valor=3#valor=9")).toEqual({
      tipo: "despesa",
      valor: 300,
    });
    expect(pedido("finapp://registo/despesa?descricao=a%23b")).toEqual({
      tipo: "despesa",
      descricao: "a#b",
    });
  });
});
