import { Hourglass } from "lucide-react-native";
import EstadoVazio from "../componentes/EstadoVazio";
import Pagina from "../componentes/Pagina";

/** Um ecrã de uma fase futura: o título e um aviso claro, sem inventar nada. Cartões, Análise,
 *  Veículo e TVDE entram nas fases P5, P7 e P8. */
export default function EcraEmBreve({ titulo, recuo = 0 }: { titulo: string; recuo?: number }) {
  return (
    <Pagina titulo={titulo} style={{ paddingBottom: recuo }}>
      <EstadoVazio
        Icone={Hourglass}
        mensagem="Em breve"
        sub={`${titulo} chega numa próxima fase da app nativa. Por agora use a versão web ou a app anterior.`}
      />
    </Pagina>
  );
}
