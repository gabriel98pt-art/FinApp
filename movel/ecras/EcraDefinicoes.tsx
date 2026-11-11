// Definições (P3): por agora só a porta da Caixa de saída (a quarentena tem de se ver FORA do modo
// de desenvolvimento) e, na variante development, as ferramentas de prova. O resto das Definições
// (backup, aparência, contas e cartões...) chega com a P9.
import { Pressable, Text, View } from "react-native";
import Constants from "expo-constants";
import { ChevronRight, Inbox } from "lucide-react-native";
import Botao from "../componentes/Botao";
import { estiloVidro } from "../componentes/base";
import Pagina from "../componentes/Pagina";
import { irPara } from "../navegacao/irPara";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { espaco, letra, raio, useTema } from "../tema";

/** A frase de estado da caixa de saída, no resumo da linha das Definições. */
export function resumoDaCaixa(pendentes: number, recusados: number): string {
  if (pendentes === 0 && recusados === 0) return "Tudo enviado";
  const partes = [];
  if (pendentes > 0) partes.push(pendentes === 1 ? "1 por enviar" : `${pendentes} por enviar`);
  if (recusados > 0) partes.push(recusados === 1 ? "1 recusado" : `${recusados} recusados`);
  return partes.join(" · ");
}

export default function EcraDefinicoes({ recuo = 0 }: { recuo?: number }) {
  const tema = useTema();
  const { pendentes, quarentena } = useCaixaDeSaida();
  const emDesenvolvimento = Constants.expoConfig?.extra?.variante === "development";
  return (
    <Pagina titulo="Definições" style={{ paddingBottom: recuo }}>
      <View style={[estiloVidro(tema), { paddingHorizontal: espaco.margem }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Caixa de saída, ${resumoDaCaixa(pendentes, quarentena.length)}`}
          onPress={() => irPara("caixa")}
          style={({ pressed }) => ({
            minHeight: 54,
            flexDirection: "row",
            alignItems: "center",
            gap: espaco.bloco,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: raio.pequeno,
              backgroundColor: tema.superficie2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Inbox size={17} strokeWidth={1.75} color={tema.textoSuave} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: "500" }}>
              Caixa de saída
            </Text>
            <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
              {resumoDaCaixa(pendentes, quarentena.length)}
            </Text>
          </View>
          <ChevronRight size={15} strokeWidth={2} color={tema.textoSuave} />
        </Pressable>
      </View>

      {emDesenvolvimento && (
        <View style={{ gap: espaco.medio }}>
          <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
            Só na versão de desenvolvimento
          </Text>
          <Botao variante="neutro" aoTocar={() => irPara("prova")}>
            Ecrã de prova
          </Botao>
          <Botao variante="neutro" aoTocar={() => irPara("vitrine")}>
            Vitrine dos componentes
          </Botao>
        </View>
      )}
    </Pagina>
  );
}
