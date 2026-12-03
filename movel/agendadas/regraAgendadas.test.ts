// A regra do RTDB para `fin_v5/agendadas` (F5). Não há emulador de regras neste repositório, por
// isso confere-se a estrutura do ficheiro: o nó existe como irmão de `iaUso` (fora do padrão
// `$d1`), exige os 7 campos e recusa qualquer outro. O «só dono» vem do `$uid`.
import fs from "fs";
import path from "path";

interface No {
  ".validate"?: string | boolean;
  [filho: string]: unknown;
}
const regras = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../../database.rules.json"), "utf8"),
) as { rules: { users: { $uid: No & { fin_v5: No } } } };
const fin = regras.rules.users.$uid.fin_v5;
const CAMPOS = ["tipo", "descricao", "valor", "data", "etiqueta", "conta", "criadoEm"];

describe("regra de fin_v5/agendadas", () => {
  const agendadas = fin.agendadas as No;
  const id = agendadas.$id as No;

  it("é um nó explícito, irmão de iaUso, fora do padrão dos domínios `$d1`", () => {
    expect(agendadas).toBeDefined();
    expect(fin.iaUso).toBeDefined();
    expect(String((fin.$d1 as No)[".validate"])).not.toContain("agendadas");
  });

  it("cada agendado exige os 7 campos e recusa qualquer outro", () => {
    const validar = String(id[".validate"]);
    for (const campo of CAMPOS) expect(validar).toContain(`'${campo}'`);
    expect(validar.startsWith("newData.hasChildren([")).toBe(true);
    expect((id.$outro as No)[".validate"]).toBe(false);
    for (const campo of CAMPOS) expect(id[campo]).toBeDefined();
  });

  it("o valor é número inteiro positivo, a data tem o formato AAAA-MM-DD e o tipo é despesa ou receita", () => {
    expect(String((id.valor as No)[".validate"])).toBe(
      "newData.isNumber() && newData.val() > 0 && newData.val() % 1 === 0",
    );
    const data = String((id.data as No)[".validate"]);
    expect(data).toContain("matches(");
    const regex = new RegExp(/matches\(\/(.*)\/\)/.exec(data)![1]);
    expect(regex.test("2026-12-20")).toBe(true);
    expect(regex.test("20/12/2026")).toBe(false);
    expect(String((id.tipo as No)[".validate"])).toContain("(despesa|receita)");
    expect((id.criadoEm as No)[".validate"]).toBe("newData.isNumber()");
  });

  it("os textos têm limite de 4000 caracteres", () => {
    for (const campo of ["descricao", "etiqueta", "conta"]) {
      expect(String((id[campo] as No)[".validate"])).toContain("length <= 4000");
    }
  });
});
