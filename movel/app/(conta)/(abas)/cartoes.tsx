import EcraCartoes from "../../../ecras/EcraCartoes";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  return <EcraCartoes recuo={useRecuoSobBarra()} />;
}
