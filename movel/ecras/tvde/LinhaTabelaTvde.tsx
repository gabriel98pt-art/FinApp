// Uma linha das tabelas de Meses e de Períodos. A web tem 4 colunas lado a lado, que numa largura de
// telemóvel (e com letra grande) não cabem: aqui segue-se o padrão das listas da Análise, o nome
// à esquerda com os valores menores por baixo e o valor principal (o Líquido ou o Lucro, a negrito
// e a verde como na web) à direita. Cada linha é um bloco para o leitor de ecrã.
import { Text, View } from "react-native";
import type { LinhaTabela } from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { numeros } from "../../componentes/base";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { espaco, letra, peso, raio, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

export default function LinhaTabelaTvde({ linha, fio }: { linha: LinhaTabela; fio: boolean }) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const principal = linha.colunas[linha.colunas.length - 1];
  const outras = linha.colunas.slice(0, -1);
  return (
    <View
      accessible
      accessibilityLabel={[linha.nome, ...linha.colunas.map((c) => `${c.rotulo} ${c.lido}`)].join(
        ", ",
      )}
      accessibilityState={{ selected: linha.destacada }}
      style={{
        // Com letra muito grande o valor principal fica por baixo do nome e dos outros valores.
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "stretch" : "center",
        gap: espaco.bloco,
        minHeight: 54,
        paddingVertical: espaco.medio,
        paddingHorizontal: espaco.selo,
        borderTopWidth: fio ? 1 : 0,
        borderTopColor: tema.separador,
        // O mês escolhido no cabeçalho fica realçado.
        borderRadius: raio.pequeno,
        backgroundColor: linha.destacada ? tema.superficie2 : "transparent",
      }}
    >
      <View style={letraGrande ? { gap: 2 } : { flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          style={{
            color: tema.texto,
            fontSize: letra.titulo,
            fontWeight: peso.forte,
            textTransform: "capitalize",
          }}
        >
          {linha.nome}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: espaco.bloco }}>
          {outras.map((c) => (
            <Texto
              key={c.rotulo}
              style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}
            >
              {`${c.rotulo} ${c.valor}`}
            </Texto>
          ))}
        </View>
      </View>
      <View style={{ alignItems: letraGrande ? "flex-start" : "flex-end", flexShrink: 0 }}>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{principal.rotulo}</Texto>
        <Text
          style={{
            color: tema.verde,
            fontSize: letra.titulo,
            fontWeight: peso.extra,
            ...numeros,
          }}
        >
          {principal.valor}
        </Text>
      </View>
    </View>
  );
}
