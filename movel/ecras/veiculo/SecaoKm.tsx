// Aba Km do Veículo: o «+» (abre a folha de km) e os registos de quilometragem do mês, com Editar e
// Apagar (cada um é uma entrada do mês, não uma leitura do conta-quilómetros). Os km levam o
// separador de milhares do português.
import { View } from "react-native";
import { Gauge, Plus } from "lucide-react-native";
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

export default function SecaoKm({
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
      <CabecalhoSecao titulo={TITULO_SECAO.km}>
        <Botao
          variante="secundario"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Registar quilometragem")}
          aoTocar={aoNovo}
        >
          <Plus size={icones.medio} color={tema.texto} />
        </Botao>
      </CabecalhoSecao>
      <ListaVeiculo {...props} Icone={Gauge} />
    </View>
  );
}
