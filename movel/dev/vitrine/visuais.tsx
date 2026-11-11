import { View } from "react-native";
import { Receipt } from "lucide-react-native";
import Avatar from "../../componentes/Avatar";
import Botao from "../../componentes/Botao";
import CategoriaBolha from "../../componentes/CategoriaBolha";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoBloco, EsqueletoLista, EsqueletoRegiao } from "../../componentes/Esqueleto";
import KpiCard from "../../componentes/KpiCard";
import { estiloVidro } from "../../componentes/base";
import { espaco, useTema } from "../../tema";

export default function SeccaoVisuais() {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.bloco }}>
      <View style={{ flexDirection: "row", gap: espaco.bloco, alignItems: "center" }}>
        <Avatar nome="Gabriel Castro" tamanho={44} />
        <Avatar nome="Ana" tamanho={32} />
        <Avatar email="x@y.pt" tamanho={32} />
        <CategoriaBolha categoria="Alimentação" />
        <CategoriaBolha categoria="Combustível" tamanho={44} />
        <CategoriaBolha categoria="Wise" />
      </View>
      <View style={[estiloVidro(tema), { paddingHorizontal: espaco.margem }]}>
        <KpiCard rotulo="Receitas" valor="€ 2.450,00" tom="verde" />
        <KpiCard rotulo="Despesas" sub="12 lançamentos" valor="€ 1.830,40" />
        <KpiCard rotulo="Fatura em aberto" valor="€ 312,00" tom="vermelho" aoClicar={() => {}} />
        <KpiCard rotulo="Saldo" valor="€ 619,60" tom="acento" discreto />
      </View>
      <EstadoVazio
        Icone={Receipt}
        mensagem="Nenhuma despesa neste mês"
        sub="Registe a primeira para a ver aqui."
        acao={
          <Botao variante="secundario" tamanho="pequeno">
            Registar
          </Botao>
        }
      />
      <EsqueletoRegiao rotulo="exemplo">
        <EsqueletoBloco altura={20} largura="60%" />
        <EsqueletoLista linhas={2} />
      </EsqueletoRegiao>
    </View>
  );
}
