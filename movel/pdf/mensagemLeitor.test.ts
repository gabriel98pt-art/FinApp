import { lerMensagem } from "./mensagemLeitor";

const item = { str: "x", transform: [0, 0, 0, 0, 1, 2] };

describe("lerMensagem", () => {
  it("aceita pronto, itens e erro", () => {
    expect(lerMensagem('{"tipo":"pronto"}')).toEqual({ tipo: "pronto" });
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
  });
});
