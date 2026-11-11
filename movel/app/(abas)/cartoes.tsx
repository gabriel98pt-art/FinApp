import EcraEmBreve from "../../ecras/EcraEmBreve";
import { useRecuoSobBarra } from "../../componentes/BarraAbas";

export default function Rota() {
  return <EcraEmBreve titulo="Cartões" recuo={useRecuoSobBarra()} />;
}
