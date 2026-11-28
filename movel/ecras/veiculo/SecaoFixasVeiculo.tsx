// Aba Fixas do Veículo: o «+» (abre a folha de despesa fixa) e as despesas fixas ativas no mês, pela
// ordem em que estão guardadas, cada uma com Editar e Apagar (apagar só as encerra) e o selo Pago ou
// A pagar, que desde a P8c é o botão de marcar e desmarcar como paga (o débito automático só mostra o
// estado). O estado vem de `fixaEfetivamentePaga`: o débito automático conta como pago a partir do
// vencimento.
import { View } from "react-native";
import { Plus, Repeat } from "lucide-react-native";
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

export default function SecaoFixasVeiculo({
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
      <CabecalhoSecao titulo={TITULO_SECAO.fixas}>
        <Botao
          variante="secundario"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Registar despesa fixa")}
          aoTocar={aoNovo}
        >
          <Plus size={icones.medio} color={tema.texto} />
        </Botao>
      </CabecalhoSecao>
      {/* Mesmo ícone das fixas gerais em Despesas: é o mesmo conceito. */}
      <ListaVeiculo {...props} Icone={Repeat} />
    </View>
  );
}
