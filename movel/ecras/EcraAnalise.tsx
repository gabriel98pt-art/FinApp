// Análise (P7a, SÓ LEITURA): porte de `pages/Analise.tsx`. Para o mês do cabeçalho: o anel da taxa de
// poupança, receitas vs despesas, o mês contra a sua média, o gasto por semana, as categorias mês a
// mês e os maiores gastos. Os números vêm todos de `analisarMes` e os textos de `textosAnalise`
// (nada de cálculo novo aqui); o período (3, 6 ou 12 meses) é estado do ecrã, como na web. Nada grava.
// No modo discreto os valores mostram `••••` (a web desfoca) e o leitor de ecrã diz «valor oculto»;
// as formas dos gráficos desenham-se na mesma, porque só mostram proporções.
import { useMemo, useState, type ReactNode } from "react";
import { View, type TextStyle } from "react-native";
import { ChartColumn } from "lucide-react-native";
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
import {
  analisarMes,
  PERIODOS_ANALISE,
  type Comparacao,
  type PeriodoAnalise,
  type Variacao,
} from "@partilhado/utils/analise/analise";
import {
  fraseDaTaxa,
  notaDaMediaDaTaxa,
  rotuloPct,
  subDaComparacao,
  subDoMaiorGasto,
  textoDoChip,
  periodoDasLinhas,
  tituloVsMedia,
} from "@partilhado/utils/analise/textosAnalise";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { despesaPorCategoriaRegistradaMes } from "@partilhado/utils/lancamentos/despesaPorCategoria";
import { entraDinheiro, transacoesDoMes } from "@partilhado/utils/lancamentos/transacoes";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { useCartoes } from "./contagem";
import AvisoDados from "../componentes/AvisoDados";
import { numeros } from "../componentes/base";
import AnelTaxa from "../componentes/analise/AnelTaxa";
import DonutCategorias from "../componentes/analise/DonutCategorias";
import GraficoLinhas from "../componentes/analise/GraficoLinhas";
import MiniBarras from "../componentes/analise/MiniBarras";
import ChipVariacao from "../componentes/ChipVariacao";
import { useLetraGrande } from "../componentes/useLetraGrande";
import EstadoVazio from "../componentes/EstadoVazio";
import IconeLinha from "../componentes/IconeLinha";
import Pagina from "../componentes/Pagina";
import QuadroResumo from "../componentes/QuadroResumo";
import Segmentado from "../componentes/Segmentado";
import TrocaAba from "../componentes/TrocaAba";
import { espaco, letra, useTema, peso, altura } from "../tema";
import CartaoAnalise from "./analise/CartaoAnalise";
import { formatadoresDaAnalise } from "./analise/formatadores";
import Texto from "../componentes/Texto";
import { useValorVivo } from "../componentes/useValorVivo";

const OPCOES_PERIODO = PERIODOS_ANALISE.map((p) => ({ valor: String(p), rotulo: `${p} meses` }));

/** Um texto com um valor dentro: no modo discreto o ecrã mostra as bolinhas e o leitor de ecrã diz a
 *  versão `lido` («valor oculto»). */
function TextoComValor({
  visivel,
  lido,
  style,
}: {
  visivel: string;
  lido: string;
  style: TextStyle;
}) {
  const exibido = useValorVivo(visivel);
  return (
    <Texto accessibilityLabel={lido !== visivel ? lido : undefined} style={style}>
      {exibido}
    </Texto>
  );
}

