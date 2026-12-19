// Extrato unificado (Control Fin 2.0): Tudo | Despesas | Receitas | Fixas, com pesquisa em botão
// compacto (lupa), transações do veículo incluídas nos movimentos e atalho para Importar extrato.
// Tocar numa linha abre o painel único correspondente (PainelEditarDespesa / PainelEditarReceita /
// FolhaFixaGeral / Veículo). Aceita `abaInicial="correntes"` por compatibilidade legada.
import { useMemo, useState } from "react";
import { TextInput, View } from "react-native";
import {
  ArrowLeftRight,
  Ban,
  Check,
  Clock,
  Pencil,
  Plus,
  Repeat,
  RotateCw,
  Search,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from "lucide-react-native";
import { useDadosFatura } from "@partilhado/hooks/useDadosFatura";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { fixaAtivaNoMes, fixaEfetivamentePaga } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { formatMoney, semQuebra } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { kpisDeDespesas, kpisDeReceitas } from "@partilhado/utils/lancamentos/kpisDeLista";
import {
  comprasDaFatura,
  contaPelaFatura,
  ehCredito,
  juntarPorFatura,
  type LinhaDeFatura,
} from "@partilhado/utils/lancamentos/contagemCartoes";
import { aPagarLinhas, type SaidaDeCaixa } from "@partilhado/utils/lancamentos/resumoMensal";
import { compararPorOrdem, ordemPorData, type Ordem } from "@partilhado/utils/lancamentos/ordem";
import { liquidoDaDespesa } from "@partilhado/utils/lancamentos/reembolsos";
import AvisoDados from "../componentes/AvisoDados";
import Botao from "../componentes/Botao";
import { estiloVidro, numeros } from "../componentes/base";
import EstadoVazio from "../componentes/EstadoVazio";
import ListaLancamentos, { type ItemLista } from "../componentes/ListaLancamentos";
import Pagina from "../componentes/Pagina";
import { Kpis } from "../componentes/QuadroResumo";
import Segmentado from "../componentes/Segmentado";
import SeletorOrdem from "../componentes/SeletorOrdem";
import Texto from "../componentes/Texto";
import Toque from "../componentes/Toque";
import TrocaAba from "../componentes/TrocaAba";
import { adaptarAoIdioma } from "../idioma/idioma";
import { irPara } from "../navegacao/irPara";
import { alternarPagoFixaComAviso, excluirDespesaFixa } from "../registo/acoesDespesaFixa";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { corrigirDebito, naoFoiDebitado } from "../registo/acoesContagem";
import { alvo, altura, espaco, fonte, icones, letra, peso, raio, useTema } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import FolhaFixaGeral from "./FolhaFixaGeral";
import { linhasSemDespesa } from "./linhasSemDespesa";
import { passagensDoMes, textoDaPassagem, useCartoes } from "./contagem";
import FolhaDetalheFatura, { type FaturaEmDetalhe } from "./FolhaDetalheFatura";
import { CorpoCorrigirPagamento } from "./FolhasDeFatura";
import { kpiContraMesAnterior, kpiMedia } from "./textosKpi";

export type AbaExtrato = "tudo" | "despesas" | "receitas" | "fixas";
type Aba = AbaExtrato;

const ABAS = [
  { valor: "tudo", rotulo: "Tudo" },
  { valor: "despesas", rotulo: "Despesas" },
  { valor: "receitas", rotulo: "Receitas" },
  { valor: "fixas", rotulo: "Fixas" },
] as const;

function normalizarAba(aba?: AbaExtrato | "correntes"): AbaExtrato {
  if (aba === "correntes") return "despesas";
  return aba ?? "tudo";
}

export default function EcraDespesas({
  recuo = 0,
  abaInicial,
  pedidoDeAba,
}: {
  recuo?: number;
  /** A aba em que abrir (ex.: «fixas» vindo de A pagar, «receitas»/«despesas» do Início). */
  abaInicial?: AbaExtrato | "correntes";
  /** Muda a cada pedido novo: com o ecrã já montado, repete a mesma aba mesmo que a pessoa a tenha
   *  trocado entretanto. */
  pedidoDeAba?: string;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const itens = useDespesasStore((s) => s.itens);
  const carregadoDespesas = useDespesasStore((s) => s.carregado);
  const erroDespesas = useDespesasStore((s) => s.erro);
  const receitas = useReceitasStore((s) => s.itens);
  const carregadoReceitas = useReceitasStore((s) => s.carregado);
  const erroReceitas = useReceitasStore((s) => s.erro);
  const erroFixas = useDespesasFixasStore((s) => s.erro);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  const mes = useMesVisivelStore((s) => s.mes);
  const mesReal = mesAtual();
  const hoje = hojeIso();

  const [aba, setAba] = useState<Aba>(normalizarAba(abaInicial));
  // Um pedido novo de aba (ecrã já montado) muda a aba na hora, sem efeito ("ajustar durante o render").
  const [pedidoVisto, setPedidoVisto] = useState(pedidoDeAba);
  if (pedidoDeAba !== pedidoVisto) {
    setPedidoVisto(pedidoDeAba);
    if (abaInicial) setAba(normalizarAba(abaInicial));
  }
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [busca, setBusca] = useState("");
  const [buscaAberta, setBuscaAberta] = useState(false);

  const dadosFatura = useDadosFatura();
  const k = useMemo(
    () =>
      kpisDeDespesas({
        despesas: itens,
        despesasFixas,
        parcelas,
        veiculo,
        orcamentos: cfg.orcamentos,
        mes,
        mesReal,
        hoje,
        cartoes: { dados: dadosFatura, cfg },
      }),
    [itens, despesasFixas, parcelas, veiculo, dadosFatura, cfg, mes, mesReal, hoje],
  );
  const kRec = useMemo(() => kpisDeReceitas(receitas, mes), [receitas, mes]);

  const cartoes = useCartoes();
  const caixa = useMemo(
    () => ({ despesasCorrentes: itens, despesasFixas, parcelas, veiculo, cartoes }),
    [itens, despesasFixas, parcelas, veiculo, cartoes],
  );
  const [detalheFatura, setDetalheFatura] = useState<FaturaEmDetalhe | null>(null);

  /** Uma linha por fatura (e por pagamento), com as compras no detalhe. */
  const linhaDaFatura = (l: LinhaDeFatura, paga: boolean): ItemLista => {
    const atraso = !paga && l.data < hoje;
    const nota = paga
      ? l.debitoDireto
        ? "automático"
        : ""
      : atraso
        ? `Em atraso desde ${l.data.slice(8, 10)}/${l.data.slice(5, 7)}`
        : "";
    return {
      id: `fat:${l.refId}`,
      descricao: l.titulo,
      valor: l.valor,
      data: l.data,
      etiqueta: [l.categoria, nota].filter(Boolean).join(" · "),
      categoria: l.categoria,
      busca: comprasDaFatura(caixa, l.cartao!, l.faturaMes!)
        .map((c) => `${c.titulo} ${c.categoria}`)
        .join(" "),
      aoTocar: () => setDetalheFatura({ linha: l, paga }),
    };
  };

  /** O que saiu por débito automático sem lançamento: «Não foi debitado» ou corrigir. */
  const acoesDoAutomatico = (s: SaidaDeCaixa): ItemLista["acoes"] => {
    if (!s.debitoDireto || (s.tipo !== "fixa" && s.tipo !== "fixaVeiculo" && s.tipo !== "parcela"))
      return undefined;
    const alvoDebito = { tipo: s.tipo, id: s.refId, mes: s.data.slice(0, 7) as typeof mes };
    return [
      {
        rotulo: "Corrigir data ou valor",
        Icone: Pencil,
        passo: {
          titulo: "Corrigir pagamento",
          corpo: ({ aoFechar }) => (
            <CorpoCorrigirPagamento
              valorInicial={s.valor}
              dataInicial={s.data}
              ocupado={false}
              aoGuardar={({ data, valor }) => {
                if (valor === null || valor <= 0) return;
                void corrigirDebito(alvoDebito, { data, valor }).then((ok) => ok && aoFechar());
              }}
            />
          ),
        },
      },
      {
        rotulo: "Não foi debitado",
        Icone: Ban,
        tom: "perigo",
        aoTocar: () => void naoFoiDebitado(s.titulo, alvoDebito),
      },
    ];
  };

  // Fixas, parcelas e veículo que somam no total e não são despesas correntes.
  const acoesPorLinha = new Map<string, ItemLista["acoes"]>(
    k.saidasDoPeriodo.flatMap((s) => {
      const acoes = acoesDoAutomatico(s);
      return acoes ? [[`${s.tipo}-${s.refId}-${s.data.slice(0, 7)}`, acoes] as const] : [];
    }),
  );
  const linhasExtra = linhasSemDespesa(k.saidasDoPeriodo, veiculo, cfg.tipoVeiculo).map((l) => {
    const acoes = acoesPorLinha.get(l.id);
    return acoes ? { ...l, acoes } : l;
  });
  const faturasPagas = juntarPorFatura(k.saidasDoPeriodo);
  const linhasDeFaturas = faturasPagas.map((l) => linhaDaFatura(l, true));
  // O lançamento de um pagamento de fatura já está na linha da fatura.
  const pagamentosNaLista = new Set(faturasPagas.map((l) => l.refId.split("|")[2]));
  const semDuplicar = k.doPeriodo.filter(
    (d) =>
      !(d.origem === "fat" && pagamentosNaLista.has(d.id)) &&
      !(d.fatPagId && pagamentosNaLista.has(d.fatPagId)),
  );

  const emAberto = aPagarLinhas(caixa, mes, mesReal, hoje);
  const itensAPagar: ItemLista[] = [
    ...emAberto
      .filter((l) => l.tipo !== "fatura")
      .map((l): ItemLista => ({
        id: `ap-${l.tipo}-${l.refId}`,
        descricao: l.titulo,
        valor: l.valor,
        data: l.data,
        etiqueta:
          l.data < hoje
            ? `${l.categoria} · Em atraso desde ${l.data.slice(8, 10)}/${l.data.slice(5, 7)}`
            : l.categoria,
        categoria: l.categoria,
        somenteLeitura: true,
      })),
    ...juntarPorFatura(emAberto).map((l) => linhaDaFatura(l, false)),
  ].sort((a, b) => a.data.localeCompare(b.data));
  const passagens = passagensDoMes(mes, dadosFatura, cfg);

  const fixasVisiveis = despesasFixas.filter((f) => fixaAtivaNoMes(f, mes));
  // A folha de criar (`null`) e editar uma fixa.
  const [folhaFixaAberta, setFolhaFixaAberta] = useState(false);
  const [folhaFixaId, setFolhaFixaId] = useState<string | null>(null);
  const abrirFolhaFixa = (id: string | null) => {
    setFolhaFixaId(id);
    setFolhaFixaAberta(true);
  };
  const fixaAberta = folhaFixaId ? despesasFixas.find((f) => f.id === folhaFixaId) : undefined;

  const linhaDaDespesa = (d: (typeof k.doPeriodo)[number]): ItemLista => {
    const liq = liquidoDaDespesa(d, itens);
    return {
      id: d.id,
      descricao: d.descricao,
      valor: d.valor,
      data: d.data,
      etiqueta: d.nota ? `${d.categoria} · ${d.nota}` : d.categoria,
      categoria: d.categoria,
      foraDoTotal: !k.contamNosTotais.has(d.id),
      sub: liq.temReembolso
        ? `${formatMoney(liq.bruto, moeda)} − ${formatMoney(liq.reembolsado, moeda)} reembolsado = ${formatMoney(liq.liquido, moeda)} líquido`
        : undefined,
    };
  };

  // «Pago»: o que saiu. As compras no cartão ficam no detalhe da fatura.
  const itensDespesasLista: ItemLista[] = [
    ...linhasExtra,
    ...linhasDeFaturas,
    ...semDuplicar.filter((d) => !contaPelaFatura(d, parcelas, cartoes)).map(linhaDaDespesa),
  ].sort(compararPorOrdem(ordem));

  const itensReceitasLista: ItemLista[] = useMemo(
    () =>
      [...kRec.doPeriodo].sort(compararPorOrdem(ordem)).map((r) => ({
        id: r.id,
        descricao: r.descricao,
        valor: r.valor,
        data: r.data,
        etiqueta: r.nota ? `${r.fonte} · ${r.nota}` : r.fonte,
        categoria: r.fonte,
        tom: "verde" as const,
      })),
    [kRec.doPeriodo, ordem],
  );

  // «Tudo» guarda também as compras no cartão (fora do total), para se poderem editar.
  const itensTudoLista: ItemLista[] = [
    ...[...linhasExtra, ...linhasDeFaturas, ...semDuplicar.map(linhaDaDespesa)].map((item) => ({
      ...item,
      id: item.somenteLeitura || item.aoTocar ? item.id : `d:${item.id}`,
      tom: "vermelho" as const,
    })),
    ...itensReceitasLista.map((item) => ({
      ...item,
      id: `r:${item.id}`,
      tom: "verde" as const,
    })),
  ].sort(compararPorOrdem(ordem));

  const termo = busca.trim().toLowerCase();
  const filtrarPorBusca = (lista: ItemLista[]) =>
    termo === ""
      ? lista
      : lista.filter(
          (item) =>
            item.descricao.toLowerCase().includes(termo) ||
            item.etiqueta.toLowerCase().includes(termo) ||
            (item.sub?.toLowerCase().includes(termo) ?? false) ||
            (item.busca?.toLowerCase().includes(termo) ?? false),
        );

  const despesasFiltradas = filtrarPorBusca(itensDespesasLista);
  const receitasFiltradas = filtrarPorBusca(itensReceitasLista);
  const tudoFiltrado = filtrarPorBusca(itensTudoLista);

  const tomMaior =
    k.tetoMaiorCategoria === "estourou"
      ? "vermelho"
      : k.tetoMaiorCategoria === "perto"
        ? "amarelo"
        : "neutro";

  // A fixa no cartão de crédito paga-se com a fatura: só conta como paga se a marcarem à mão.
  const naFatura = (f: (typeof despesasFixas)[number]) => ehCredito(cartoes, f.contaCartao);
  const fixaPaga = (f: (typeof despesasFixas)[number]) =>
    naFatura(f) ? Boolean(f.pagoPorMes?.[mes]) : fixaEfetivamentePaga(f, mes, mesReal, hoje);
  const fixasPagas = fixasVisiveis.filter(fixaPaga);
  const totalFixasMes = fixasVisiveis.reduce((s, f) => s + f.valor, 0);
  const totalFixasPagas = fixasPagas.reduce((s, f) => s + f.valor, 0);
  const totalFixasAPagar = fixasVisiveis
    .filter((f) => !naFatura(f) && !fixaPaga(f))
    .reduce((s, f) => s + f.valor, 0);

  const fluxoMes = kRec.totalMes - k.totalKpi;
  // O que ainda não foi pago fica à parte; sem nada por pagar, o sub diz o que o total soma.
  const subDespesas =
    k.previsto > 0
      ? `A pagar: ${formatMoney(k.previsto, moeda)}`
      : "Inclui fixas, parcelas e veículo";
  const kpisAtivos =
    aba === "receitas"
      ? [
          {
            rotulo: "Total do mês",
            valor: formatMoney(kRec.totalMes, moeda),
            sub: `${kRec.doPeriodo.length} ${kRec.doPeriodo.length === 1 ? "receita" : "receitas"} no mês`,
            tom: "verde" as const,
          },
          {
            rotulo: "Maior fonte",
            valor: kRec.maiorFonte ? formatMoney(kRec.maiorFonte.valor, moeda) : "Nenhuma",
            sub: kRec.maiorFonte
              ? `${kRec.maiorFonte.nome} · ${kRec.maiorFonte.pct}%`
              : "sem receitas no mês",
          },
          kpiContraMesAnterior({ ...kRec, moeda, subir: "bom" }),
          kpiMedia(kRec.media, moeda),
        ]
      : aba === "tudo"
        ? [
            {
              rotulo: "Fluxo do mês",
              valor: `${fluxoMes < 0 ? "−" : ""}${formatMoney(Math.abs(fluxoMes), moeda)}`,
              sub: `${itensTudoLista.length} ${itensTudoLista.length === 1 ? "movimento" : "movimentos"}`,
              tom: fluxoMes >= 0 ? ("verde" as const) : ("vermelho" as const),
            },
            {
              rotulo: "Receitas",
              valor: formatMoney(kRec.totalMes, moeda),
              tom: "verde" as const,
            },
            {
              rotulo: "Pago",
              valor: formatMoney(k.totalKpi, moeda),
              sub: subDespesas,
              tom: "vermelho" as const,
            },
            kpiContraMesAnterior({ ...k, totalMes: k.totalDoMes, moeda, subir: "mau" }),
          ]
        : aba === "fixas"
          ? [
              {
                rotulo: "Fixas do mês",
                valor: formatMoney(totalFixasMes, moeda),
                sub:
                  fixasVisiveis.length === 0
                    ? "Nenhuma fixa ativa neste mês"
                    : `${fixasPagas.length} de ${fixasVisiveis.length} pagas`,
                tom: "neutro" as const,
              },
              {
                rotulo: "Pagas",
                valor: formatMoney(totalFixasPagas, moeda),
                tom: "verde" as const,
              },
              {
                rotulo: "A pagar",
                valor: formatMoney(totalFixasAPagar, moeda),
                tom: totalFixasAPagar > 0 ? ("amarelo" as const) : ("neutro" as const),
              },
            ]
          : [
              {
                rotulo: "Pago",
                chave: "Total do mês",
                valor: formatMoney(k.totalKpi, moeda),
                sub: subDespesas,
                tom: "vermelho" as const,
              },
              {
                rotulo: "Maior categoria",
                valor: k.maiorCategoria ? formatMoney(k.maiorCategoria.valor, moeda) : "Nenhuma",
                sub: k.maiorCategoria
                  ? `${k.maiorCategoria.categoria}${
                      k.tetoMaiorCategoria === "estourou"
                        ? " · estourou o teto"
                        : k.tetoMaiorCategoria === "perto"
                          ? " · perto do teto"
                          : ""
                    }`
                  : undefined,
                tom: tomMaior as "vermelho" | "amarelo" | "neutro",
              },
              // Aqui subir é mau: o verde e o vermelho são o contrário do cartão de Receitas.
              kpiContraMesAnterior({ ...k, totalMes: k.totalDoMes, moeda, subir: "mau" }),
              kpiMedia(k.media, moeda),
            ];

  const carregandoKpis =
    aba === "receitas"
      ? !carregadoReceitas
      : aba === "tudo"
        ? !carregadoDespesas || !carregadoReceitas
        : !carregadoDespesas;

  const paginaKpis = aba === "receitas" ? "receitas" : aba === "despesas" ? "despesas" : undefined;

  const abrirVeiculoOuDespesa = (id: string) => {
    if (id.startsWith("vc:")) {
      irPara("veiculo", { aba: "cargas", pedido: String(Date.now()) });
      return;
    }
    if (id.startsWith("vd:")) {
      irPara("veiculo", { aba: "despesas", pedido: String(Date.now()) });
      return;
    }
    editarLancamento("despesa", id);
  };

  const editarDoTudo = (id: string) => {
    if (id.startsWith("r:")) {
      editarLancamento("receita", id.slice(2));
      return;
    }
    if (id.startsWith("d:")) {
      abrirVeiculoOuDespesa(id.slice(2));
    }
  };
  const excluirDoTudo = (id: string) => {
    if (id.startsWith("r:")) void excluirLancamento("receita", id.slice(2));
    else if (id.startsWith("d:")) {
      const real = id.slice(2);
      if (!real.startsWith("vc:") && !real.startsWith("vd:"))
        void excluirLancamento("despesa", real);
    }
  };

  const cabecalhoLista =
    buscaAberta || busca !== "" ? (
      <View
        style={[
          estiloVidro(tema),
          {
            flexDirection: "row",
            alignItems: "center",
            gap: espaco.medio,
            paddingHorizontal: espaco.bloco,
            minHeight: alvo,
          },
        ]}
      >
        <Search size={icones.pequeno} color={tema.textoSuave} />
        <TextInput
          autoFocus
          accessibilityLabel={adaptarAoIdioma("Procurar movimento")}
          placeholder={adaptarAoIdioma("Procurar por descrição ou categoria")}
          placeholderTextColor={tema.textoSuave}
          value={busca}
          onChangeText={setBusca}
          returnKeyType="search"
          style={{
            flex: 1,
            color: tema.texto,
            fontFamily: fonte.regular,
            fontSize: letra.corpo,
            paddingVertical: espaco.pequeno,
          }}
        />
        <Botao
          variante="fantasma"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Fechar pesquisa")}
          aoTocar={() => {
            setBusca("");
            setBuscaAberta(false);
          }}
        >
          <X size={icones.pequeno} color={tema.textoSuave} />
        </Botao>
      </View>
    ) : (
      <CabecalhoSecao titulo="Movimentos">
        <Botao
          variante="neutro"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Procurar movimento")}
          aoTocar={() => setBuscaAberta(true)}
        >
          <Search size={icones.pequeno} color={tema.texto} />
        </Botao>
        <Botao
          variante="secundario"
          tamanho="pequeno"
          icone={<Upload size={icones.pequeno} color={tema.texto} />}
          accessibilityLabel={adaptarAoIdioma("Importar extrato")}
          aoTocar={() => irPara("importar")}
        >
          <Texto style={{ color: tema.texto, fontSize: letra.rotulo, fontWeight: peso.medio }}>
            Importar
          </Texto>
        </Botao>
        <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
      </CabecalhoSecao>
    );

  return (
    <Pagina titulo="Extrato" style={{ paddingBottom: recuo }}>
      <Kpis recolher pagina={paginaKpis} carregando={carregandoKpis} kpis={kpisAtivos} />

      <Segmentado rotulo="Extrato" opcoes={ABAS} valor={aba} aoMudar={setAba} />

      <TrocaAba chave={aba} indice={ABAS.findIndex((a) => a.valor === aba)}>
        {aba === "tudo" && (
          <View style={{ gap: espaco.medio }}>
            {cabecalhoLista}
            <ListaLancamentos
              key={`tudo-${mes}-${ordem}`}
              agruparPorDia={ordemPorData(ordem)}
              edicaoDireta
              aoEditar={editarDoTudo}
              aoExcluir={excluirDoTudo}
              itens={tudoFiltrado}
              carregado={carregadoDespesas && carregadoReceitas}
              erro={erroDespesas || erroReceitas}
              tom="vermelho"
              moeda={moeda}
              comRodape={false}
              vazio={
                termo !== ""
                  ? "Nenhum movimento encontrado"
                  : `Nenhum movimento em ${rotuloMes(mes)}`
              }
              vazioSub={
                termo !== "" ? "Tente outro termo de pesquisa." : "Toque em + para registar."
              }
              vazioIcone={ArrowLeftRight}
            />
          </View>
        )}

        {aba === "despesas" && (
          <View style={{ gap: espaco.medio }}>
            {cabecalhoLista}
            <ListaLancamentos
              key={`despesas-${mes}-${ordem}`}
              agruparPorDia={ordemPorData(ordem)}
              edicaoDireta
              aoEditar={abrirVeiculoOuDespesa}
              aoExcluir={(id) => {
                if (!id.startsWith("vc:") && !id.startsWith("vd:"))
                  void excluirLancamento("despesa", id);
              }}
              itens={despesasFiltradas}
              carregado={carregadoDespesas}
              erro={erroDespesas}
              tom="vermelho"
              moeda={moeda}
              // O mesmo número do «Total do mês» de cima: tudo o que foi pago, pela data.
              rotuloTotal="Total pago"
              total={k.totalLista}
              vazio={termo !== "" ? "Nenhuma despesa encontrada" : "Nada pago neste mês"}
              vazioSub={
                termo !== "" ? "Tente outro termo de pesquisa." : "Toque em + para registar."
              }
              vazioIcone={TrendingDown}
            />
            {passagens.map((p) => (
              <Texto
                key={`${p.cartao}-${p.destino}`}
                literal
                style={{ color: tema.textoSuave, fontSize: letra.rotulo, textAlign: "center" }}
              >
                {`${p.nome}: ${
                  cfg.modoDiscreto ? "saldo passou para outro mês" : textoDaPassagem(p, moeda)
                }`}
              </Texto>
            ))}
            {itensAPagar.length > 0 && (
              <ListaLancamentos
                key={`a-pagar-${mes}`}
                titulo="A pagar"
                itens={filtrarPorBusca(itensAPagar)}
                carregado={carregadoDespesas}
                tom="vermelho"
                moeda={moeda}
                rotuloTotal="Total a pagar"
                vazio="Nenhum pagamento encontrado"
                vazioIcone={Clock}
              />
            )}
          </View>
        )}

        {aba === "receitas" && (
          <View style={{ gap: espaco.medio }}>
            {cabecalhoLista}
            <ListaLancamentos
              key={`receitas-${mes}-${ordem}`}
              agruparPorDia={ordemPorData(ordem)}
              edicaoDireta
              aoEditar={(id) => editarLancamento("receita", id)}
              aoExcluir={(id) => void excluirLancamento("receita", id)}
              itens={receitasFiltradas}
              carregado={carregadoReceitas}
              erro={erroReceitas}
              tom="verde"
              moeda={moeda}
              rotuloTotal="Total"
              total={kRec.totalPeriodo}
              comRodape={false}
              vazio={
                termo !== "" ? "Nenhuma receita encontrada" : `Nenhuma receita em ${rotuloMes(mes)}`
              }
              vazioSub={
                termo !== "" ? "Tente outro termo de pesquisa." : "Toque em + para registar."
              }
              vazioIcone={TrendingUp}
            />
          </View>
        )}

        {aba === "fixas" && (
          <View style={{ gap: espaco.medio }}>
            <CabecalhoSecao titulo="Despesas fixas">
              <Botao
                variante="secundario"
                tamanho="pequeno"
                soIcone
                accessibilityLabel={adaptarAoIdioma("Registar despesa fixa")}
                aoTocar={() => abrirFolhaFixa(null)}
              >
                <Plus size={icones.medio} color={tema.texto} />
              </Botao>
            </CabecalhoSecao>
            <View
              style={[
                estiloVidro(tema),
                { paddingHorizontal: espaco.margem, paddingVertical: espaco.pequeno },
              ]}
            >
              {erroFixas && <AvisoDados />}
              {fixasVisiveis.length === 0 && !erroFixas ? (
                <EstadoVazio
                  Icone={Repeat}
                  mensagem={
                    despesasFixas.length === 0
                      ? "Nenhuma despesa fixa ainda"
                      : `Nenhuma despesa fixa em ${rotuloMes(mes)}`
                  }
                  sub={
                    despesasFixas.length === 0
                      ? "Toque em + para registar."
                      : "Há fixas noutros meses"
                  }
                />
              ) : (
                fixasVisiveis.map((f, i) => {
                  // Débito automático paga sozinho a partir do dia de vencimento.
                  const paga = fixaPaga(f);
                  const estado = paga ? "Pago" : naFatura(f) ? "Na fatura" : "A pagar";
                  const detalhe = [
                    f.categoria,
                    f.nota,
                    f.contaCartao ? nomeAtualDoMetodo(cfg, f.contaCartao) : null,
                    f.diaVencimento ? `dia ${f.diaVencimento}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  const valor = formatMoney(f.valor, moeda);
                  return (
                    <Toque
                      key={f.id}
                      resposta="fundo"
                      accessibilityRole="button"
                      accessibilityLabel={`${f.descricao}, ${detalhe}${f.autoDebit ? ", débito direto" : ""}, ${valor}, ${estado.toLowerCase()}`}
                      accessibilityHint={adaptarAoIdioma("Abre a edição")}
                      onPress={() => abrirFolhaFixa(f.id)}
                      style={{
                        minHeight: altura.linhaLista,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: espaco.bloco,
                        borderTopWidth: i > 0 ? 1 : 0,
                        borderTopColor: tema.separador,
                      }}
                    >
                      <View style={{ flex: 1, gap: espaco.fino }}>
                        <Texto
                          literal
                          style={{
                            color: tema.texto,
                            fontSize: letra.titulo,
                            fontWeight: peso.leve,
                          }}
                        >
                          {f.descricao}
                        </Texto>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: espaco.pequeno,
                          }}
                        >
                          <Texto
                            literal
                            style={{
                              flexShrink: 1,
                              color: tema.textoSuave,
                              fontSize: letra.rotulo,
                            }}
                          >
                            {detalhe}
                          </Texto>
                          {f.autoDebit && (
                            <RotateCw size={icones.pequeno} color={tema.textoSuave} />
                          )}
                        </View>
                      </View>
                      <Texto
                        literal
                        style={{
                          color: tema.texto,
                          fontSize: letra.titulo,
                          fontWeight: peso.medio,
                          ...numeros,
                        }}
                      >
                        {semQuebra(valor)}
                      </Texto>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: espaco.pequeno,
                          paddingHorizontal: espaco.selo,
                          paddingVertical: espaco.pequeno,
                          borderRadius: raio.capsula,
                          backgroundColor: paga ? tema.suaveVerde : tema.suaveAmarelo,
                        }}
                      >
                        {paga ? (
                          <Check size={letra.micro} color={tema.verde} />
                        ) : (
                          <Clock size={letra.micro} color={tema.amarelo} />
                        )}
                        <Texto
                          style={{
                            fontSize: letra.micro,
                            fontWeight: peso.forte,
                            color: paga ? tema.verde : tema.amarelo,
                          }}
                        >
                          {estado}
                        </Texto>
                      </View>
                    </Toque>
                  );
                })
              )}
            </View>
            <FolhaFixaGeral
              aberta={folhaFixaAberta}
              editandoId={folhaFixaId}
              aoFechar={() => setFolhaFixaAberta(false)}
              aoPedirApagar={(id) => void excluirDespesaFixa(id)}
              pagaNoMes={fixaAberta ? fixaPaga(fixaAberta) : undefined}
              podeAlternarPago={Boolean(fixaAberta && !fixaAberta.autoDebit)}
              aoAlternarPago={(id) => {
                setFolhaFixaAberta(false);
                void alternarPagoFixaComAviso(id, mes);
              }}
            />
          </View>
        )}
      </TrocaAba>
      <FolhaDetalheFatura
        detalhe={detalheFatura}
        caixa={caixa}
        hoje={hoje}
        aoFechar={() => setDetalheFatura(null)}
      />
    </Pagina>
  );
}
