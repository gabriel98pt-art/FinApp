import EcraPlaneamento from "../../../ecras/EcraPlaneamento";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  return <EcraPlaneamento recuo={useRecuoSobBarra()} />;
}
