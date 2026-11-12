// Aba Km do Veículo: os registos de quilometragem do mês (cada um é uma entrada do mês, não uma
// leitura do conta-quilómetros). Só leitura; os km levam o separador de milhares do português.
import { View } from "react-native";
import { Gauge } from "lucide-react-native";
import {
  TITULO_SECAO,
  type LinhaVeiculo,
  type Vazio,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { espaco } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import ListaVeiculo from "./ListaVeiculo";

export default function SecaoKm(props: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
}) {
  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo={TITULO_SECAO.km} />
      <ListaVeiculo {...props} Icone={Gauge} />
    </View>
  );
}
