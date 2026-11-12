// Aba Despesas do Veículo: as despesas do mês (inclui o espelho de uma fixa paga, que a lista mostra
// mas o total não conta). Só leitura.
import { View } from "react-native";
import { Wrench } from "lucide-react-native";
import {
  TITULO_SECAO,
  type LinhaVeiculo,
  type Vazio,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { espaco } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import ListaVeiculo from "./ListaVeiculo";

export default function SecaoDespesasVeiculo(props: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
}) {
  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo={TITULO_SECAO.despesas} />
      <ListaVeiculo {...props} Icone={Wrench} />
    </View>
  );
}
