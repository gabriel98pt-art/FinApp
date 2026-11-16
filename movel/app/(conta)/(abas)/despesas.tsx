import { useLocalSearchParams } from "expo-router";
import EcraDespesas from "../../../ecras/EcraDespesas";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  // O «Ver em Despesas» do extrato passa `aba=fixas`; `pedido` muda a cada toque, para a aba se
  // repetir mesmo que a pessoa a tenha trocado entretanto.
  const { aba, pedido } = useLocalSearchParams<{ aba?: string; pedido?: string }>();
  return (
    <EcraDespesas
      recuo={useRecuoSobBarra()}
      abaInicial={aba === "fixas" ? "fixas" : undefined}
      pedidoDeAba={pedido}
    />
  );
}
