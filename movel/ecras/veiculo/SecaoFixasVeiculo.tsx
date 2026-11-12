// Aba Fixas do Veículo: as despesas fixas ativas no mês, pela ordem em que estão guardadas, cada
// uma com o selo Pago ou A pagar (sem toque: marcar como paga é da fase da escrita). O estado vem
// de `fixaEfetivamentePaga`: o débito automático conta como pago a partir do vencimento.
import { View } from "react-native";
import { Repeat } from "lucide-react-native";
import {
  TITULO_SECAO,
  type LinhaVeiculo,
  type Vazio,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { espaco } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import ListaVeiculo from "./ListaVeiculo";

export default function SecaoFixasVeiculo(props: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
}) {
  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo={TITULO_SECAO.fixas} />
      {/* Mesmo ícone das fixas gerais em Despesas: é o mesmo conceito. */}
      <ListaVeiculo {...props} Icone={Repeat} />
    </View>
  );
}
