import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import { lerMensagem, MAX_BYTES_MENSAGEM, MAX_CARACTERES_ITEM } from "./mensagemLeitor";

const item = { str: "x", transform: [0, 0, 0, 0, 1, 2] };
const itensDe = (n: number) => Array.from({ length: n }, () => item);

describe("lerMensagem", () => {
  it("aceita pronto, progresso, itens e erro", () => {
    expect(lerMensagem('{"tipo":"pronto"}')).toEqual({ tipo: "pronto" });
    expect(lerMensagem('{"tipo":"progresso","id":1,"pagina":3,"total":13}')).toEqual({
      tipo: "progresso",
      id: 1,
      pagina: 3,
      total: 13,
    });
    expect(lerMensagem(JSON.stringify({ tipo: "itens", id: 1, paginas: [[item]] }))).toEqual({
      tipo: "itens",
      id: 1,
      paginas: [[item]],
    });
    expect(lerMensagem('{"tipo":"erro","id":2,"mensagem":"falhou"}')).toEqual({
      tipo: "erro",
      id: 2,
      mensagem: "falhou",
    });
    expect(lerMensagem('{"tipo":"erro","id":2,"mensagem":"x","codigo":"paginas"}')).toEqual({
      tipo: "erro",
      id: 2,
      mensagem: "x",
      codigo: "paginas",
    });
  });

  it("recusa lixo, JSON inválido e itens malformados", () => {
    expect(lerMensagem("não é json")).toBeNull();
    expect(lerMensagem("3")).toBeNull();
    expect(lerMensagem('{"tipo":"itens","id":1}')).toBeNull();
    expect(lerMensagem('{"tipo":"itens","paginas":[]}')).toBeNull();
    expect(
      lerMensagem(
        JSON.stringify({ tipo: "itens", id: 1, paginas: [[{ str: "x", transform: [1] }]] }),
      ),
    ).toBeNull();
    expect(
      lerMensagem('{"tipo":"itens","id":1,"paginas":[[{"str":1,"transform":[0,0,0,0,0,0]}]]}'),
    ).toBeNull();
    expect(lerMensagem('{"tipo":"outro","id":1}')).toBeNull();
    expect(lerMensagem('{"tipo":"itens","id":1.5,"paginas":[]}')).toBeNull();
  });

  it("um código desconhecido é ignorado e a mensagem de erro é cortada", () => {
    const m = lerMensagem(
      JSON.stringify({ tipo: "erro", id: 1, codigo: "tempo", mensagem: "m".repeat(5000) }),
    );
    expect(m).toEqual({ tipo: "erro", id: 1, mensagem: "m".repeat(200) });
  });

  describe("progresso", () => {
    const p = (pagina: unknown, total: unknown, id: unknown = 1) =>
      lerMensagem(JSON.stringify({ tipo: "progresso", id, pagina, total }));
    it("valida a página e o total", () => {
      expect(p(1, 1)).not.toBeNull();
      expect(p(60, 60)).not.toBeNull();
      expect(p(0, 5)).toBeNull();
      expect(p(6, 5)).toBeNull();
      expect(p(1, 61)).toBeNull();
      expect(p(1, 0)).toBeNull();
      expect(p(1.5, 5)).toBeNull();
      expect(p("1", 5)).toBeNull();
      expect(p(1, 5, "x")).toBeNull();
      expect(p(null, null)).toBeNull();
    });
  });

  describe("limites das páginas e dos itens", () => {
    const itens = (paginas: unknown) =>
      lerMensagem(JSON.stringify({ tipo: "itens", id: 1, paginas }));

    it("aceita até 60 páginas e recusa 61", () => {
      expect(itens(Array.from({ length: LIMITES_IMPORTACAO.paginasPdf }, () => []))).not.toBeNull();
      expect(itens(Array.from({ length: LIMITES_IMPORTACAO.paginasPdf + 1 }, () => []))).toBeNull();
    });

    it("aceita 150000 itens no documento inteiro e recusa mais um", () => {
      const cheia = itensDe(LIMITES_IMPORTACAO.itensPdf / 2);
      expect(itens([cheia, cheia])).not.toBeNull();
      expect(itens([cheia, cheia, [item]])).toBeNull();
    });

    it("aceita um texto de 1000 caracteres e recusa 1001", () => {
      const com = (n: number) => itens([[{ str: "a".repeat(n), transform: item.transform }]]);
      expect(com(MAX_CARACTERES_ITEM)).not.toBeNull();
      expect(com(MAX_CARACTERES_ITEM + 1)).toBeNull();
    });

    it("recusa números que não são finitos nas coordenadas", () => {
      expect(itens([[{ str: "x", transform: [0, 0, 0, 0, null, 2] }]])).toBeNull();
      expect(itens([[{ str: "x", transform: [0, 0, 0, 0, 1, "2"] }]])).toBeNull();
    });
  });

  it("copia só {str, transform} dos itens (campos a mais não passam)", () => {
    const m = lerMensagem(
      JSON.stringify({
        tipo: "itens",
        id: 1,
        paginas: [[{ ...item, hasEOL: true, fontName: "g_d0_f1", width: 10 }]],
      }),
    );
    expect(m).toEqual({ tipo: "itens", id: 1, paginas: [[item]] });
    expect(Object.keys((m as { paginas: object[][] }).paginas[0][0])).toEqual(["str", "transform"]);
  });

  it("recusa uma mensagem acima do teto SEM a ler", () => {
    const parse = jest.spyOn(JSON, "parse");
    const grande = '{"tipo":"pronto"}' + " ".repeat(MAX_BYTES_MENSAGEM);
    expect(lerMensagem(grande)).toBeNull();
    expect(parse).not.toHaveBeenCalled();
    parse.mockRestore();
    // No teto exato ainda se lê.
    expect(lerMensagem('{"tipo":"pronto"}' + " ".repeat(MAX_BYTES_MENSAGEM - 17))).toEqual({
      tipo: "pronto",
    });
  });
});
