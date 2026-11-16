import EcraReceitas from "../../../ecras/EcraReceitas";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  return <EcraReceitas recuo={useRecuoSobBarra()} />;
}
