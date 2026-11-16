import EcraDefinicoes from "../../../ecras/EcraDefinicoes";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  return <EcraDefinicoes recuo={useRecuoSobBarra()} />;
}
