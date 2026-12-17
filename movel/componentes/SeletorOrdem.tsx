import { useState } from "react";
import { View } from "react-native";
import { ArrowUpDown, Check } from "lucide-react-native";
import { ORDENS, ROTULOS_ORDEM, type Ordem } from "@partilhado/utils/lancamentos/ordem";
import { letra, raio, useTema, peso, icones, espaco, alvo } from "../tema";
import Botao from "./Botao";
import PainelFlutuante from "./PainelFlutuante";
import Toque from "./Toque";
import Texto from "./Texto";

/** Ordenação das listas de lançamentos (porte de `SeletorOrdem`): um botão redondo que abre a
 *  folha com as quatro opções, a atual marcada. Não persiste: sair do ecrã volta a «Mais recentes». */
export default function SeletorOrdem({
  valor,
  aoMudar,
}: {
  valor: Ordem;
  aoMudar: (o: Ordem) => void;
}) {
  const tema = useTema();
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <Botao
        variante="neutro"
        tamanho="pequeno"
        soIcone
        accessibilityLabel={`Ordenar por, atual: ${ROTULOS_ORDEM[valor]}`}
        aoTocar={() => setAberta(true)}
      >
        <ArrowUpDown size={icones.medio} color={tema.texto} />
      </Botao>
      <PainelFlutuante
        tituloFixo
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Ordenar por"
      >
        <View style={{ gap: espaco.fino, paddingBottom: espaco.medio }}>
          {ORDENS.map((o) => {
            const ativa = o === valor;
            return (
              <Toque
                resposta="fundo"
                key={o}
                accessibilityRole="radio"
                accessibilityLabel={ROTULOS_ORDEM[o]}
                accessibilityState={{ checked: ativa }}
                onPress={() => {
                  aoMudar(o);
                  setAberta(false);
                }}
                style={{
                  minHeight: alvo,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: espaco.bloco,
                  borderRadius: raio.pequeno,
                  backgroundColor: ativa ? tema.superficie2 : "transparent",
                }}
              >
                <Texto
                  style={{
                    color: ativa ? tema.destaqueTexto : tema.texto,
                    fontSize: letra.titulo,
                    fontWeight: ativa ? peso.medio : peso.normal,
                  }}
                >
                  {ROTULOS_ORDEM[o]}
                </Texto>
                {ativa && <Check size={icones.pequeno} color={tema.destaqueTexto} />}
              </Toque>
            );
          })}
        </View>
      </PainelFlutuante>
    </>
  );
}
