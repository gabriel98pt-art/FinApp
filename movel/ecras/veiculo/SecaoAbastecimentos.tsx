// Aba Abastecimentos do Veículo (só leitura): a nota do tipo de veículo, Mês ou Semana, a lista e os
// locais de abastecimento como pílulas só para ver. A vista e a semana vivem no ecrã (o segundo
// quadro do topo acompanha a semana). Sem o «+» da web: registar é pelo «+» da barra de abas.
import { Text, View } from "react-native";
import { Fuel, Zap } from "lucide-react-native";
import type { Semana } from "@partilhado/utils/datas-e-semanas/semanas";
import type { TipoVeiculo } from "@partilhado/types";
import {
  TITULO_SECAO,
  notaDoTipoVeiculo,
  type LinhaVeiculo,
  type Vazio,
  type VisaoCargas,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import SeletorVisao from "../../componentes/SeletorVisao";
import { espaco, letra, raio, useTema } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import ListaVeiculo from "./ListaVeiculo";

export default function SecaoAbastecimentos({
  linhas,
  vazio,
  carregado,
  tipoVeiculo,
  visao,
  aoMudarVisao,
  semanas,
  semanaIdx,
  aoMudarSemana,
  locais,
}: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
  tipoVeiculo: TipoVeiculo;
  visao: VisaoCargas;
  aoMudarVisao: (v: VisaoCargas) => void;
  semanas: Semana[];
  semanaIdx: number;
  aoMudarSemana: (i: number) => void;
  locais: string[];
}) {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo={TITULO_SECAO.cargas} />
      {/* A motorização decide os campos do registo: aqui só se lê (escolhe-se em Definições). */}
      <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
        {notaDoTipoVeiculo(tipoVeiculo)}
      </Text>
      <SeletorVisao
        valor={visao}
        aoMudar={aoMudarVisao}
        semanas={semanas}
        semanaIdx={semanaIdx}
        aoMudarSemana={aoMudarSemana}
      />
      <ListaVeiculo
        linhas={linhas}
        vazio={vazio}
        carregado={carregado}
        Icone={tipoVeiculo === "combustao" ? Fuel : Zap}
      />
      {locais.length > 0 && (
        <View style={{ gap: espaco.medio }}>
          <Text
            accessibilityRole="header"
            style={{ color: tema.textoSuave, fontSize: letra.rotulo, fontWeight: "600" }}
          >
            Locais de abastecimento
          </Text>
          <View
            testID="locais-veiculo"
            style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}
          >
            {locais.map((l) => (
              <View
                key={l}
                style={{
                  paddingHorizontal: espaco.bloco,
                  paddingVertical: espaco.rotulo,
                  borderRadius: raio.capsula,
                  backgroundColor: tema.superficie2,
                }}
              >
                <Text style={{ color: tema.texto, fontSize: letra.corpo }}>{l}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
