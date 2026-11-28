// A vitrine dos componentes é só da variante development: na produção o Metro não a vê.
// A prova final é o `expo export` com `APP_VARIANT=production` (ver docs/movel.md).
import path from "node:path";

function blockListDa(variante: string | undefined): RegExp[] {
  const antes = process.env.APP_VARIANT;
  if (variante === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variante;
  try {
    let lista: RegExp[] = [];
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const config = require("./metro.config.js") as { resolver: { blockList: RegExp[] } };
      lista = config.resolver.blockList;
    });
    return lista;
  } finally {
    if (antes === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = antes;
  }
}

const bloqueia = (lista: RegExp[], ficheiro: string) =>
  lista.some((r) => r.test(path.resolve(__dirname, ficheiro)));

describe("metro.config: vitrine e ecrã de prova fora da produção", () => {
  it("na produção bloqueia as rotas e as pastas da vitrine e da prova, e só elas", () => {
    const lista = blockListDa("production");
    expect(bloqueia(lista, "app/vitrine.tsx")).toBe(true);
    expect(bloqueia(lista, "dev/vitrine/indice.tsx")).toBe(true);
    expect(bloqueia(lista, "app/prova.tsx")).toBe(true);
    expect(bloqueia(lista, "prova/EcraProva.tsx")).toBe(true);
    expect(bloqueia(lista, "app/(conta)/(abas)/index.tsx")).toBe(false);
    expect(bloqueia(lista, "ecras/EcraCaixaDeSaida.tsx")).toBe(false);
    expect(bloqueia(lista, "componentes/Botao.tsx")).toBe(false);
  });

  it("em development (ou sem variante) existem", () => {
    for (const variante of ["development", undefined]) {
      const lista = blockListDa(variante);
      expect(bloqueia(lista, "app/vitrine.tsx")).toBe(false);
      expect(bloqueia(lista, "dev/vitrine/indice.tsx")).toBe(false);
      expect(bloqueia(lista, "app/prova.tsx")).toBe(false);
      expect(bloqueia(lista, "prova/EcraProva.tsx")).toBe(false);
    }
  });
});

describe("metro.config: a caixa de saída só se liga na nativa", () => {
  const src = path.resolve(__dirname, "../src");
  const resolver = () => {
    let r: (c: unknown, nome: string, p: string) => { type: string; filePath: string } = () => {
      throw new Error("sem resolver");
    };
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      r = require("./metro.config.js").resolver.resolveRequest;
    });
    return r;
  };
  // O Metro resolve primeiro o ficheiro de `src/` e depois troca-o; aqui o resolvedor de baixo
  // devolve o caminho de `src/` como o Metro faria.
  const contexto = {
    resolveRequest: (_c: unknown, nome: string) => ({
      type: "sourceFile",
      filePath: `${nome}.ts`,
    }),
  };

  it.each([
    ["services/plataformaOutbox", "substitutos/plataformaOutbox.native.ts"],
    ["services/localAtual", "substitutos/localAtual.native.ts"],
    ["services/firebase", "substitutos/firebase.native.ts"],
    ["stores/persistenciaAdiada", "substitutos/persistenciaAdiada.native.ts"],
  ])("%s é trocado pelo substituto nativo", (nome, substituto) => {
    const r = resolver()(contexto, `@partilhado/${nome}`, "ios");
    expect(r.filePath).toBe(path.resolve(__dirname, substituto));
  });

  it("o resto de src/ não é trocado", () => {
    const r = resolver()(contexto, "@partilhado/services/outbox", "ios");
    expect(r.filePath).toBe(path.join(src, "services/outbox.ts"));
  });
});

describe("metro.config: os dados do modo demo ficam fora da produção", () => {
  const resolverDemo = (variante: string | undefined) => {
    const antes = process.env.APP_VARIANT;
    if (variante === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = variante;
    try {
      let r: (c: unknown, nome: string, p: string) => { type: string } = () => {
        throw new Error("sem resolver");
      };
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        r = require("./metro.config.js").resolver.resolveRequest;
      });
      const contexto = {
        resolveRequest: (_c: unknown, nome: string) => ({
          type: "sourceFile",
          filePath: path.resolve(__dirname, nome),
        }),
      };
      return {
        demo: r(contexto, "dev/demo/demo.ts", "ios").type,
        guarda: r(contexto, "sessao/modoDemo.ts", "ios").type,
      };
    } finally {
      if (antes === undefined) delete process.env.APP_VARIANT;
      else process.env.APP_VARIANT = antes;
    }
  };

  it("na produção `dev/demo/` resolve para um módulo vazio; a guarda fica", () => {
    expect(resolverDemo("production")).toEqual({ demo: "empty", guarda: "sourceFile" });
  });

  it("em development (ou sem variante) existe", () => {
    for (const v of ["development", undefined])
      expect(resolverDemo(v)).toEqual({ demo: "sourceFile", guarda: "sourceFile" });
  });
});
