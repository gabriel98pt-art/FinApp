// Planeamento: as três abas da web (Orçamento, Metas e Calendário) mais o atalho para Análise.
// Abre no Orçamento, como a web.
import { useState } from "react";
import { View } from "react-native";
import { ChartColumn, ChevronRight } from "lucide-react-native";
import { estiloVidro } from "../componentes/base";
import Pagina from "../componentes/Pagina";
import Segmentado from "../componentes/Segmentado";
import Texto from "../componentes/Texto";
import Toque from "../componentes/Toque";
import TrocaAba from "../componentes/TrocaAba";
import { irPara } from "../navegacao/irPara";
import { espaco, icones, letra, peso, raio, useTema } from "../tema";
import SecaoCalendario from "./SecaoCalendario";
import SecaoMetas from "./planeamento/SecaoMetas";
import SecaoOrcamento from "./planeamento/SecaoOrcamento";

export type AbaPlaneamento = "orcamento" | "metas" | "calendario";
type Aba = AbaPlaneamento;
const ABAS = [
  { valor: "orcamento", rotulo: "Orçamento" },
  { valor: "metas", rotulo: "Metas" },
  { valor: "calendario", rotulo: "Calendário" },
] as const;

export default function EcraPlaneamento({
  recuo = 0,
  abaInicial,
  pedidoDeAba,
}: {
  recuo?: number;
  /** A aba em que abrir (o Ver todos de A pagar este mês do Início abre no Calendário, como a web). */
  abaInicial?: Aba;
  /** Muda a cada pedido novo: com o ecrã já montado, repete a mesma aba. */
  pedidoDeAba?: string;
}) {
  const tema = useTema();
  const [aba, setAba] = useState<Aba>(abaInicial ?? "orcamento");
  // Um pedido novo de aba (ecrã já montado) muda a aba na hora ("ajustar durante o render").
  const [pedidoVisto, setPedidoVisto] = useState(pedidoDeAba);
  if (pedidoDeAba !== pedidoVisto) {
    setPedidoVisto(pedidoDeAba);
    if (abaInicial) setAba(abaInicial);
  }
  return (
    <Pagina titulo="Planear" style={{ paddingBottom: recuo }}>
      <Segmentado rotulo="Planear" opcoes={ABAS} valor={aba} aoMudar={setAba} />
      <Toque
        resposta="encolher"
        accessibilityRole="button"
        accessibilityLabel="Análise financeira, gráficos, categorias e evolução"
        onPress={() => irPara("analise")}
        style={[
          estiloVidro(tema),
          {
            flexDirection: "row",
            alignItems: "center",
            gap: espaco.bloco,
            padding: espaco.margem,
          },
        ]}
      >
        <View
          style={{
            width: icones.quadrado,
            height: icones.quadrado,
            borderRadius: raio.pequeno,
            backgroundColor: tema.superficie2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ChartColumn size={icones.medio} color={tema.destaqueTexto} />
        </View>
        <View style={{ flex: 1, gap: espaco.fino }}>
          <Texto style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}>
            Análise financeira
          </Texto>
          <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
            Gráficos, categorias e evolução
          </Texto>
        </View>
        <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
      </Toque>
      <TrocaAba
        chave={aba}
        indice={ABAS.findIndex((a) => a.valor === aba)}
        style={{ gap: espaco.margem }}
      >
        {aba === "orcamento" ? (
          <SecaoOrcamento />
        ) : aba === "metas" ? (
          <SecaoMetas />
        ) : (
          <SecaoCalendario />
        )}
      </TrocaAba>
    </Pagina>
  );
}
