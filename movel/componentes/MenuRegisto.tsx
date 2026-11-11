import { Pressable, Text, View } from "react-native";
import { ChevronRight, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { alvo, espaco, letra, raio, useTema } from "../tema";
import { comOpacidade } from "./base";
import BottomSheet from "./BottomSheet";
import type { TipoRegisto } from "./RegistoRapido";

const OPCOES: {
  categoria: "Despesa" | "Receita";
  tipo: TipoRegisto;
  titulo: string;
  subtitulo: string;
  Icone: LucideIcon;
}[] = [
  {
    categoria: "Despesa",
    tipo: "despesa",
    titulo: "Nova despesa",
    subtitulo: "Compra, conta ou saída de dinheiro",
    Icone: TrendingDown,
  },
  {
    categoria: "Receita",
    tipo: "receita",
    titulo: "Nova receita",
    subtitulo: "Salário, TVDE ou outra entrada",
    Icone: TrendingUp,
  },
];

/** Menu do «+» (porte de `src/layout/MenuRegistroRapido.tsx`): a primeira escolha antes do
 *  registo. Só Despesa e Receita; as outras entradas (veículo, parcelada) chegam com as suas
 *  fases. Cada linha usa a cor da categoria que a folha seguinte vai vestir. Quem abre a folha
 *  depois espera por `aoFicarFechada` (duas folhas nativas não se trocam a meio da saída). */
export default function MenuRegisto({
  aberta,
  aoFechar,
  aoEscolher,
  aoFicarFechada,
}: {
  aberta: boolean;
  aoFechar: () => void;
  aoEscolher: (tipo: TipoRegisto) => void;
  aoFicarFechada: () => void;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Novo lançamento"
      aoFicarFechada={aoFicarFechada}
    >
      <View style={{ gap: espaco.medio, paddingBottom: espaco.margem }}>
        {OPCOES.map(({ categoria, tipo, titulo, subtitulo, Icone }) => {
          const cor = corDaCategoriaVisual(cfg, categoria);
          return (
            <Pressable
              key={tipo}
              accessibilityRole="button"
              accessibilityLabel={titulo}
              accessibilityHint={subtitulo}
              onPress={() => aoEscolher(tipo)}
              style={({ pressed }) => ({
                minHeight: alvo + 12,
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.bloco,
                paddingHorizontal: espaco.bloco,
                paddingVertical: espaco.medio,
                borderRadius: raio.pequeno,
                backgroundColor: pressed ? tema.superficie2 : "transparent",
              })}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  width: alvo,
                  height: alvo,
                  borderRadius: raio.pequeno + 3,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: comOpacidade(cor, 0.16),
                }}
              >
                <Icone size={20} color={cor} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: "600" }}>
                  {titulo}
                </Text>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{subtitulo}</Text>
              </View>
              <ChevronRight size={18} color={tema.textoSuave} />
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}
