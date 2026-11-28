import { createElement } from "react";
import { Text, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  corDaCategoriaVisual,
  corDoIconeSobre,
  iconeDaCategoria,
  inicialDaCategoria,
} from "@partilhado/utils/interface/categoriaVisual";
import { iconePorId } from "./iconesCategoria";
import { peso } from "../tema";

/** Círculo colorido com o ícone da categoria (porte de `src/components/CategoriaBolha.tsx`).
 *  Sem ícone escolhido mostra a inicial do nome: nunca fica vazio. A cor do traço (e da letra)
 *  vem do contraste com o fundo escolhido. Decorativo: o nome vem do texto ao lado. */
export default function CategoriaBolha({
  categoria,
  tamanho = 30,
}: {
  categoria: string;
  tamanho?: number;
}) {
  const cfg = useCfgStore((s) => s.cfg);
  const cor = corDaCategoriaVisual(cfg, categoria);
  const sobre = corDoIconeSobre(cor);
  // `iconePorId` só devolve componentes da lista fixa: não cria nada por render.
  const icone = iconePorId(iconeDaCategoria(cfg, categoria));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        backgroundColor: cor,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {icone ? (
        createElement(icone, { size: Math.round(tamanho * 0.54), strokeWidth: 2, color: sobre })
      ) : (
        // O círculo tem tamanho fixo e não cresce: a letra também não (o nome lê-se no texto ao lado).
        <Text
          allowFontScaling={false}
          style={{ fontSize: Math.round(tamanho * 0.46), fontWeight: peso.forte, color: sobre }}
        >
          {inicialDaCategoria(categoria)}
        </Text>
      )}
    </View>
  );
}
