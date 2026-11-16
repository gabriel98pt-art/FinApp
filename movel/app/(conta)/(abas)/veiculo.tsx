import { useLocalSearchParams } from "expo-router";
import { abaDeVeiculo } from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import EcraVeiculo from "../../../ecras/EcraVeiculo";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  // O «Ver em Veículo» do extrato passa `aba=cargas` ou `aba=despesas`; `pedido` muda a cada
  // toque, para a aba se repetir mesmo que a pessoa a tenha trocado entretanto.
  const { aba, pedido } = useLocalSearchParams<{ aba?: string; pedido?: string }>();
  return (
    <EcraVeiculo recuo={useRecuoSobBarra()} abaInicial={abaDeVeiculo(aba)} pedidoDeAba={pedido} />
  );
}