/** Uma linha das listas dos cartões: altura mínima 54, fio fino entre linhas. */
function Linha({ primeira, children }: { primeira: boolean; children: ReactNode }) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  return (
    <View
      style={{
        minHeight: altura.linhaLista,
        // Letra muito grande: o que está à direita passa para baixo do nome (o nome já não se corta).
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "flex-start" : "center",
        gap: letraGrande ? espaco.pequeno : espaco.bloco,
        ...(letraGrande ? { paddingVertical: espaco.medio } : {}),
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      {children}
    </View>
  );
}

export default function EcraAnalise({ recuo = 0 }: { recuo?: number }) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const discreto = cfg.modoDiscreto;
  const mes = useMesVisivelStore((s) => s.mes);
  const receitas = useReceitasStore((s) => s.itens);
  const despesasCorrentes = useDespesasStore((s) => s.itens);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  // Como em Despesas e Receitas, a vista (aqui o período) é estado do ecrã.
  const [periodo, setPeriodo] = useState<PeriodoAnalise>(6);

  // Um total incompleto lê-se como um total certo: o Início avisa quando um domínio não sincronizou
  // e esta página soma os mesmos cinco.
  const erroDados = [
    useReceitasStore((s) => s.erro),
    useDespesasStore((s) => s.erro),
    useDespesasFixasStore((s) => s.erro),
    useParcelasStore((s) => s.erro),
    useVeiculoStore((s) => s.erro),
  ].some(Boolean);

  const cartoes = useCartoes();
  const mesReal = mesAtual();
  const hoje = hojeIso();
  const a = useMemo(
    () =>
      analisarMes(
        { receitas, despesasCorrentes, despesasFixas, parcelas, transferencias, veiculo, cartoes },
        { diaInicioSemana: cfg.diaInicioSemana },
        mes,
        mesReal,
        hoje,
        periodo,
      ),
    [
      receitas,
      despesasCorrentes,
      despesasFixas,
      parcelas,
      transferencias,
      veiculo,
      cartoes,
      cfg.diaInicioSemana,
      mes,
      mesReal,
      hoje,
      periodo,
    ],
  );
  const { fatiasDonut, totalDonut } = useMemo(() => {
    const base = despesaPorCategoriaRegistradaMes(
      despesasCorrentes,
      despesasFixas,
      veiculo,
      mes,
      mesReal,
      hoje,
      parcelas,
      undefined,
      cartoes,
    );
    const contagem = new Map<string, number>();
    const movs = transacoesDoMes(
      { receitas, despesasCorrentes, despesasFixas, parcelas, transferencias, veiculo },
      mes,
      mesReal,
      hoje,
      (id) => nomeAtualDoMetodo(cfg, id),
    );
    for (const m of movs) {
      if (entraDinheiro(m) || m.origem === "receita" || m.origem === "transferencia") continue;
      const cat =
        m.categoria || (m.origem === "carga" || m.origem === "despesaVeiculo" ? "Veículo" : "");
      if (cat) contagem.set(cat, (contagem.get(cat) ?? 0) + 1);
    }
    return {
      fatiasDonut: base.map((f) => ({ ...f, quantidade: contagem.get(f.categoria) ?? 0 })),
      totalDonut: base.reduce((s, f) => s + f.valor, 0),
    };
  }, [
    receitas,
    despesasCorrentes,
    despesasFixas,
    parcelas,
    transferencias,
    veiculo,
    cfg,
    mes,
    mesReal,
    hoje,
    cartoes,
  ]);

  const { inteiro, exato, lidoInteiro, lidoExato } = formatadoresDaAnalise(moeda, discreto);

  const seletor = (
    <Segmentado
      opcoes={OPCOES_PERIODO}
      valor={String(periodo)}
      aoMudar={(v) => setPeriodo(Number(v) as PeriodoAnalise)}
      rotulo="Período da análise"
    />
  );

  // A variação em ▲/▼: percentagem, ou a diferença em euros quando a base é pequena ou o sinal
  // mudou (ver `Variacao`). Em euros, o modo discreto esconde o valor.
  const chip = (v: Variacao) => (
    <ChipVariacao
      sentido={v.sentido}
      texto={textoDoChip(v, inteiro)}
      textoLido={textoDoChip(v, lidoInteiro)}
      pior={v.pior}
    />
  );

  const nome = { fontSize: letra.titulo, fontWeight: peso.leve, color: tema.texto } as const;
  const sub = { fontSize: letra.rotulo, color: tema.textoSuave, ...numeros } as const;
  const valor = {
    fontSize: letra.titulo,
    fontWeight: peso.medio,
    color: tema.texto,
    ...numeros,
  } as const;

  // O bloco do nome ocupa a largura que sobra ao lado do valor; em coluna (letra grande) é só o seu.
  const blocoNome = letraGrande ? { minWidth: 0 } : { flex: 1, minWidth: 0 };
  const linhasDoNome = letraGrande ? undefined : 1;

  function linhaComparacao(titulo: string, c: Comparacao, primeira: boolean) {
    return (
      <Linha key={titulo} primeira={primeira}>
        <View style={blocoNome}>
          <Texto numberOfLines={linhasDoNome} style={nome}>
            {titulo}
          </Texto>
          <TextoComValor
            visivel={subDaComparacao(c, inteiro)}
            lido={subDaComparacao(c, lidoInteiro)}
            style={{ ...sub, marginTop: espaco.fino }}
          />
        </View>
        <View
          style={{
            alignItems: letraGrande ? "flex-start" : "flex-end",
            gap: espaco.fino,
            paddingVertical: espaco.rotulo,
          }}
        >
          <TextoComValor visivel={inteiro(c.atual)} lido={lidoInteiro(c.atual)} style={valor} />
          {chip(c)}
        </View>
      </Linha>
    );
  }

  const aviso = erroDados ? <AvisoDados mensagem="Alguns dados não sincronizaram" /> : null;

  if (a.vazio) {
    return (
      <Pagina titulo="Análise" acao={seletor} style={{ paddingBottom: recuo }}>
        {aviso}
        <EstadoVazio
          Icone={ChartColumn}
          mensagem="Ainda não há dados para analisar"
          sub="Registe receitas e despesas para começar"
        />
      </Pagina>
    );
  }

  const nMeses = a.meses.length;
  // Conta com menos meses que o período escolhido: dizer quantos há de facto, em vez de
  // «últimos 3 meses» com o seletor em 6 (Gate 2).
  const curto = nMeses < periodo;
  const t = a.taxa;
  const textoSobreDestaque = { color: tema.sobreDegrade } as const;

  return (
    <Pagina titulo="Análise" acao={seletor} style={{ paddingBottom: recuo }}>
      {aviso}
      <TrocaAba
        chave={String(periodo)}
        indice={PERIODOS_ANALISE.indexOf(periodo)}
        style={{ gap: espaco.margem }}
      >
        <QuadroResumo rotulo="Taxa de poupança" destaque>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: espaco.margem,
              marginTop: espaco.medio,
            }}
          >
            <AnelTaxa pct={t.atual} />
            <View style={{ flex: 1, minWidth: 0, gap: espaco.pequeno }}>
              <TextoComValor
                visivel={fraseDaTaxa(t, inteiro)}
                lido={fraseDaTaxa(t, lidoInteiro)}
                style={{
                  ...textoSobreDestaque,
                  fontSize: letra.titulo,
                  fontWeight: peso.medio,
                  ...numeros,
                }}
              />
              {t.media !== null && (
                <Texto style={{ ...textoSobreDestaque, fontSize: letra.rotulo }}>
                  {curto
                    ? `Média dos ${nMeses} ${nMeses === 1 ? "mês" : "meses"} com registos: ${rotuloPct(t.media)}`
                    : notaDaMediaDaTaxa(t.media, nMeses)}
                </Texto>
              )}
            </View>
          </View>
        </QuadroResumo>

        {nMeses >= 2 && (
          <CartaoAnalise
            titulo="Receitas e despesas"
            subtitulo={curto ? `${nMeses} meses com registos` : periodoDasLinhas(nMeses)}
          >
            <GraficoLinhas meses={a.meses} formatar={lidoInteiro} formatarVisivel={inteiro} />
          </CartaoAnalise>
        )}

        {a.mesesNaMedia > 0 && (
          <CartaoAnalise titulo={tituloVsMedia(mes)}>
            <View style={{ marginTop: espaco.rotulo }}>
              {linhaComparacao("Despesas", a.vsMedia.despesas, true)}
              {linhaComparacao("Receitas", a.vsMedia.receitas, false)}
              {linhaComparacao("Sobra", a.vsMedia.sobra, false)}
            </View>
          </CartaoAnalise>
        )}

        {a.categorias.length > 0 && (
          <CartaoAnalise titulo="Categorias mês a mês">
            <View style={{ marginTop: espaco.rotulo }}>
              {a.categorias.map((c, i) => (
                <Linha key={c.categoria} primeira={i === 0}>
                  <View style={blocoNome}>
                    <Texto literal numberOfLines={linhasDoNome} style={nome}>
                      {c.categoria}
                    </Texto>
                    <TextoComValor
                      visivel={exato(c.atual)}
                      lido={lidoExato(c.atual)}
                      style={{ ...sub, marginTop: espaco.fino }}
                    />
                  </View>
                  <MiniBarras serie={c.serie} />
                  <View style={letraGrande ? undefined : { width: 72, alignItems: "flex-end" }}>
                    {chip(c)}
                  </View>
                </Linha>
              ))}
            </View>
          </CartaoAnalise>
        )}

        {fatiasDonut.length > 0 && (
          <CartaoAnalise titulo="Distribuição por categoria">
            <DonutCategorias
              fatias={fatiasDonut}
              total={totalDonut}
              formatar={exato}
              formatarLido={lidoExato}
              discreto={discreto}
            />
          </CartaoAnalise>
        )}

        {a.maioresGastos.length > 0 && (
          <CartaoAnalise titulo="Maiores gastos do mês">
            <View style={{ marginTop: espaco.rotulo }}>
              {a.maioresGastos.map((g, i) => (
                <Linha key={g.chave} primeira={i === 0}>
                  <IconeLinha categoria={g.categoria} entrada={false} />
                  <View style={blocoNome}>
                    <Texto literal numberOfLines={linhasDoNome} style={nome}>
                      {g.titulo}
                    </Texto>
                    <Texto literal style={{ ...sub, marginTop: espaco.fino }}>
                      {subDoMaiorGasto(g)}
                    </Texto>
                  </View>
                  <TextoComValor visivel={exato(g.valor)} lido={lidoExato(g.valor)} style={valor} />
                </Linha>
              ))}
            </View>
          </CartaoAnalise>
        )}

        {nMeses < 2 && (
          <Texto
            style={{
              fontSize: letra.corpo,
              color: tema.textoSuave,
              textAlign: "center",
              paddingHorizontal: espaco.medio,
            }}
          >
            As comparações aparecem com 2 meses de registos
          </Texto>
        )}
      </TrocaAba>
    </Pagina>
  );
}
