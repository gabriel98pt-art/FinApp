import { Switch, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { altura, espaco, letra, raio, useTema, peso, icones } from "../tema";
import { vibrarSelecao } from "./vibrar";
import Toque from "./Toque";
import Texto from "./Texto";

/** Linha de Definições com um interruptor (porte de `SettingsSwitchRow`). Usa o `Switch` do React
 *  Native, que serve iOS e Android. A linha toda é o alvo de toque (≥ 44, como na web, em que o
 *  toque em qualquer ponto alterna) e chega ao leitor de ecrã como UM interruptor com o título e o
 *  estado; o `Switch` é só o desenho.
 *
 *  `aoAlternar` NÃO recebe o valor novo: quem chama grava o contrário do que a CONFIGURAÇÃO tem
 *  nesse instante, não do que o ecrã mostra (ver `registo/registarDefinicoes.ts`). `desativado`
 *  enquanto um pedido corre: um segundo toque não pede outra vez. `Icone` (opcional) vai à frente,
 *  como na linha de definição. */
export default function LinhaInterruptor({
  titulo,
  ligado,
  aoAlternar,
  desativado = false,
  Icone,
}: {
  titulo: string;
  ligado: boolean;
  aoAlternar: () => void;
  desativado?: boolean;
  Icone?: LucideIcon;
}) {
  const tema = useTema();
  return (
    <Toque
      resposta="fundo"
      accessibilityRole="switch"
      accessibilityLabel={titulo}
      accessibilityState={{ checked: ligado, disabled: desativado }}
      disabled={desativado}
      onPress={() => {
        // Cada toque ligado/desligado muda o valor (o `desativado` já barra o segundo toque).
        vibrarSelecao();
        aoAlternar();
      }}
      style={{
        minHeight: altura.linhaLista,
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.bloco,
        paddingVertical: espaco.medio,
        opacity: desativado ? 0.5 : 1,
      }}
    >
      {Icone ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: icones.quadrado,
            height: icones.quadrado,
            borderRadius: raio.pequeno,
            backgroundColor: tema.superficie2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icone size={icones.medio} color={tema.textoSuave} />
        </View>
      ) : null}
      <Texto style={{ flex: 1, color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}>
        {titulo}
      </Texto>
      {/* O toque é da linha; o Switch só desenha (não é um segundo alvo para o leitor de ecrã). */}
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Switch
          value={ligado}
          disabled={desativado}
          trackColor={{ false: tema.superficie3, true: tema.destaque }}
          ios_backgroundColor={tema.superficie3}
        />
      </View>
    </Toque>
  );
}
