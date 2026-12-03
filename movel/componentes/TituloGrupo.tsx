import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import Texto from "./Texto";
import { letra, peso, useTema } from "../tema";

/** O título discreto de um grupo dentro de uma lista («Contas», «Cartões de crédito»): texto suave
 *  e pequeno, sem caixa. Para o leitor de ecrã é um cabeçalho. */
export default function TituloGrupo({ titulo }: { titulo: string }) {
  const tema = useTema();
  return (
    <Texto
      accessibilityRole="header"
      maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
      style={{ color: tema.textoSuave, fontSize: letra.rotulo, fontWeight: peso.medio }}
    >
      {titulo}
    </Texto>
  );
}
