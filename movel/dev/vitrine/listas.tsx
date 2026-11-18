import { adaptarAoIdioma } from "../../idioma/idioma";
import { useState } from "react";
import { View } from "react-native";
import { Receipt } from "lucide-react-native";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { hojeIso, somarDias } from "@partilhado/utils/lancamentos/calculos";
import { estiloVidro } from "../../componentes/base";
import ItemComMenu from "../../componentes/ItemComMenu";
import ListaLancamentos, { type ItemLista } from "../../componentes/ListaLancamentos";
import { confirmarAcao } from "../../componentes/ConfirmarAcao";
import { espaco, useTema } from "../../tema";

const hoje = hojeIso();
const ITENS: ItemLista[] = [
  {
    id: "1",
    descricao: "Continente",
    valor: 5423,
    data: hoje,
    etiqueta: "Alimentação",
    categoria: "Alimentação",
  },
  {
    id: "2",
    descricao: "Galp",
    valor: 6120,
    data: hoje,
    etiqueta: "Combustível",
    categoria: "Combustível",
  },
  {
    id: "3",
    descricao: "Farmácia com um nome bastante comprido para quebrar em duas linhas",
    valor: 10000,
    data: somarDias(hoje, -1),
    etiqueta: "Saúde · Receita 1",
    categoria: "Saúde",
    sub: "100,00 − 75,00 reembolsado = 25,00 líquido",
  },
  {
    id: "4",
    descricao: "Reembolso seguro",
    valor: -7500,
    data: somarDias(hoje, -1),
    etiqueta: "Outros",
  },
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `m${i}`,
    descricao: `Movimento ${i + 1}`,
    valor: 1000 + i * 137,
    data: somarDias(hoje, -2 - i),
    etiqueta: "Outros",
  })),
];

export default function SeccaoListas() {
  const tema = useTema();
  const [itens, setItens] = useState(ITENS);
  const apagar = async (id: string) => {
    if (await confirmarAcao(adaptarAoIdioma("Apagar este lançamento?"))) {
      setItens((l) => l.filter((i) => i.id !== id));
      mostrarToast("Apagado");
    }
  };
  return (
    <View style={{ gap: espaco.bloco }}>
      <ListaLancamentos
        titulo="Despesas"
        itens={itens}
        carregado
        tom="vermelho"
        vazio="Nenhuma despesa"
        vazioIcone={Receipt}
        moeda="EUR"
        aoAdicionar={() => mostrarToast("Registar")}
        aoEditar={(id) => mostrarToast(`Editar ${id}`)}
        aoExcluir={apagar}
        rotuloTotal="Total julho 2026"
        agruparPorDia
      />
      <ListaLancamentos
        itens={[]}
        carregado={false}
        tom="verde"
        vazio="Nenhuma receita"
        vazioIcone={Receipt}
        moeda="EUR"
        aoAdicionar={() => {}}
        aoEditar={() => {}}
        aoExcluir={() => {}}
      />
      <ListaLancamentos
        itens={[]}
        carregado
        tom="verde"
        vazio="Nenhuma receita"
        vazioSub="Registe a primeira."
        vazioIcone={Receipt}
        moeda="EUR"
        aoAdicionar={() => {}}
        aoEditar={() => {}}
        aoExcluir={() => {}}
      />
      <View style={[estiloVidro(tema), { paddingHorizontal: espaco.margem }]}>
        <ItemComMenu
          nome="Renda"
          detalhe="Dia 1 · Casa"
          valor="€ 650,00"
          aoEditar={() => mostrarToast("Editar renda")}
          aoExcluir={() => mostrarToast("Apagar renda")}
        />
        <ItemComMenu
          fio
          nome="Internet"
          detalhe="Dia 8 · Casa"
          valor="€ 39,90"
          aoEditar={() => {}}
          aoExcluir={() => {}}
        />
      </View>
    </View>
  );
}
