import { createElement } from "react";
import { View } from "react-native";
import { alvo, raio, useTema, icones, espaco } from "../tema";
import Botao from "./Botao";
import PainelFlutuante from "./PainelFlutuante";
import { ICONES_CATEGORIA } from "./iconesCategoria";
import { nomeDoIcone } from "./nomesAcessiveis";
import Toque from "./Toque";

/** Grelha de ícones numa folha (porte de `src/components/SeletorIcone.tsx`): os ícones de
 *  `ICONES_CATEGORIA` (os mesmos ids da web) e o botão «Sem ícone», que devolve `null`. Rola, porque
 *  são muitos. O nome acessível de cada um é o nome em português (`nomesAcessiveis.ts`), não o id. Quem chama fecha a folha e grava. */
export default function SeletorIcone({
  aberta,
  aoFechar,
  titulo,
  valor,
  aoEscolher,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** Id do ícone escolhido hoje, ou "" quando não há nenhum. */
  valor: string;
  aoEscolher: (icone: string | null) => void;
}) {
  const tema = useTema();
  return (
    <PainelFlutuante aberta={aberta} aoFechar={aoFechar} titulo={titulo} tamanho="grande">
      <View style={{ gap: espaco.bloco, paddingBottom: espaco.margem }}>
        <Botao variante="fantasma" tamanho="pequeno" aoTocar={() => aoEscolher(null)}>
          Sem ícone
        </Botao>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {ICONES_CATEGORIA.map(({ id, Icone }) => {
            const ativo = id === valor;
            return (
              <Toque
                resposta="encolher"
                key={id}
                accessibilityRole="button"
                accessibilityLabel={nomeDoIcone(id)}
                accessibilityState={{ selected: ativo }}
                onPress={() => aoEscolher(id)}
                style={{
                  width: "14%",
                  aspectRatio: 1,
                  minWidth: alvo,
                  minHeight: alvo,
                  padding: espaco.fino,
                }}
              >
                <View
                  style={{
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: raio.pequeno,
                    borderWidth: 1,
                    borderColor: ativo ? tema.destaque : "transparent",
                    backgroundColor: ativo ? tema.superficie3 : tema.superficie2,
                  }}
                >
                  {createElement(Icone, {
                    size: icones.grande,
                    color: ativo ? tema.destaqueTexto : tema.texto,
                  })}
                </View>
              </Toque>
            );
          })}
        </View>
      </View>
    </PainelFlutuante>
  );
}
