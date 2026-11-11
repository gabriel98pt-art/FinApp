// Lê dos recursos da app (ver `scripts/copiar-pdfjs.mjs` e `metro.config.js`) o pdf.js e o PDF de
// teste. Fica à parte para os testes dos outros ficheiros não precisarem dos módulos nativos.

import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import leitor from "../assets/pdfjs/leitor.pdfjs";
import trabalhador from "../assets/pdfjs/trabalhador.pdfjs";
import extratoTeste from "../assets/prova/extrato-teste.pdf";

async function ficheiroDe(modulo: number): Promise<File> {
  const recurso = Asset.fromModule(modulo);
  await recurso.downloadAsync();
  if (!recurso.localUri) throw new Error("Recurso sem ficheiro local");
  return new File(recurso.localUri);
}

export interface CodigoPdfjs {
  leitor: string;
  trabalhador: string;
}

export async function carregarCodigoPdfjs(): Promise<CodigoPdfjs> {
  const [l, t] = await Promise.all([ficheiroDe(leitor), ficheiroDe(trabalhador)]);
  return { leitor: await l.text(), trabalhador: await t.text() };
}

/** O PDF de teste (extrato ActivoBank fictício) em base64. */
export async function base64DoExtratoTeste(): Promise<string> {
  return (await ficheiroDe(extratoTeste)).base64();
}
