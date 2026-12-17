import { useState } from "react";
import { Text, View } from "react-native";
import { CloudOff, Pencil, Plus, Tag, Trash2, type LucideIcon } from "lucide-react-native";
import type { Cents, Currency, Id, IsoDate } from "@partilhado/types";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { agruparPorDia, rotuloDoDia } from "@partilhado/utils/lancamentos/agruparPorDia";
import { total as somar } from "@partilhado/utils/lancamentos/calculos";
import { espaco, letra, useTema, peso, icones, altura } from "../tema";
import { estiloVidro, numeros } from "./base";
import Botao from "./Botao";
import EstadoVazio from "./EstadoVazio";
import { EsqueletoLista, EsqueletoRegiao } from "./Esqueleto";
import IconeLinha from "./IconeLinha";
import MenuAcoesItem, { type AcaoItem } from "./MenuAcoesItem";
import { GrelhaCategorias } from "./SeletorCategoria";
import { ESCALA_MAXIMA_CROMO, useLetraGrande } from "./useLetraGrande";
import Toque from "./Toque";
import Texto from "./Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

/** Itens por «página». Mesmo valor da web (`DC_PGS`); aqui cada «Ver mais» acrescenta uma. */
export const ITENS_POR_PAGINA = 15;

export interface ItemLista {
  id: Id;
  descricao: string;
  valor: Cents;
  data: IsoDate;
  /** Fonte (receita) ou categoria (despesa), já com a nota quando existe. */
  etiqueta: string;
  /** Nome puro da categoria ou fonte, só para o ícone: sem a nota. */
  categoria?: string;
  /** Terceira linha: hoje só a conta do líquido quando a despesa tem reembolso. */
  sub?: string;
  /** A linha aparece na lista mas não conta nos totais (pagamento de fatura, espelho de
   *  parcela). O total do dia também a deixa de fora, para bater com o do rodapé. */
  foraDoTotal?: boolean;
  /** Sem despesa gravada por trás (parcela em débito direto): tocar não abre editar nem apagar. */
  somenteLeitura?: boolean;
  /** Permite trocar a categoria em 1 toque no menu da linha (despesas correntes normais). */
  podeMudarCategoria?: boolean;
}

function dataCurta(data: IsoDate): string {
  return `${data.slice(8, 10)}/${data.slice(5, 7)}`;
}

/** Quanto a lista mostra com `pagina` «páginas» abertas. */
export function itensVisiveis<T>(itens: T[], paginas: number): T[] {
  return itens.slice(0, paginas * ITENS_POR_PAGINA);
}

/** Uma linha: tocar abre o menu de ações (Editar e Apagar), nunca vai direto ao formulário. */
function LinhaLancamento({
  item,
  tom,
  moeda,
  comData,
  aoEditar,
  aoExcluir,
  opcoesCategoria,
  aoMudarCategoria,
}: {
  item: ItemLista;
  tom: "verde" | "vermelho";
  moeda: Currency;
  /** Mostra a data na linha. Num bloco de um dia o cabeçalho já a diz. */
  comData: boolean;
  /** Sem estas duas a linha é só de leitura: não abre o menu de ações. */
  aoEditar?: (id: Id) => void;
  aoExcluir?: (id: Id) => void;
  opcoesCategoria?: string[];
  aoMudarCategoria?: (id: Id, categoria: string) => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const [menuAberto, setMenuAberto] = useState(false);
  // O sinal e a cor são POR ITEM, não pelo `tom` da lista: um reembolso é uma despesa de valor
  // negativo, dinheiro que VOLTOU (verde e com «+»), e o módulo evita o menos duplicado.
  const entrada = item.valor < 0 ? true : tom === "verde";
  const valor = `${entrada ? "+" : ""}${formatMoney(Math.abs(item.valor), moeda)}`;
  // A etiqueta igual à descrição («Salário / Salário») não se repete na segunda linha.
  const detalhe = [
    comData ? dataCurta(item.data) : "",
    item.etiqueta === item.descricao ? "" : item.etiqueta,
  ]
    .filter(Boolean)
    .join(" · ");

  const comMenu = aoEditar !== undefined && aoExcluir !== undefined && item.somenteLeitura !== true;
  const conteudo = (
    <>
      {/* Ícone e texto formam um bloco: com letra muito grande o valor passa para baixo dele, em
          vez de lhe roubar a largura (a descrição partia-se letra a letra). */}
      <View
        style={{
          ...(letraGrande ? {} : { flex: 1 }),
          flexDirection: "row",
          alignItems: "center",
          gap: espaco.bloco,
        }}
      >
        <IconeLinha categoria={item.categoria} entrada={entrada} />
        <View style={{ flex: 1, gap: espaco.fino }}>
          <Text
            numberOfLines={letraGrande ? undefined : 2}
            style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}
          >
            {item.descricao}
          </Text>
          {detalhe !== "" && (
            <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{detalhe}</Text>
          )}
          {item.sub !== undefined && (
            <Text style={{ color: tema.verde, fontSize: letra.rotulo, ...numeros }}>
              {item.sub}
            </Text>
          )}
        </View>
      </View>
      {/* Só o dinheiro que entra leva sinal e verde: a saída é o valor simples. */}
      <Text
        // Letra muito grande: o valor fica numa só linha que encolhe, em vez de partir em «+€» e o resto.
        numberOfLines={letraGrande ? 1 : undefined}
        adjustsFontSizeToFit={letraGrande}
        minimumFontScale={0.6}
        style={{
          color: entrada ? tema.verde : tema.texto,
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          ...(letraGrande ? { alignSelf: "flex-start" } : {}),
          ...numeros,
        }}
      >
        {valor}
      </Text>
    </>
  );
  const nome = `${item.descricao}, ${detalhe ? `${detalhe}, ` : ""}${valor}`;
  const estilo = {
    minHeight: altura.linhaLista,
    flexDirection: letraGrande ? "column" : "row",
    alignItems: letraGrande ? "stretch" : "center",
    gap: letraGrande ? espaco.fino : espaco.bloco,
    paddingVertical: letraGrande ? espaco.medio : 0,
  } as const;

  if (!comMenu) {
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
        titulo={item.descricao}
        acoes={[
          ...(item.podeMudarCategoria &&
          aoMudarCategoria &&
          opcoesCategoria &&
          opcoesCategoria.length > 0
            ? ([
                {
                  rotulo: "Categoria",
                  Icone: Tag,
                  passo: {
                    titulo: "Categoria",
                    corpo: ({ aoFechar }) => (
                      <GrelhaCategorias
                        valor={item.categoria ?? ""}
                        opcoes={opcoesCategoria}
                        aoEscolher={(nova) => {
                          aoFechar();
                          aoMudarCategoria(item.id, nova);
                        }}
                      />
                    ),
                  },
                },
              ] satisfies AcaoItem[])
            : []),
          { rotulo: "Editar", Icone: Pencil, aoTocar: () => aoEditar(item.id) },
          { rotulo: "Apagar", Icone: Trash2, aoTocar: () => aoExcluir(item.id), tom: "perigo" },
        ]}
      />
    </View>
  );
}

