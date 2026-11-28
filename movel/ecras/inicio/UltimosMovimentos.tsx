import { useState } from "react";
import { Text, View } from "react-native";
import { Pencil, Trash2 } from "lucide-react-native";
import type { Currency, Id } from "@partilhado/types";
import { MESES_CURTOS_PT } from "@partilhado/utils/lancamentos/calculos";
import { CURRENCY_SYMBOLS, formatCents } from "@partilhado/utils/dinheiro/money";
import { entraDinheiro, type Transacao } from "@partilhado/utils/lancamentos/transacoes";
import { numeros } from "../../componentes/base";
import IconeLinha from "../../componentes/IconeLinha";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import MenuAcoesItem from "../../componentes/MenuAcoesItem";
import { espaco, letra, useTema, peso, altura } from "../../tema";
import SecaoInicio, { FioDeLinha } from "./SecaoInicio";
import Toque from "../../componentes/Toque";
import { adaptarAoIdioma } from "../../idioma/idioma";

/** Quantos movimentos se mostram no cartão. */
export const QUANTOS_MOVIMENTOS = 4;

/** Uma linha. Receita e despesa abrem o menu de Editar e Apagar (a web abre logo o editor; aqui
 *  segue-se o menu das outras listas); os outros tipos (fixa, parcela, transferência, veículo) não
 *  têm editor próprio e levam a Cartões, que chega na P5, por isso continuam só de leitura. */
function LinhaMovimento({
  t,
  moeda,
  discreto,
  aoEditar,
  aoExcluir,
}: {
  t: Transacao;
  moeda: Currency;
  discreto: boolean;
  aoEditar?: (tipo: "despesa" | "receita", id: Id) => void;
  aoExcluir?: (tipo: "despesa" | "receita", id: Id) => void;
}) {
  const tema = useTema();
  const [menuAberto, setMenuAberto] = useState(false);
  const entrada = entraDinheiro(t);
  const data = `${Number(t.data.slice(8, 10))} ${MESES_CURTOS_PT[Number(t.data.slice(5, 7)) - 1]}`;
  const sub = `${t.categoria ? `${t.categoria} · ` : ""}${data}`;
  const valor = discreto
    ? VALOR_DISCRETO
    : `${entrada ? "+" : "−"}${CURRENCY_SYMBOLS[moeda]} ${formatCents(Math.abs(t.valor))}`;
  const nome = `${t.titulo}, ${sub}, ${discreto ? "valor oculto" : valor}`;
  const tipo = t.origem === "receita" || t.origem === "despesa" ? t.origem : null;
  const editavel = tipo !== null && aoEditar !== undefined && aoExcluir !== undefined;

  const conteudo = (
    <>
      <IconeLinha categoria={t.categoria} entrada={entrada} />
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}
        >
          {t.titulo}
        </Text>
        <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, marginTop: espaco.fino }}>
          {sub}
        </Text>
      </View>
      <Text
        style={{
          color: entrada ? tema.verde : tema.texto,
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          ...numeros,
        }}
      >
        {valor}
      </Text>
    </>
  );
  const estilo = {
    minHeight: altura.linhaLista,
    flexDirection: "row",
    alignItems: "center",
    gap: espaco.bloco,
  } as const;

  if (!editavel) {
    return (
      <View accessible accessibilityLabel={nome} style={estilo}>
        {conteudo}
      </View>
    );
  }
  return (
    <View>
      <Toque
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel={nome}
        accessibilityHint={adaptarAoIdioma("Abre as ações")}
        onPress={() => setMenuAberto(true)}
        style={estilo}
      >
        {conteudo}
      </Toque>
      <MenuAcoesItem
        aberta={menuAberto}
        aoFechar={() => setMenuAberto(false)}
        titulo={t.titulo}
        acoes={[
          { rotulo: "Editar", Icone: Pencil, aoTocar: () => aoEditar(tipo, t.refId) },
          {
            rotulo: "Apagar",
            Icone: Trash2,
            aoTocar: () => aoExcluir(tipo, t.refId),
            tom: "perigo",
          },
        ]}
      />
    </View>
  );
}

/** Os últimos movimentos do mês do seletor (porte de `UltimosMovimentos`): a lista de
 *  `transacoesDoMes`, já cortada nos mais recentes. Sem `aoEditar` e `aoExcluir` é só de leitura. */
export default function UltimosMovimentos({
  movimentos,
  moeda,
  discreto,
  aoVerTodos,
  aoEditar,
  aoExcluir,
}: {
  movimentos: Transacao[];
  moeda: Currency;
  discreto: boolean;
  aoVerTodos: () => void;
  aoEditar?: (tipo: "despesa" | "receita", id: Id) => void;
  aoExcluir?: (tipo: "despesa" | "receita", id: Id) => void;
}) {
  if (movimentos.length === 0) return null;
  return (
    <SecaoInicio titulo="Últimos movimentos" verTodos="Ver todos" aoVerTodos={aoVerTodos}>
      {movimentos.slice(0, QUANTOS_MOVIMENTOS).map((t, i) => (
        <View key={t.chave}>
          {i > 0 && <FioDeLinha />}
          <LinhaMovimento
            t={t}
            moeda={moeda}
            discreto={discreto}
            aoEditar={aoEditar}
            aoExcluir={aoExcluir}
          />
        </View>
      ))}
    </SecaoInicio>
  );
}
