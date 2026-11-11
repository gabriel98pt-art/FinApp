import EcraImportar from "../../ecras/EcraImportar";
import { useRecuoSobBarra } from "../../componentes/BarraAbas";

export default function Rota() {
  return <EcraImportar recuo={useRecuoSobBarra()} />;
}
