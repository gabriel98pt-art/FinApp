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

describe("metro.config: vitrine fora da produção", () => {
  it("na produção bloqueia a rota e a pasta da vitrine, e só elas", () => {
    const lista = blockListDa("production");
    expect(bloqueia(lista, "app/vitrine.tsx")).toBe(true);
    expect(bloqueia(lista, "dev/vitrine/indice.tsx")).toBe(true);
    expect(bloqueia(lista, "app/index.tsx")).toBe(false);
    expect(bloqueia(lista, "componentes/Botao.tsx")).toBe(false);
  });

  it("em development (ou sem variante) a vitrine existe", () => {
    for (const variante of ["development", undefined]) {
      const lista = blockListDa(variante);
      expect(bloqueia(lista, "app/vitrine.tsx")).toBe(false);
      expect(bloqueia(lista, "dev/vitrine/indice.tsx")).toBe(false);
    }
  });
});
