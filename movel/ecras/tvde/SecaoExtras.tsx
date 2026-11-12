// Aba Extras do TVDE, só para ver: a conta destino da receita e a fonte (na web são seletores), a
// Segurança Social por mês de pagamento e as despesas do TVDE (na web, com formulários). Aqui não
// há nada que escreva; as frases são as da web.
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import type { ConfigConta, DadosTvde } from "@partilhado/types";
import {
  extrasDoTvde,
  type Formatadores,
  type ItemExtra,
} from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { estiloVidro, numeros } from "../../componentes/base";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { altura, espaco, letra, peso, useTema } from "../../tema";

function Bloco({
  testID,
  titulo,
  nota,
  children,
}: {
  testID: string;
  titulo: string;
  nota: string;
  children?: ReactNode;
}) {
  const tema = useTema();
  return (
    <View
      testID={testID}
      style={[
        estiloVidro(tema),
        { paddingHorizontal: espaco.margem, paddingVertical: espaco.lista, gap: espaco.medio },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
      >
        {titulo}
      </Text>
      <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{nota}</Text>
      {children}
    </View>
  );
}

/** Uma linha «nome ... valor» (a escolha atual, um mês de Seg. Social, uma despesa). */
function LinhaExtra({ nome, valor, lido }: { nome: string; valor: string; lido: string }) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  return (
    <View
      accessible
      accessibilityLabel={`${nome}, ${lido}`}
      style={{
        // Com letra muito grande o valor fica por baixo do nome.
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "flex-start" : "center",
        justifyContent: "space-between",
        gap: espaco.bloco,
        minHeight: altura.linhaCompacta,
      }}
    >
      <Text style={{ flex: letraGrande ? undefined : 1, color: tema.texto, fontSize: letra.corpo }}>
        {nome}
      </Text>
      <Text
        style={{
          color: tema.texto,
          fontSize: letra.corpo,
          fontWeight: peso.medio,
          ...numeros,
        }}
      >
        {valor}
      </Text>
    </View>
  );
}

/** A escolha atual (a conta destino ou a fonte): o nome acessível junta o título e o valor. */
function Escolha({ titulo, valor }: { titulo: string; valor: string }) {
  const tema = useTema();
  return (
    <Text
      accessible
      accessibilityLabel={`${titulo}: ${valor}`}
      style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
    >
      {valor}
    </Text>
  );
}

const lista = (itens: ItemExtra[]) =>
  itens.map((i) => <LinhaExtra key={i.id} nome={i.nome} valor={i.valor} lido={i.valorLido} />);

export default function SecaoExtras({
  dados,
  cfgConta,
  formatadores,
}: {
  dados: DadosTvde;
  cfgConta: Pick<ConfigConta, "contasCartoes" | "instituicoes">;
  formatadores: Formatadores;
}) {
  const tema = useTema();
  const e = extrasDoTvde({ dados, cfgConta, formatadores });
  return (
    <View style={{ gap: espaco.bloco }}>
      <Bloco testID="tvde-conta" titulo={e.conta.titulo} nota={e.conta.nota}>
        {e.conta.aviso !== undefined ? (
          <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{e.conta.aviso}</Text>
        ) : (
          <Escolha titulo={e.conta.titulo} valor={e.conta.valor ?? "—"} />
        )}
      </Bloco>
      <Bloco testID="tvde-fonte" titulo={e.fonte.titulo} nota={e.fonte.nota}>
        <Escolha titulo={e.fonte.titulo} valor={e.fonte.valor} />
      </Bloco>
      <Bloco testID="tvde-seg" titulo={e.segSocial.titulo} nota={e.segSocial.nota}>
        {lista(e.segSocial.itens)}
      </Bloco>
      <Bloco testID="tvde-despesas" titulo={e.despesas.titulo} nota={e.despesas.nota}>
        {lista(e.despesas.itens)}
      </Bloco>
    </View>
  );
}
