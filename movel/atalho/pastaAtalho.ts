// A pasta da fila do Atalho no disco (expo-file-system). Fica fora do `filaAtalho.ts` para a lógica
// se provar sem disco.
import { Directory, File, Paths } from "expo-file-system";
import { PASTA_FILA_ATALHO, type FicheiroFila } from "./filaAtalho";

/** Os `.json` da pasta; sem pasta (o Swift ainda não a criou) não há nada. */
export function ficheirosDaFila(raiz: Directory = Paths.document): FicheiroFila[] {
  const pasta = new Directory(raiz, PASTA_FILA_ATALHO);
  if (!pasta.exists) return [];
  return pasta
    .list()
    .filter((f): f is File => f instanceof File && f.name.toLowerCase().endsWith(".json"))
    .map((f) => ({ nome: f.name, ler: () => f.textSync(), apagar: () => f.delete() }));
}
