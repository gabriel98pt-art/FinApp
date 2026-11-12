// Planeamento: as três abas da web (Orçamento, Metas e Calendário). Desde a P7b o Orçamento e as
// Metas mostram-se; a P7c ligou a escrita do Orçamento (tetos e total) e a P7d a dos Fundos (registar,
// contribuir e apagar). Abre no Orçamento, como a web. O Calendário é a aba da P3.
import { useState } from "react";
import Pagina from "../componentes/Pagina";
import Segmentado from "../componentes/Segmentado";
import SecaoCalendario from "./SecaoCalendario";
import SecaoMetas from "./planeamento/SecaoMetas";
import SecaoOrcamento from "./planeamento/SecaoOrcamento";

type Aba = "orcamento" | "metas" | "calendario";
const ABAS = [
  { valor: "orcamento", rotulo: "Orçamento" },
  { valor: "metas", rotulo: "Metas" },
  { valor: "calendario", rotulo: "Calendário" },
] as const;

export default function EcraPlaneamento({ recuo = 0 }: { recuo?: number }) {
  const [aba, setAba] = useState<Aba>("orcamento");
  return (
    <Pagina titulo="Planeamento" style={{ paddingBottom: recuo }}>
      <Segmentado rotulo="Planeamento" opcoes={ABAS} valor={aba} aoMudar={setAba} />
      {aba === "orcamento" ? (
        <SecaoOrcamento />
      ) : aba === "metas" ? (
        <SecaoMetas />
      ) : (
        <SecaoCalendario />
      )}
    </Pagina>
  );
}
