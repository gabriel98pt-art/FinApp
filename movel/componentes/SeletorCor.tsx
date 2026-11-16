import { View } from "react-native";
import { Check } from "lucide-react-native";
import { CONTRASTE_MINIMO_COR_APP, CORES_GRELHA } from "@partilhado/utils/dados/montarDefinicoes";
import { corDoIconeSobre, razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { useTema } from "../tema";
import Botao from "./Botao";
import BottomSheet from "./BottomSheet";
import { nomeDaCor } from "./nomesAcessiveis";
import { useLetraGrande } from "./useLetraGrande";
import Toque from "./Toque";

/** Diâmetro da cor e do anel que marca a ativa; a célula (1/6 da largura) tem sempre mais de 44. */
const COR = 34;
const ANEL = 44;

/** Grelha de cores numa folha (porte de `src/components/SeletorCor.tsx`): a mesma grelha de 6
 *  colunas (`CORES_GRELHA`, a `CORES_CATEGORIA` da web) e o botão «Cor automática», que devolve
 *  `null`. A cor ativa leva uma marca com a cor do contraste (`corDoIconeSobre`) e um anel.
 *  `coresEmUso` marca com um pontinho as cores de OUTRAS categorias e avisa no nome acessível, sem
 *  impedir a escolha. `corDeFundo` (só as Cores do aplicativo, onde a cor vira texto) desliga as
 *  cores com contraste abaixo de 4,5 contra algum desses fundos, sem as tirar da grelha, e o leitor
 *  de ecrã lê «contraste insuficiente». O nome acessível de cada cor é o nome em português
 *  (`nomesAcessiveis.ts`), nunca o hex. Quem chama fecha a folha e grava. */
export default function SeletorCor({
  aberta,
  aoFechar,
  titulo,
  valor,
  aoEscolher,
  coresEmUso,
  corDeFundo,
  cores = CORES_GRELHA,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** A cor escolhida hoje, ou "" quando não há. */
  valor: string;
  aoEscolher: (cor: string | null) => void;
  coresEmUso?: string[];
  corDeFundo?: string[];
  /** A grelha a oferecer; por omissão `CORES_GRELHA`. As fontes de receita passam
   *  `CORES_GRELHA_FONTE`, que tem o verde à frente. */
  cores?: readonly string[];
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={titulo}
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View style={{ gap: 12, paddingBottom: 16 }}>
        <Botao variante="fantasma" tamanho="pequeno" aoTocar={() => aoEscolher(null)}>
          Cor automática
        </Botao>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {cores.map((c) => {
            const ativa = c === valor;
            const emUso = !ativa && !!coresEmUso?.includes(c);
            const reprovada =
              !!corDeFundo &&
              corDeFundo.some((f) => razaoContraste(c, f) < CONTRASTE_MINIMO_COR_APP);
            return (
              <Toque
                resposta="encolher"
                key={c}
                accessibilityRole="button"
                accessibilityLabel={
                  reprovada
                    ? `Cor ${nomeDaCor(c)}, contraste insuficiente`
                    : emUso
                      ? `Cor ${nomeDaCor(c)}, já usada por outra categoria`
                      : `Cor ${nomeDaCor(c)}`
                }
                accessibilityState={
                  reprovada ? { selected: ativa, disabled: true } : { selected: ativa }
                }
                // `undefined` e não `false`: o Pressable acrescentaria `disabled: false` ao estado.
                disabled={reprovada || undefined}
                onPress={() => aoEscolher(c)}
                style={{
                  width: `${100 / 6}%`,
                  minHeight: ANEL + 8,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    width: ANEL,
                    height: ANEL,
                    borderRadius: ANEL / 2,
                    borderWidth: 2,
                    borderColor: ativa ? tema.texto : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: COR,
                      height: COR,
                      borderRadius: COR / 2,
                      backgroundColor: c,
                      // Como a web: a cor que reprova o contraste fica apagada.
                      opacity: reprovada ? 0.3 : 1,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {ativa && (
                      <Check
                        testID="cor-marca"
                        size={16}
                        strokeWidth={3}
                        color={corDoIconeSobre(c)}
                      />
                    )}
                  </View>
                  {emUso && (
                    <View
                      testID="cor-em-uso"
                      style={{
                        position: "absolute",
                        bottom: 1,
                        right: 1,
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: tema.texto,
                        borderWidth: 1.5,
                        borderColor: tema.fundo,
                      }}
                    />
                  )}
                </View>
              </Toque>
            );
          })}
        </View>
      </View>
    </BottomSheet>
  );
}
