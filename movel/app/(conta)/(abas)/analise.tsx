import EcraAnalise from "../../../ecras/EcraAnalise";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  return <EcraAnalise recuo={useRecuoSobBarra()} />;
}
