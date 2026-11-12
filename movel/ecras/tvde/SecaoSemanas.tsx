// Aba Semanas do TVDE: as semanas da mais recente para a mais antiga, 15 de cada vez («Ver mais»
// em vez das páginas da web, como nas Transações). Só leitura: sem «+», sem menu da linha (a web tem
// Editar, Registar receita e Apagar).
import { useState } from "react";
import { Text, View } from "react-native";
import { CarTaxiFront } from "lucide-react-native";
import {
  NOTA_EUR,
  linhasDasSemanas,
  type Formatadores,
} from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import type { DadosTvde } from "@partilhado/types";
import { estiloVidro } from "../../componentes/base";
import Botao from "../../componentes/Botao";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoLista } from "../../componentes/Esqueleto";
import ItemComMenu from "../../componentes/ItemComMenu";
import { ITENS_POR_PAGINA } from "../../componentes/ListaLancamentos";
import { espaco, letra, useTema } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import SeloTeste from "./SeloTeste";

export default function SecaoSemanas({
  dados,
  hoje,
  formatadores,
  carregado,
  erro,
}: {
  dados: DadosTvde;
  hoje: Date;
  formatadores: Formatadores;
  carregado: boolean;
  erro: boolean;
}) {
  const tema = useTema();
  const [visiveis, setVisiveis] = useState(ITENS_POR_PAGINA);
  const { linhas, total, vazio } = linhasDasSemanas({ dados, hoje, formatadores, visiveis });

  let lista;
  if (linhas.length > 0) {
    lista = (
      <View style={{ gap: espaco.bloco }}>
        <View
          testID="tvde-semanas"
          style={[estiloVidro(tema), { paddingHorizontal: espaco.lista, paddingVertical: 2 }]}
        >
          {linhas.map((l, i) => (
            <ItemComMenu
              key={l.n}
              somenteLeitura
              fio={i > 0}
              nome={l.nome}
              detalhe={l.detalhe}
              valor={l.valor}
              rotuloLido={[l.nome, l.teste ? "teste" : null, l.detalheLido, l.valorLido]
                .filter(Boolean)
                .join(", ")}
              extra={l.teste ? <SeloTeste /> : undefined}
            />
          ))}
        </View>
        {linhas.length < total && (
          <Botao
            variante="neutro"
            tamanho="pequeno"
            aoTocar={() => setVisiveis(visiveis + ITENS_POR_PAGINA)}
          >
            Ver mais
          </Botao>
        )}
      </View>
    );
  } else if (erro) {
    // Sem semanas e com erro de sincronização: o aviso (acima das abas) substitui o «vazio»,
    // porque «nada registado» seria afirmar o que não se sabe.
    lista = null;
  } else if (carregado && vazio) {
    lista = <EstadoVazio Icone={CarTaxiFront} mensagem={vazio.mensagem} sub={vazio.sub} />;
  } else {
    lista = <EsqueletoLista />;
  }

  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo="Semanas" />
      {lista}
      <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, textAlign: "center" }}>
        {NOTA_EUR}
      </Text>
    </View>
  );
}
