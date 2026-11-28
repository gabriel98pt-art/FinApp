import { View } from "react-native";
import { Car, ChevronRight, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import { comOpacidade } from "./base";
import BottomSheet from "./BottomSheet";
import type { TipoFolha } from "./RegistoRapido";
import Toque from "./Toque";
import Texto from "./Texto";

const OPCOES: {
  categoria: "Despesa" | "Receita" | "Veículo";
  tipo: TipoFolha;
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
    subtitulo: "Salário ou outra entrada",
    Icone: TrendingUp,
  },
  {
    categoria: "Veículo",
    tipo: "carga",
    titulo: "Veículo",
    subtitulo: "Abastecimento ou despesa do carro",
    Icone: Car,
  },
];

/** Menu do «+» (porte de `src/layout/MenuRegistroRapido.tsx`): a primeira escolha antes do
 *  registo: Nova despesa, Nova receita e, só com o módulo Veículo ligado (`cfg.showVeiculo`), Veículo
 *  (a folha escolhe depois entre abastecimento e despesa, como na web). Cada linha usa a cor da
 *  categoria que a folha seguinte vai vestir. Quem abre a folha
 *  depois espera por `aoFicarFechada` (duas folhas nativas não se trocam a meio da saída). */
export default function MenuRegisto({
  aberta,
  aoFechar,
  aoEscolher,
  aoFicarFechada,
}: {
  aberta: boolean;
  aoFechar: () => void;
  aoEscolher: (tipo: TipoFolha) => void;
  aoFicarFechada: () => void;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const opcoes = OPCOES.filter((o) => o.categoria !== "Veículo" || cfg.showVeiculo);
  return (
    <BottomSheet
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Novo lançamento"
      aoFicarFechada={aoFicarFechada}
    >
      <View style={{ gap: espaco.medio, paddingBottom: espaco.margem }}>
        {opcoes.map(({ categoria, tipo, titulo, subtitulo, Icone }) => {
          const cor = corDaCategoriaVisual(cfg, categoria);
          return (
            <Toque
              resposta="fundo"
              key={tipo}
              accessibilityRole="button"
              accessibilityLabel={titulo}
              accessibilityHint={subtitulo}
              onPress={() => aoEscolher(tipo)}
              style={{
                minHeight: alvo + 12,
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.bloco,
                paddingHorizontal: espaco.bloco,
                paddingVertical: espaco.medio,
                borderRadius: raio.pequeno,
              }}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  width: alvo,
                  height: alvo,
                  borderRadius: raio.pequeno,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: comOpacidade(cor, 0.16),
                }}
              >
                <Icone size={icones.grande} color={cor} />
              </View>
              <View style={{ flex: 1, gap: espaco.fino }}>
                <Texto
                  style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
                >
                  {titulo}
                </Texto>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{subtitulo}</Texto>
              </View>
              <ChevronRight size={icones.medio} color={tema.textoSuave} />
            </Toque>
          );
        })}
      </View>
    </BottomSheet>
  );
}
