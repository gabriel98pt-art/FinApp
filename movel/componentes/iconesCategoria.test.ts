import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ICONES_CATEGORIA, iconePorId } from "./iconesCategoria";

/** Os ids da lista da web (`src/constants/aparenciaCategoria.ts`), lidos do texto: o ficheiro
 *  importa o `lucide-react` (DOM) e não corre aqui. */
function idsDaWeb(): string[] {
  const origem = readFileSync(join(__dirname, "../../src/constants/aparenciaCategoria.ts"), "utf8");
  const lista = origem.slice(origem.indexOf("export const ICONES_CATEGORIA"));
  return [...lista.slice(0, lista.indexOf("];")).matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);
}

describe("ICONES_CATEGORIA", () => {
  it("tem os mesmos ids, pela mesma ordem, que a lista da web", () => {
    expect(ICONES_CATEGORIA.map((i) => i.id)).toEqual(idsDaWeb());
  });

  it("não repete ids e todos têm componente", () => {
    const ids = ICONES_CATEGORIA.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of ICONES_CATEGORIA) expect(i.Icone).toBeDefined();
  });
});

describe("iconePorId", () => {
  it("devolve o ícone guardado", () => {
    expect(iconePorId("home")).not.toBeNull();
  });
  it("id desconhecido, vazio ou em falta devolve null (a bolha cai na inicial)", () => {
    expect(iconePorId("nao-existe")).toBeNull();
    expect(iconePorId("")).toBeNull();
    expect(iconePorId(undefined)).toBeNull();
  });
});
