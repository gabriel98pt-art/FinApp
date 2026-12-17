// Transações (P5b, extrato do mês): porte de `pages/Transacoes.tsx`, a primeira aba de Cartões.
// Tudo o que movimentou dinheiro no mês mostrado, num feed só, mais recente primeiro, em blocos de
// um dia com o total do dia, com pesquisa e filtros (categoria, conta e período). Os números vêm
// de `extratoDoMes` e `diasDoExtrato` (só juntam `transacoesDoMes`, `filtrarTransacoes` e
// `agruparPorDia`, como a página). NÃO grava nada por si: nas linhas de receita e de despesa,
// tocar abre Editar e Apagar, que são as ações da P4b (`registo/acoesLancamento`, com as travas:
// o pagamento de fatura edita-se e apaga-se em Cartões). As outras linhas (fixa, parcela,
// transferência, carga e despesa do veículo) abrem um detalhe que só lê, com o botão «Abrir em...»
// que a web tem quando faz sentido (P5e): a parcela vai a Parcelas, a fixa a Despesas (aba Fixas) e a
// transferência traz Editar e Apagar, que fecham o detalhe e abrem a folha e a pergunta de
// Cartões. A carga traz «Não foi uma recarga: mover para despesas». A carga e a despesa do veículo
// têm «Ver em Veículo» (P8a), que abre o Veículo já na aba Abastecimentos ou Despesas. Cada ação espera que o detalhe saia
// (`aoFicarFechada`): nunca duas folhas empilhadas, nem um alerta por cima de uma folha a sair.
import { useMemo, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { ListFilter, ListTree, Pencil, Search, Tag, Trash2, X } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { diasDoMes, hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import {
  diasDoExtrato,
  extratoDoMes,
  FILTROS_VAZIOS,
  filtroAtivo,
  filtrosDoPainel,
  type FiltrosExtrato,
  type LinhaDoExtrato,
} from "@partilhado/utils/lancamentos/quadroExtrato";
import {
  FILTRO_DESPESA,
  FILTRO_RECEITA,
  FILTRO_TRANSFERENCIA,
  type DadosTransacoes,
} from "@partilhado/utils/lancamentos/transacoes";
import AvisoDados from "../componentes/AvisoDados";
import { estiloVidro, numeros } from "../componentes/base";
import Botao from "../componentes/Botao";
import EcraSobreposto from "../componentes/EcraSobreposto";
import CategoriaBolha from "../componentes/CategoriaBolha";
import EstadoVazio from "../componentes/EstadoVazio";
import { EsqueletoLista, EsqueletoRegiao } from "../componentes/Esqueleto";
import IconeLinha from "../componentes/IconeLinha";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import LinhaDetalhe from "../componentes/LinhaDetalhe";
import { ITENS_POR_PAGINA } from "../componentes/ListaLancamentos";
import MenuAcoesItem, { type AcaoItem } from "../componentes/MenuAcoesItem";
import Seletor from "../componentes/Seletor";
import SeletorCategoria, { GrelhaCategorias } from "../componentes/SeletorCategoria";
import {
  editarLancamento,
  excluirLancamento,
  mudarCategoriaDespesa,
} from "../registo/acoesLancamento";
import { moverCargaComPergunta } from "../registo/acoesCartoes";
import { alvo, altura, espaco, letra, peso, raio, useTema, icones } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma, fraseComDado } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

/** «2026-07-03» → «03/07»: a data curta de uma opção do período. */
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** O período do filtro numa pílula: «03/07 – 10/07», «Desde 03/07» ou «Até 10/07». */
export function rotuloDoPeriodo(de: string, ate: string): string {
  if (de && ate) return `${ddmm(de)} – ${ddmm(ate)}`;
  return de ? `Desde ${ddmm(de)}` : `Até ${ddmm(ate)}`;
}
const dataCompleta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

type Dinheiro = (c: number) => string;

function LinhaDoDia({
  linha,
  dinheiro,
  opcoesCategoria,
  aoAbrirDetalhe,
}: {
  linha: LinhaDoExtrato;
  dinheiro: Dinheiro;
  opcoesCategoria: string[];
  aoAbrirDetalhe: (l: LinhaDoExtrato) => void;
}) {
  const tema = useTema();
  const [menuAberto, setMenuAberto] = useState(false);
  // Só o que entra leva sinal (+) e verde; a saída fica sem sinal, como no resto da app.
  const valor = `${linha.entrada ? "+" : ""}${dinheiro(linha.valor)}`;
  const valorOculto = valor.includes("•");
  const tipo = linha.origem === "receita" ? "receita" : "despesa";
  return (
    <View>
      <Toque
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel={`${linha.titulo}, ${linha.detalhe}, ${valorOculto ? "valor oculto" : valor}`}
        accessibilityHint={linha.editavel ? "Abre as ações" : "Abre o detalhe"}
        onPress={() => (linha.editavel ? setMenuAberto(true) : aoAbrirDetalhe(linha))}
        style={{
          minHeight: altura.linhaLista,
          flexDirection: "row",
          alignItems: "center",
          gap: espaco.bloco,
        }}
      >
        <IconeLinha categoria={linha.categoria} entrada={linha.entrada} />
        <View style={{ flex: 1, gap: espaco.fino }}>
          <Text numberOfLines={2} style={{ color: tema.texto, fontSize: letra.titulo }}>
            {linha.titulo}
          </Text>
          {linha.detalhe !== "" && (
            <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{linha.detalhe}</Text>
          )}
        </View>
        <Text
          style={{
            color: linha.entrada ? tema.verde : tema.texto,
            fontSize: letra.titulo,
            fontWeight: peso.medio,
            ...numeros,
          }}
        >
          {valorOculto ? VALOR_DISCRETO : valor}
        </Text>
      </Toque>
      {linha.editavel && (
        <MenuAcoesItem
          aberta={menuAberto}
          aoFechar={() => setMenuAberto(false)}
          titulo={linha.titulo}
          acoes={[
            ...(tipo === "despesa" && opcoesCategoria.length > 0
              ? ([
                  {
                    rotulo: "Categoria",
                    Icone: Tag,
                    passo: {
                      titulo: "Categoria",
                      corpo: ({ aoFechar }) => (
                        <GrelhaCategorias
                          valor={linha.categoria ?? ""}
                          opcoes={opcoesCategoria}
                          aoEscolher={(nova) => {
                            aoFechar();
                            void mudarCategoriaDespesa(linha.refId, nova);
                          }}
                        />
                      ),
                    },
                  },
                ] satisfies AcaoItem[])
              : []),
            {
              rotulo: "Editar",
              Icone: Pencil,
              aoTocar: () => editarLancamento(tipo, linha.refId),
            },
            {
              rotulo: "Apagar",
              Icone: Trash2,
              aoTocar: () => void excluirLancamento(tipo, linha.refId),
              tom: "perigo",
            },
          ]}
        />
      )}
    </View>
  );
}

/** O extrato em blocos de um dia. Componente à parte por causa da `key` de quem o usa: outro mês
 *  ou outro filtro é outra lista e volta ao princípio, em vez de deixar à vista uma fatia do meio. */
function ExtratoLista({
  filtradas,
  nomeDaConta,
  dinheiro,
  opcoesCategoria,
  aoAbrirDetalhe,
}: {
  filtradas: Parameters<typeof diasDoExtrato>[0];
  nomeDaConta: (id: string) => string;
  dinheiro: Dinheiro;
  opcoesCategoria: string[];
  aoAbrirDetalhe: (l: LinhaDoExtrato) => void;
}) {
  const tema = useTema();
  const [paginas, setPaginas] = useState(1);
  const dias = diasDoExtrato(filtradas, paginas * ITENS_POR_PAGINA, nomeDaConta);
  const mostradas = dias.reduce((s, d) => s + d.linhas.length, 0);
  return (
    <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
      <View style={{ gap: espaco.secao }}>
        {dias.map((d) => (
          <View key={d.dia} style={{ gap: espaco.pequeno }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: espaco.medio,
                minHeight: altura.cabecalhoDia,
              }}
            >
              <Text
                accessibilityRole="header"
                style={{ color: tema.textoSuave, fontSize: letra.rotulo, fontWeight: peso.medio }}
              >
                {d.rotulo}
              </Text>
              {d.mostrarTotal && (
                <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
                  {`${d.liquido < 0 ? "−" : d.liquido > 0 ? "+" : ""}${dinheiro(Math.abs(d.liquido))}`}
                </Text>
              )}
            </View>
            {d.linhas.map((l, i) => (
              <View key={l.chave}>
                {i > 0 && (
                  <View
                    style={{
                      height: 1,
                      marginLeft: icones.quadrado + espaco.bloco,
                      backgroundColor: tema.separador,
                    }}
                  />
                )}
                <LinhaDoDia
                  linha={l}
                  dinheiro={dinheiro}
                  opcoesCategoria={opcoesCategoria}
                  aoAbrirDetalhe={aoAbrirDetalhe}
                />
              </View>
            ))}
          </View>
        ))}
      </View>
      {mostradas < filtradas.length && (
        <Botao
          variante="neutro"
          tamanho="pequeno"
          style={{ alignSelf: "center" }}
          aoTocar={() => setPaginas(paginas + 1)}
        >
          Ver mais
        </Botao>
      )}
    </View>
  );
}

