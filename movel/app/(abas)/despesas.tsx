import EcraDespesas from "../../ecras/EcraDespesas";
import { useRecuoSobBarra } from "../../componentes/BarraAbas";

export default function Rota() {
  return <EcraDespesas recuo={useRecuoSobBarra()} />;
}
