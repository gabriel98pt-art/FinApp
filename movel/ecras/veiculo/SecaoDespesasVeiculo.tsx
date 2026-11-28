// Aba Despesas do Veículo: o «+» (abre o registo rápido) e as despesas do mês, com Editar e Apagar
// (inclui o espelho de uma fixa paga, que a lista mostra mas o total não conta).
import { View } from "react-native";
import { Plus, Wrench } from "lucide-react-native";
import {
  TITULO_SECAO,
  type LinhaVeiculo,
  type Vazio,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import Botao from "../../componentes/Botao";
import { espaco, useTema, icones } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import ListaVeiculo, { type AcoesDaLista } from "./ListaVeiculo";
import { adaptarAoIdioma } from "../../idioma/idioma";

export default function SecaoDespesasVeiculo({
  aoNovo,
  ...props
}: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
  acoes: AcoesDaLista;
  aoNovo: () => void;
}) {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo={TITULO_SECAO.despesas}>
        <Botao
          variante="secundario"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Registar despesa")}
          aoTocar={aoNovo}
        >
          <Plus size={icones.medio} color={tema.texto} />
        </Botao>
      </CabecalhoSecao>
      <ListaVeiculo {...props} Icone={Wrench} />
    </View>
  );
}
