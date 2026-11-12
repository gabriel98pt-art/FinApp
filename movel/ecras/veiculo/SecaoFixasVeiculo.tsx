// Aba Fixas do Veículo: as despesas fixas ativas no mês, pela ordem em que estão guardadas, cada
// uma com o selo Pago ou A pagar, que desde a P8c é o botão de marcar e desmarcar como paga (o débito
// automático só mostra o estado). O estado vem de `fixaEfetivamentePaga`: o débito automático conta
// como pago a partir do vencimento. Sem «+» nem menu da linha: criar, editar e encerrar são da P8d.
import { View } from "react-native";
import { Repeat } from "lucide-react-native";
import {
  TITULO_SECAO,
  type LinhaVeiculo,
  type Vazio,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { espaco } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import ListaVeiculo, { type AcoesDaLista } from "./ListaVeiculo";

export default function SecaoFixasVeiculo(props: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
  acoes: AcoesDaLista;
}) {
  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo={TITULO_SECAO.fixas} />
      {/* Mesmo ícone das fixas gerais em Despesas: é o mesmo conceito. */}
      <ListaVeiculo {...props} Icone={Repeat} />
    </View>
  );
}
