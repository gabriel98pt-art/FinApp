import { useLocalSearchParams } from "expo-router";
import EcraPlaneamento, { type AbaPlaneamento } from "../../../ecras/EcraPlaneamento";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

const ABAS: readonly AbaPlaneamento[] = ["orcamento", "metas", "calendario"];

export default function Rota() {
  // O Início passa `aba=calendario` (Ver todos de A pagar, eventos); `pedido` muda a cada toque,
  // para a aba se repetir mesmo que a pessoa a tenha trocado entretanto.
  const { aba, pedido } = useLocalSearchParams<{ aba?: string; pedido?: string }>();
  const abaInicial = ABAS.find((a) => a === aba);
  return (
    <EcraPlaneamento recuo={useRecuoSobBarra()} abaInicial={abaInicial} pedidoDeAba={pedido} />
  );
}
