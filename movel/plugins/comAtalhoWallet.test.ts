import { readFileSync } from "node:fs";
import { join } from "node:path";

// A Apple recusa o envio (erro 90626) se uma descrição de App Intent citar a marca dela.
it("as descrições do atalho não contêm «apple»", () => {
  const swift = readFileSync(join(__dirname, "RegistarPagamentoWalletIntent.swift"), "utf8");
  const textos = [...swift.matchAll(/(?:IntentDescription\(|description:)\s*"([^"]*)"/g)];
  expect(textos.length).toBeGreaterThan(1);
  for (const [, texto] of textos) expect(texto).not.toMatch(/apple/i);
});
