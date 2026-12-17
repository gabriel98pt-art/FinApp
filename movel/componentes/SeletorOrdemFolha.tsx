import { useState } from "react";
import { View } from "react-native";
import { ArrowDown, ArrowUp, ArrowUpDown, Check } from "lucide-react-native";
import type { LinhaOrdem } from "@partilhado/utils/lancamentos/ordem";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import Botao from "./Botao";
import PainelFlutuante from "./PainelFlutuante";
import Toque from "./Toque";
import Texto from "./Texto";

/** Nome da ordem atual, para o botão. Num par diz também para que lado está. */
export function rotuloDaOrdem<T extends string>(linhas: LinhaOrdem<T>[], valor: T): string {
  for (const linha of linhas) {
    if (linha.tipo === "simples") {
      if (linha.valor === valor) return linha.rotulo;
    } else if (linha.desc === valor || linha.asc === valor) {
      return `${linha.rotulo}, ${linha.asc === valor ? "crescente" : "decrescente"}`;
    }
  }
  return "";
}

/** Botão redondo de ordenação com a lista de ordens numa folha (porte de `SeletorOrdemFolha`):
 *  para listas com mais critérios do que o `SeletorOrdem` simples, como as Parcelas. Os critérios
 *  que existem nos dois sentidos (mais recentes e mais antigas, maior e menor valor) entram como
 *  um `par`: uma linha só, com uma seta que troca o sentido a cada toque. Genérico no tipo da
 *  ordem; cada ecrã passa as suas linhas. */
export default function SeletorOrdemFolha<T extends string>({
  valor,
  linhas,
  aoMudar,
}: {
  valor: T;
  linhas: LinhaOrdem<T>[];
  aoMudar: (o: T) => void;
}) {
  const tema = useTema();
  const [aberta, setAberta] = useState(false);

  function escolher(o: T) {
    aoMudar(o);
    setAberta(false);
  }

  const estiloLinha = (ativa: boolean) => ({
    minHeight: alvo,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    paddingHorizontal: espaco.bloco,
    borderRadius: raio.pequeno,
    backgroundColor: ativa ? tema.superficie2 : "transparent",
  });
  const estiloTexto = (ativa: boolean) => ({
    color: ativa ? tema.destaqueTexto : tema.texto,
    fontSize: letra.titulo,
    fontWeight: ativa ? peso.medio : peso.normal,
  });

  return (
    <>
      <Botao
        variante="neutro"
        tamanho="pequeno"
        soIcone
        accessibilityLabel={`Ordenar por, atual: ${rotuloDaOrdem(linhas, valor)}`}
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
          {linhas.map((linha) => {
            if (linha.tipo === "simples") {
              const ativa = valor === linha.valor;
              return (
                <Toque
                  resposta="fundo"
                  key={linha.valor}
                  accessibilityRole="radio"
                  accessibilityLabel={linha.rotulo}
                  accessibilityState={{ checked: ativa }}
                  onPress={() => escolher(linha.valor)}
                  style={estiloLinha(ativa)}
                >
                  <Texto style={estiloTexto(ativa)}>{linha.rotulo}</Texto>
                  {ativa && <Check size={icones.pequeno} color={tema.destaqueTexto} />}
                </Toque>
              );
            }
            // Num par, a seta mostra para que lado a lista está ordenada; na linha que não está
            // escolhida aponta para baixo, por onde começa se for tocada. Tocar de novo inverte.
            const ativa = valor === linha.desc || valor === linha.asc;
            const paraCima = valor === linha.asc;
            const Seta = paraCima ? ArrowUp : ArrowDown;
            return (
              <Toque
                resposta="fundo"
                key={`${linha.desc}/${linha.asc}`}
                accessibilityRole="radio"
                accessibilityLabel={
                  ativa
                    ? `${linha.rotulo}, ${paraCima ? "crescente" : "decrescente"}`
                    : linha.rotulo
                }
                accessibilityState={{ checked: ativa }}
                onPress={() => escolher(valor === linha.desc ? linha.asc : linha.desc)}
                style={estiloLinha(ativa)}
              >
                <Texto style={estiloTexto(ativa)}>{linha.rotulo}</Texto>
                <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
                  <Seta
                    size={icones.pequeno}
                    color={ativa ? tema.destaqueTexto : tema.textoSuave}
                  />
                  {ativa && <Check size={icones.pequeno} color={tema.destaqueTexto} />}
                </View>
              </Toque>
            );
          })}
        </View>
      </PainelFlutuante>
    </>
  );
}
