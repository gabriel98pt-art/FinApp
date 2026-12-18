import { View } from "react-native";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Car,
  ChevronRight,
  type LucideIcon,
} from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import { comOpacidade } from "./base";
import BottomSheet from "./BottomSheet";
import type { TipoFolha } from "./RegistoRapido";
import Toque from "./Toque";
import Texto from "./Texto";

export const OPCOES_DO_REGISTO: {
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
    Icone: ArrowUpRight,
  },
  {
    categoria: "Receita",
    tipo: "receita",
    titulo: "Nova receita",
    subtitulo: "Salário ou outra entrada",
    Icone: ArrowDownLeft,
  },
  {
    categoria: "Veículo",
    tipo: "carga",
    titulo: "Veículo",
    subtitulo: "Abastecimento ou despesa do carro",
    Icone: Car,
  },
];

/** O que o «+» oferece: Despesa e Receita e, só com o módulo Veículo ligado, Veículo. É a lista de
 *  quem abre o registo (o leque da `BarraAbas` usa-a) e do `MenuRegisto`. */
export const opcoesDoRegisto = (showVeiculo: boolean) =>
  OPCOES_DO_REGISTO.filter((o) => o.categoria !== "Veículo" || showVeiculo);

/** Menu do «+» (porte de `src/layout/MenuRegistroRapido.tsx`): a primeira escolha antes do
 *  registo: Nova despesa, Nova receita e, só com o módulo Veículo ligado (`cfg.showVeiculo`), Veículo
 *  (a folha escolhe depois entre abastecimento e despesa, como na web). Cada linha usa a cor da
 *  categoria que a folha seguinte vai vestir. Quem abre a folha
 *  depois espera por `aoFicarFechada` (duas folhas nativas não se trocam a meio da saída).
 *  Desde 17/12/2026 a `BarraAbas` já não o abre (o «+» abre o `MenuEmLeque`, sem folha); fica por
 *  decisão do Gabriel e só as opções são reutilizadas. */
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
  const opcoes = opcoesDoRegisto(cfg.showVeiculo);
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
              {/* O subtítulo só se ouve (accessibilityHint): no ecrã o título já chega. */}
              <Texto
                style={{
                  flex: 1,
                  color: tema.texto,
                  fontSize: letra.titulo,
                  fontWeight: peso.medio,
                }}
              >
                {titulo}
              </Texto>
              <ChevronRight size={icones.medio} color={tema.textoSuave} />
            </Toque>
          );
        })}
      </View>
    </BottomSheet>
  );
}
