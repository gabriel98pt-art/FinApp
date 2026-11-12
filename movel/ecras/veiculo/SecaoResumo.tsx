// Aba Resumo do Veículo: os abastecimentos do mês e, a seguir, as despesas, cada grupo com a data
// mais recente primeiro (como a web). Sem título: a aba já se chama Resumo.
import { Car } from "lucide-react-native";
import type { LinhaVeiculo, Vazio } from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import ListaVeiculo, { type AcoesDaLista } from "./ListaVeiculo";

export default function SecaoResumo(props: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
  acoes: AcoesDaLista;
}) {
  return <ListaVeiculo {...props} Icone={Car} />;
}
