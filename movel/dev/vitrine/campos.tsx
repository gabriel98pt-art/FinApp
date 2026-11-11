import { useState } from "react";
import { Text, View } from "react-native";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../../componentes/Botao";
import BottomSheet from "../../componentes/BottomSheet";
import CampoMoeda from "../../componentes/CampoMoeda";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import Seletor from "../../componentes/Seletor";
import SeletorCategoria from "../../componentes/SeletorCategoria";
import SeletorData from "../../componentes/SeletorData";
import SeletorMes from "../../componentes/SeletorMes";
import { espaco, letra, raio, useTema } from "../../tema";

export default function SeccaoCampos() {
  const tema = useTema();
  const [moeda, setMoeda] = useState<number | null>(123456);
  const [destaque, setDestaque] = useState<number | null>(null);
  const [data, setData] = useState(hojeIso());
  const [mes, setMes] = useState(mesAtual());
  const [tipo, setTipo] = useState("credit");
  const [categoria, setCategoria] = useState("Alimentação");
  const [folha, setFolha] = useState(false);
  const [grande, setGrande] = useState(false);
  const [nota, setNota] = useState<number | null>(null);

  return (
    <View style={{ gap: espaco.bloco }}>
      <View
        style={{
          backgroundColor: tema.superficie,
          borderRadius: raio.pequeno,
          paddingHorizontal: espaco.bloco,
        }}
      >
        <CampoMoeda valor={moeda} aoMudar={setMoeda} accessibilityLabel="Valor" />
      </View>
      <CampoValorDestaque valor={destaque} aoMudar={setDestaque} />
      <CampoValorDestaque rotulo="Recebido" valor={moeda} aoMudar={setMoeda} tom="receita" />
      <SeletorData valor={data} aoMudar={setData} />
      <SeletorMes mes={mes} aoMudar={setMes} />
      <Seletor
        rotulo="Tipo"
        valor={tipo}
        opcoes={["credit", "debit"]}
        aoMudar={setTipo}
        rotuloOpcao={(v) => (v === "credit" ? "Crédito" : "Débito")}
      />
      <SeletorCategoria
        valor={categoria}
        opcoes={["Alimentação", "Combustível", "Saúde", "Wise", "Outros"]}
        aoMudar={setCategoria}
        rotuloVazio="Sem categoria"
      />
      <View style={{ flexDirection: "row", gap: espaco.medio }}>
        <Botao variante="secundario" aoTocar={() => setFolha(true)}>
          Folha pequena
        </Botao>
        <Botao variante="secundario" aoTocar={() => setGrande(true)}>
          Folha grande
        </Botao>
      </View>
      <BottomSheet
        aberta={folha}
        aoFechar={() => setFolha(false)}
        titulo="Nova despesa"
        temAlteracoes={nota !== null}
      >
        <View style={{ gap: espaco.bloco, paddingBottom: espaco.margem }}>
          <CampoValorDestaque valor={nota} aoMudar={setNota} />
          <SeletorData valor={data} aoMudar={setData} />
          <SeletorCategoria
            valor={categoria}
            opcoes={["Alimentação", "Combustível", "Saúde"]}
            aoMudar={setCategoria}
          />
          <Botao
            variante="primario"
            tamanho="grande"
            aoTocar={() => {
              setNota(null);
              setFolha(false);
            }}
          >
            Guardar
          </Botao>
        </View>
      </BottomSheet>
      <BottomSheet
        aberta={grande}
        aoFechar={() => setGrande(false)}
        titulo="Registo rápido"
        tamanho="grande"
        aoVoltar={() => setGrande(false)}
      >
        {Array.from({ length: 30 }, (_, i) => (
          <Text key={i} style={{ color: tema.texto, fontSize: letra.titulo, paddingVertical: 10 }}>
            Linha {i + 1}
          </Text>
        ))}
      </BottomSheet>
    </View>
  );
}
