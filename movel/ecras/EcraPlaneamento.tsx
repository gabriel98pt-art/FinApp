// Planeamento (P3): as três abas da web (Orçamento, Metas e Calendário). Só o Calendário é desta
// fase; o Orçamento e as Metas chegam com a P7 e dizem-no. Abre no Calendário, que é o que existe.
import { useState } from "react";
import EstadoVazio from "../componentes/EstadoVazio";
import Pagina from "../componentes/Pagina";
import Segmentado from "../componentes/Segmentado";
import { Hourglass } from "lucide-react-native";
import SecaoCalendario from "./SecaoCalendario";

type Aba = "orcamento" | "metas" | "calendario";
const ABAS = [
  { valor: "orcamento", rotulo: "Orçamento" },
  { valor: "metas", rotulo: "Metas" },
  { valor: "calendario", rotulo: "Calendário" },
] as const;

export default function EcraPlaneamento({ recuo = 0 }: { recuo?: number }) {
  const [aba, setAba] = useState<Aba>("calendario");
  return (
    <Pagina titulo="Planeamento" style={{ paddingBottom: recuo }}>
      <Segmentado rotulo="Planeamento" opcoes={ABAS} valor={aba} aoMudar={setAba} />
      {aba === "calendario" ? (
        <SecaoCalendario />
      ) : (
        <EstadoVazio
          Icone={Hourglass}
          mensagem="Em breve"
          sub={`${aba === "orcamento" ? "O orçamento" : "As metas"} chega numa próxima fase da app nativa. Por agora use a versão web ou a app anterior.`}
        />
      )}
    </Pagina>
  );
}