/** Fio fino entre linhas, começando depois do ícone (32 + 12). */
function Fio() {
  const tema = useTema();
  return (
    <View
      style={{
        height: 1,
        marginLeft: icones.quadrado + espaco.bloco,
        backgroundColor: tema.separador,
      }}
    />
  );
}

/** Lista de lançamentos (porte de `src/components/ListaLancamentos.tsx`): um cartão de vidro
 *  com o título e o «+», as linhas, o «Ver mais» e o rodapé de total. Sem paginador: o ecrã
 *  rola, e cada «Ver mais» mostra mais 15. */
export default function ListaLancamentos({
  titulo,
  itens,
  carregado,
  tom,
  vazio,
  vazioSub,
  vazioIcone,
  moeda,
  aoAdicionar,
  aoEditar,
  aoExcluir,
  opcoesCategoria,
  aoMudarCategoria,
  rotuloTotal = "Total",
  total,
  comRodape = true,
  erro = false,
  agruparPorDia: agrupar = false,
}: {
  /** Sem título, o cartão nasce sem cabeçalho (quem chama já mostrou o contexto). */
  titulo?: string;
  itens: ItemLista[];
  carregado: boolean;
  tom: "verde" | "vermelho";
  vazio: string;
  vazioSub?: string;
  vazioIcone: LucideIcon;
  moeda: Currency;
  /** Sem as três ações a lista é só de leitura: sem o «+» e sem menu nas linhas. */
  aoAdicionar?: () => void;
  aoEditar?: (id: Id) => void;
  /** Quem chama decide se confirma antes: aqui só se passa o id. */
  aoExcluir?: (id: Id) => void;
  opcoesCategoria?: string[];
  aoMudarCategoria?: (id: Id, categoria: string) => void;
  /** A sincronização caiu. Com itens em mão continuam a mostrar-se, com o aviso por cima; sem
   *  itens, o aviso ocupa o lugar do estado vazio, que aqui mentiria. */
  erro?: boolean;
  /** Texto do rodapé de total («Total julho 2026»). */
  rotuloTotal?: string;
  /** Total do rodapé quando não é a soma das linhas (Despesas mostra itens que não contam). */
  total?: Cents;
  /** Sem rodapé de total: quando o quadro do ecrã já mostra o mesmo número. */
  comRodape?: boolean;
  /** A lista está ordenada por data: separa-a em blocos de um dia, com o total do dia. */
  agruparPorDia?: boolean;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const [paginas, setPaginas] = useState(1);

  // O total é sempre de TODOS os itens recebidos (o mês inteiro), nunca só dos visíveis.
  const totalGeral = total ?? somar(itens);
  const visiveis = itensVisiveis(itens, paginas);

  const linha = (comData: boolean) => (item: ItemLista) => (
    <LinhaLancamento
      key={item.id}
      item={item}
      tom={tom}
      moeda={moeda}
      comData={comData}
      aoEditar={aoEditar}
      aoExcluir={aoExcluir}
      opcoesCategoria={opcoesCategoria}
      aoMudarCategoria={aoMudarCategoria}
    />
  );
  const comFios = (linhas: React.ReactElement[]) =>
    linhas.flatMap((l, i) => (i === 0 ? [l] : [<Fio key={`fio-${l.key}`} />, l]));

  const aviso = (
    <View
      accessible
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.medio,
        paddingVertical: espaco.medio,
      }}
    >
      <CloudOff size={icones.pequeno} color={tema.amarelo} />
      <Texto style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>
        Alguns dados não sincronizaram
      </Texto>
    </View>
  );

  return (
    <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
      {titulo && (
        <View
          style={{
            flexDirection: letraGrande ? "column" : "row",
            alignItems: letraGrande ? "flex-start" : "center",
            justifyContent: "space-between",
            gap: espaco.medio,
            minHeight: 32,
          }}
        >
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
            style={{
              flexShrink: 1,
              color: tema.texto,
              fontSize: letra.cabecalho,
              fontWeight: peso.medio,
              letterSpacing: -0.25,
            }}
          >
            {titulo}
          </Text>
          {aoAdicionar && (
            <Botao
              variante="secundario"
              tamanho="pequeno"
              soIcone
              accessibilityLabel={adaptarAoIdioma("Registar")}
              aoTocar={aoAdicionar}
            >
              <Plus size={icones.medio} color={tema.destaqueTexto} />
            </Botao>
          )}
        </View>
      )}

      {erro && itens.length > 0 && aviso}

      {erro && itens.length === 0 ? (
        aviso
      ) : !carregado ? (
        <EsqueletoRegiao rotulo="lançamentos">
          <EsqueletoLista />
        </EsqueletoRegiao>
      ) : itens.length === 0 ? (
        <EstadoVazio Icone={vazioIcone} mensagem={vazio} sub={vazioSub} />
      ) : (
        <>
          {agrupar ? (
            <View style={{ gap: espaco.secao }}>
              {agruparPorDia(visiveis).map((g) => {
                const contam = g.itens.filter((i) => !i.foraDoTotal);
                return (
                  <View key={g.dia} style={{ gap: espaco.pequeno }}>
                    <View
                      style={{
                        flexDirection: letraGrande ? "column" : "row",
                        alignItems: letraGrande ? "flex-start" : "center",
                        justifyContent: "space-between",
                        gap: letraGrande ? espaco.fino : espaco.bloco,
                        minHeight: 24,
                      }}
                    >
                      <Text
                        accessibilityRole="header"
                        style={{
                          color: tema.textoSuave,
                          fontSize: letra.rotulo,
                          fontWeight: peso.medio,
                        }}
                      >
                        {rotuloDoDia(g.dia)}
                      </Text>
                      {/* Um movimento só: o total repetiria o valor da linha. Conta-se só o que
                          entra no total: um dia de espelhos daria «€ 0,00» ao lado de linhas
                          com valor. */}
                      {contam.length >= 2 && (
                        <Text
                          style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}
                        >
                          {formatMoney(somar(contam), moeda)}
                        </Text>
                      )}
                    </View>
                    {comFios(g.itens.map(linha(false)))}
                  </View>
                );
              })}
            </View>
          ) : (
            <View>{comFios(visiveis.map(linha(true)))}</View>
          )}

          {visiveis.length < itens.length && (
            <Botao
              variante="neutro"
              tamanho="pequeno"
              style={{ alignSelf: "center" }}
              aoTocar={() => setPaginas(paginas + 1)}
            >
              Ver mais
            </Botao>
          )}

          {comRodape && (
            <View
              style={{
                flexDirection: letraGrande ? "column" : "row",
                alignItems: letraGrande ? "flex-start" : "center",
                justifyContent: "space-between",
                gap: letraGrande ? espaco.fino : espaco.bloco,
                paddingTop: espaco.bloco,
                borderTopWidth: 1,
                borderTopColor: tema.separador,
              }}
            >
              <Texto
                style={{
                  flexShrink: 1,
                  color: tema.textoSuave,
                  fontSize: letra.corpo,
                  fontWeight: peso.medio,
                }}
              >
                {rotuloTotal}
              </Texto>
              <Text
                style={{
                  color: tom === "verde" ? tema.verde : tema.texto,
                  fontSize: letra.titulo,
                  fontWeight: peso.medio,
                  ...numeros,
                }}
              >
                {formatMoney(totalGeral, moeda)}
              </Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}
