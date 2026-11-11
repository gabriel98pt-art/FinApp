import { EcraCaixaDeSaida } from "../../ecras/EcraCaixaDeSaida";
import { useRecuoSobBarra } from "../../componentes/BarraAbas";

export default function Rota() {
  return <EcraCaixaDeSaida recuo={useRecuoSobBarra()} />;
}
