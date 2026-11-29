import { useLocalSearchParams } from "expo-router";
import EcraCartoes from "../../../ecras/EcraCartoes";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  // Os Últimos movimentos do Início passam `aba=parcelas` ou `aba=transacoes`; `pedido` muda a cada
  // toque, para a aba se repetir mesmo que a pessoa a tenha trocado entretanto.
  const { aba, pedido } = useLocalSearchParams<{ aba?: string; pedido?: string }>();
  return (
    <EcraCartoes
      recuo={useRecuoSobBarra()}
      abaInicial={aba === "parcelas" || aba === "transacoes" ? aba : undefined}
      pedidoDeAba={pedido}
    />
  );
}
