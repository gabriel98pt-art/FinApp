import EcraInicio from "../../../ecras/EcraInicio";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  return <EcraInicio recuo={useRecuoSobBarra()} />;
}
