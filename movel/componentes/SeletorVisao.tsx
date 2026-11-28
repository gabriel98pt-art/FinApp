import { Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { rotuloDaSemana, type Semana } from "@partilhado/utils/datas-e-semanas/semanas";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import Segmentado from "./Segmentado";
import Toque from "./Toque";

export type Visao = "mes" | "semana";

const OPCOES = [
  { valor: "mes", rotulo: "Mês" },
  { valor: "semana", rotulo: "Semana" },
] as const;

/** Navegação entre as semanas do mês exibido (porte de `SeletorSemana`): mesmo desenho do
 *  seletor de mês. As setas desligam nas pontas. */
export function SeletorSemana({
  semanas,
  indice,
  aoMudar,
}: {
  semanas: Semana[];
  indice: number;
  aoMudar: (i: number) => void;
}) {
  const tema = useTema();
  const semana = semanas[indice];
  if (!semana) return null;
  const seta = (sentido: -1 | 1, rotulo: string, desligada: boolean) => {
    const Icone = sentido === -1 ? ChevronLeft : ChevronRight;
    return (
      <Toque
        resposta="encolher"
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        accessibilityState={{ disabled: desligada }}
        disabled={desligada}
        onPress={() => aoMudar(indice + sentido)}
        style={{ width: alvo, height: alvo, alignItems: "center", justifyContent: "center" }}
      >
        <Icone
          size={icones.medio}
          color={tema.textoSuave}
          style={{ opacity: desligada ? 0.35 : 1 }}
        />
      </Toque>
    );
  };
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        padding: espaco.fino,
        borderRadius: raio.pequeno,
        borderWidth: 1,
        borderColor: tema.contorno,
        backgroundColor: tema.superficie,
      }}
    >
      {seta(-1, "Semana anterior", indice <= 0)}
      <Text
        style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.forte, minWidth: 96 }}
      >
        {rotuloDaSemana(semana)}
      </Text>
      {seta(1, "Próxima semana", indice >= semanas.length - 1)}
    </View>
  );
}

/** O alternador Mês e Semana sozinho (cabe na linha do título da lista). */
export function AlternadorVisao({ valor, aoMudar }: { valor: Visao; aoMudar: (v: Visao) => void }) {
  return (
    <Segmentado estilo="pilulas" rotulo="Período" opcoes={OPCOES} valor={valor} aoMudar={aoMudar} />
  );
}

/** Alternador «Mês e Semana» acima de uma lista (porte de `SeletorVisao`); com «Semana»
 *  escolhida mostra também as setas das semanas (`children` na web). */
export default function SeletorVisao({
  valor,
  aoMudar,
  semanas,
  semanaIdx,
  aoMudarSemana,
}: {
  valor: Visao;
  aoMudar: (v: Visao) => void;
  semanas: Semana[];
  semanaIdx: number;
  aoMudarSemana: (i: number) => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: espaco.medio + espaco.fino,
      }}
    >
      <AlternadorVisao valor={valor} aoMudar={aoMudar} />
      {valor === "semana" && (
        <SeletorSemana semanas={semanas} indice={semanaIdx} aoMudar={aoMudarSemana} />
      )}
    </View>
  );
}
