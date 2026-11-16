import EcraTvde from "../../../ecras/EcraTvde";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  return <EcraTvde recuo={useRecuoSobBarra()} />;
}