export default function SecaoTransacoes({
  aoVerParcelas,
  aoVerFixas,
  aoVerVeiculo,
  aoEditarTransferencia,
  aoApagarTransferencia,
}: {
  aoVerParcelas?: () => void;
  /** «Ver em Despesas» de uma fixa: abre a aba Despesas já em Fixas. */
  aoVerFixas?: () => void;
  /** «Ver em Veículo» de uma carga (aba Abastecimentos) ou de uma despesa do veículo (aba Despesas). */
  aoVerVeiculo?: (aba: "cargas" | "despesas") => void;
  /** Editar e Apagar de uma transferência: o ecrã abre a mesma folha e a mesma pergunta da lista. */
  aoEditarTransferencia?: (id: string) => void;
  aoApagarTransferencia?: (id: string) => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const discreto = cfg.modoDiscreto;
  const mes = useMesVisivelStore((s) => s.mes);

  const receitas = useReceitasStore((s) => s.itens);
  const despesasCorrentes = useDespesasStore((s) => s.itens);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  // O extrato junta seis domínios: só é «vazio» quando todos já carregaram, senão a tela afirmava
  // «nada movimentado» enquanto o servidor ainda responde.
  const carregado = [
    useReceitasStore((s) => s.carregado),
    useDespesasStore((s) => s.carregado),
    useDespesasFixasStore((s) => s.carregado),
    useParcelasStore((s) => s.carregado),
    useTransferenciasStore((s) => s.carregado),
    useVeiculoStore((s) => s.carregado),
  ].every(Boolean);
  // Numa queda de sincronização a store marca `carregado` e `erro` juntos: sem linhas, o vazio
  // seria uma afirmação errada sobre dados que não chegaram.
  const erro = [
    useReceitasStore((s) => s.erro),
    useDespesasStore((s) => s.erro),
    useDespesasFixasStore((s) => s.erro),
    useParcelasStore((s) => s.erro),
    useTransferenciasStore((s) => s.erro),
    useVeiculoStore((s) => s.erro),
  ].some(Boolean);

  const [escolhidos, setFiltros] = useState<FiltrosExtrato>(FILTROS_VAZIOS);
  const [painelAberto, setPainelAberto] = useState(false);
  const [detalhe, setDetalhe] = useState<LinhaDoExtrato | null>(null);
  const [detalheAberto, setDetalheAberto] = useState(false);
  // O que corre quando o detalhe acaba de sair (abrir uma folha, um alerta, outro ecrã).
  const depoisDoDetalhe = useRef<(() => void) | null>(null);
  // «Não foi uma recarga»: a categoria escolhida (nula = o botão ainda não foi tocado) e o pedido já
  // feito (um só toque grava).
  const [categoriaMover, setCategoriaMover] = useState<string | null>(null);
  const [movendo, setMovendo] = useState(false);

  // O período só vale dentro do mês mostrado: ao mudar de mês, as datas do anterior deixam de contar.
  const { categoria, conta, busca } = escolhidos;
  const de = escolhidos.de.slice(0, 7) === mes ? escolhidos.de : "";
  const ate = escolhidos.ate.slice(0, 7) === mes ? escolhidos.ate : "";
  const nomeDaConta = (id: string) => nomeAtualDoMetodo(cfg, id);
  const dinheiro: Dinheiro = (c) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));

  const { todas, filtradas } = useMemo(() => {
    const dados: DadosTransacoes = {
      receitas,
      despesasCorrentes,
      despesasFixas,
      parcelas,
      transferencias,
      veiculo,
    };
    return extratoDoMes({
      dados,
      mes,
      mesAtual: mesAtual(),
      hoje: hojeIso(),
      nomeDaConta: (id) => nomeAtualDoMetodo(cfg, id),
      filtros: { categoria, conta, busca, de, ate },
    });
  }, [
    receitas,
    despesasCorrentes,
    despesasFixas,
    parcelas,
    transferencias,
    veiculo,
    mes,
    cfg,
    categoria,
    conta,
    busca,
    de,
    ate,
  ]);

  const filtros: FiltrosExtrato = { categoria, conta, busca, de, ate };
  const ativo = filtroAtivo(filtros);
  const noPainel = filtrosDoPainel(filtros);
  const mudar = (parte: Partial<FiltrosExtrato>) => setFiltros({ ...escolhidos, ...parte });

  const primeiro = `${mes}-01` as const;
  const diasDoPeriodo = Array.from(
    { length: diasDoMes(mes) },
    (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`,
  );
  const ultimo = diasDoPeriodo[diasDoPeriodo.length - 1];
  const opcoesDe = diasDoPeriodo.filter((d) => d <= (filtros.ate || ultimo));
  const opcoesAte = diasDoPeriodo.filter((d) => d >= (filtros.de || primeiro));
  const opcoesCategoria = [
    FILTRO_RECEITA,
    FILTRO_DESPESA,
    FILTRO_TRANSFERENCIA,
    ...cfg.categoriasDespesa,
  ];

  const abrirDetalhe = (l: LinhaDoExtrato) => {
    setDetalhe(l);
    setCategoriaMover(null);
    setMovendo(false);
    setDetalheAberto(true);
  };
  /** Fecha o detalhe e só corre `acao` quando ele acaba de sair. */
  const depoisDeFechar = (acao: () => void) => {
    depoisDoDetalhe.current = acao;
    setDetalheAberto(false);
  };
  const t = detalhe?.transacao;

  return (
    <View style={{ gap: espaco.medio }}>
      {/* Sem transações não há título: a aba de Cartões já diz «Transações». */}
      {todas.length > 0 && (
        // Título fixo: a contagem mudava com o filtro e lia-se como um número a mais.
        <CabecalhoSecao titulo="Transações">
          {ativo && (
            <Botao
              variante="fantasma"
              tamanho="pequeno"
              aoTocar={() => {
                setFiltros(FILTROS_VAZIOS);
              }}
            >
              Limpar tudo
            </Botao>
          )}
          <View>
            <Botao
              variante="neutro"
              tamanho="pequeno"
              soIcone
              accessibilityLabel={
                noPainel > 0 ? `Filtrar transações, ${noPainel} ativos` : "Filtrar transações"
              }
              aoTocar={() => setPainelAberto(!painelAberto)}
            >
              <ListFilter size={icones.medio} color={tema.texto} />
            </Botao>
            {noPainel > 0 && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: -espaco.pequeno,
                  right: -espaco.pequeno,
                  // A bolinha do número de filtros é só um selo (o botão tem o seu alvo de 44).
                  minWidth: 18,
                  height: 18,
                  paddingHorizontal: espaco.pequeno,
                  borderRadius: raio.capsula,
                  backgroundColor: tema.destaque,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: tema.sobreDestaque,
                    fontSize: letra.micro,
                    fontWeight: peso.forte,
                  }}
                >
                  {noPainel}
                </Text>
              </View>
            )}
          </View>
        </CabecalhoSecao>
      )}

      {painelAberto && todas.length > 0 && (
        <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
          <Seletor
            rotulo="Categoria"
            valor={filtros.categoria}
            opcoes={opcoesCategoria}
            aoMudar={(categoria) => mudar({ categoria })}
            rotuloVazio="Todas"
            renderIcone={(v, tamanho) => <CategoriaBolha categoria={v} tamanho={tamanho} />}
          />
          <Seletor
            rotulo="Conta/cartão"
            valor={filtros.conta}
            opcoes={cfg.contasCartoes}
            rotuloOpcao={(c) => rotuloContaComTipo(cfg, c)}
            aoMudar={(conta) => mudar({ conta })}
            rotuloVazio="Todas"
          />
          <View style={{ flexDirection: "row", gap: espaco.bloco }}>
            <Seletor
              rotulo="De"
              valor={filtros.de}
              opcoes={opcoesDe}
              rotuloOpcao={ddmm}
              aoMudar={(de) => mudar({ de: de as FiltrosExtrato["de"] })}
              rotuloVazio="Início do mês"
            />
            <Seletor
              rotulo="Até"
              valor={filtros.ate}
              opcoes={opcoesAte}
              rotuloOpcao={ddmm}
              aoMudar={(ate) => mudar({ ate: ate as FiltrosExtrato["ate"] })}
              rotuloVazio="Fim do mês"
            />
          </View>
        </View>
      )}

      {/* Com o painel fechado, os filtros em uso ficam à vista e cada um sai com o seu X. */}
      {!painelAberto && noPainel > 0 && todas.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
          {[
            filtros.categoria && { texto: filtros.categoria, tirar: { categoria: "" } },
            filtros.conta && { texto: nomeDaConta(filtros.conta), tirar: { conta: "" } },
            (filtros.de || filtros.ate) && {
              texto: rotuloDoPeriodo(filtros.de, filtros.ate),
              tirar: { de: "", ate: "" } as Partial<FiltrosExtrato>,
            },
          ]
            .filter((p) => !!p)
            .map((p) => (
              <Botao
                key={p.texto}
                variante="neutro"
                tamanho="pequeno"
                // A categoria e a conta são da pessoa: vão intactas, só o modelo se adapta.
                rotuloLiteral
                accessibilityLabel={fraseComDado("Tirar o filtro {}", p.texto)}
                aoTocar={() => mudar(p.tirar)}
              >
                <Texto
                  literal
                  numberOfLines={1}
                  style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
                >
                  {p.texto}
                </Texto>
                <X size={icones.pequeno} color={tema.textoSuave} />
              </Botao>
            ))}
        </View>
      )}

      {todas.length > 0 && (
        // A estrutura do `CampoTexto`: a caixa é o próprio campo e a lupa fica por cima dele.
        <View>
          <TextInput
            accessibilityLabel={adaptarAoIdioma("Pesquisar transações")}
            value={escolhidos.busca}
            onChangeText={(busca) => mudar({ busca })}
            placeholder={adaptarAoIdioma("Pesquisar por descrição")}
            placeholderTextColor={tema.textoSuave}
            returnKeyType="search"
            autoCorrect={false}
            // Só iOS (o Android ignora): o x de limpar enquanto se escreve.
            clearButtonMode="while-editing"
            style={{
              ...alturaDoCampo,
              borderWidth: 1,
              // Cápsula, como o segmentado e o botão de filtros ao lado.
              borderRadius: raio.capsula,
              borderColor: tema.contorno,
              backgroundColor: tema.superficie2,
              paddingLeft: alvo,
              paddingRight: espaco.bloco,
              color: tema.texto,
              fontSize: letra.titulo,
            }}
          />
          <View
            // O toque na lupa passa para o campo.
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: alvo,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Search size={icones.medio} color={tema.textoSuave} />
          </View>
        </View>
      )}

      {/* Há linhas no ecrã: faixa fina por cima, elas continuam a valer. */}
      {erro && filtradas.length > 0 && <AvisoDados />}

      {erro && todas.length === 0 ? (
        <AvisoDados mensagem="Não deu para carregar o extrato deste mês." />
      ) : !carregado ? (
        <EsqueletoRegiao rotulo="extrato">
          <EsqueletoLista />
        </EsqueletoRegiao>
      ) : todas.length === 0 ? (
        <EstadoVazio emQuadro Icone={ListTree} mensagem={`Nada movimentado em ${rotuloMes(mes)}`} />
      ) : filtradas.length === 0 ? (
        <EstadoVazio emQuadro Icone={ListTree} mensagem="Nenhuma transação com esse filtro" />
      ) : (
        <ExtratoLista
          // Outro mês ou outro filtro é outra lista: volta ao princípio.
          key={`${mes}-${filtros.categoria}-${filtros.conta}-${filtros.busca}-${filtros.de}-${filtros.ate}`}
          filtradas={filtradas}
          nomeDaConta={nomeDaConta}
          dinheiro={dinheiro}
          opcoesCategoria={cfg.categoriasDespesa}
          aoAbrirDetalhe={abrirDetalhe}
        />
      )}

      <EcraSobreposto
        aberta={detalheAberto}
        aoFechar={() => setDetalheAberto(false)}
        titulo={detalhe?.titulo ?? ""}
        // Com a escolha da categoria o conteúdo cresce: a folha da carga rola.
        tamanho={detalhe?.origem === "carga" ? "grande" : "conteudo"}
        aoFicarFechada={() => {
          const seguir = depoisDoDetalhe.current;
          depoisDoDetalhe.current = null;
          seguir?.();
        }}
      >
        {detalhe && t && (
          <View style={{ gap: espaco.bloco }}>
            <View>
              <LinhaDetalhe
                rotulo="Valor"
                valor={`${detalhe.entrada ? "+" : ""}${dinheiro(detalhe.valor)}`}
                primeira
                cor={detalhe.entrada ? tema.verde : undefined}
              />
              <LinhaDetalhe rotulo="Data" valor={dataCompleta(t.data)} />
              {t.categoria ? <LinhaDetalhe rotulo="Categoria" valor={t.categoria} /> : null}
              {t.conta ? <LinhaDetalhe rotulo="Conta/cartão" valor={nomeDaConta(t.conta)} /> : null}
              {t.nota ? <LinhaDetalhe rotulo="Nota" valor={t.nota} /> : null}
            </View>
            {detalhe.origem === "parcela" && aoVerParcelas && (
              <Botao
                variante="neutro"
                aoTocar={() => {
                  setDetalheAberto(false);
                  aoVerParcelas();
                }}
              >
                Ver em Parcelas
              </Botao>
            )}
            {detalhe.origem === "fixa" && aoVerFixas && (
              <Botao variante="neutro" aoTocar={() => depoisDeFechar(aoVerFixas)}>
                Ver em Despesas
              </Botao>
            )}
            {/* Com o Veículo desligado nas definições a rota redireciona para o Início: não se oferece. */}
            {(detalhe.origem === "carga" || detalhe.origem === "despesaVeiculo") &&
              aoVerVeiculo &&
              cfg.showVeiculo && (
                <Botao
                  variante="neutro"
                  aoTocar={() =>
                    depoisDeFechar(() =>
                      aoVerVeiculo(detalhe.origem === "carga" ? "cargas" : "despesas"),
                    )
                  }
                >
                  Ver em Veículo
                </Botao>
              )}
            {detalhe.origem === "transferencia" && (
              <View style={{ gap: espaco.medio }}>
                {aoEditarTransferencia && (
                  <Botao
                    variante="neutro"
                    aoTocar={() => depoisDeFechar(() => aoEditarTransferencia(detalhe.refId))}
                  >
                    Editar
                  </Botao>
                )}
                {aoApagarTransferencia && (
                  <Botao
                    variante="perigo"
                    aoTocar={() => depoisDeFechar(() => aoApagarTransferencia(detalhe.refId))}
                  >
                    Apagar
                  </Botao>
                )}
              </View>
            )}
            {detalhe.origem === "carga" &&
              (categoriaMover === null ? (
                <Botao variante="neutro" aoTocar={() => setCategoriaMover("Outros")}>
                  Não foi uma recarga: mover para despesas
                </Botao>
              ) : (
                // Na mesma folha: a escolha da categoria é o único passo que falta.
                <View style={{ gap: espaco.bloco }}>
                  <SeletorCategoria
                    valor={categoriaMover}
                    opcoes={cfg.categoriasDespesa}
                    aoMudar={setCategoriaMover}
                  />
                  <Botao
                    variante="primario"
                    desativado={movendo}
                    aoTocar={() => {
                      setMovendo(true);
                      depoisDeFechar(
                        () =>
                          void moverCargaComPergunta(detalhe.titulo, detalhe.refId, categoriaMover),
                      );
                    }}
                  >
                    Mover para despesas
                  </Botao>
                </View>
              ))}
          </View>
        )}
      </EcraSobreposto>
    </View>
  );
}
