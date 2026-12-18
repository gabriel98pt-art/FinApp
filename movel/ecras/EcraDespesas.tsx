// Extrato unificado (Control Fin 2.0): Tudo | Despesas | Receitas | Fixas, com pesquisa em tempo
// real e atalho direto para Importar extrato. Tocar numa linha abre o painel único correspondente
// (PainelEditarDespesa / PainelEditarReceita / FolhaFixaGeral). Mantém o nome de ficheiro
// `EcraDespesas` e aceita `abaInicial="correntes"` por compatibilidade com chamadas legadas.
import { useMemo, useState } from "react";
import { TextInput, View } from "react-native";
import {
  ArrowLeftRight,
  Check,
  Clock,
  Plus,
  Repeat,
  RotateCw,
  Search,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from "lucide-react-native";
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
import { adaptarAoIdioma } from "../idioma/idioma";
import { irPara } from "../navegacao/irPara";
import { alternarPagoFixaComAviso, excluirDespesaFixa } from "../registo/acoesDespesaFixa";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { alvo, altura, espaco, fonte, icones, letra, peso, raio, useTema } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import FolhaFixaGeral from "./FolhaFixaGeral";
import { parcelasCobradasComoLinhas } from "./parcelasCobradas";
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
      }),
    [itens, despesasFixas, parcelas, veiculo, cfg.orcamentos, mes, mesReal, hoje],
  );
  const kRec = useMemo(() => kpisDeReceitas(receitas, mes), [receitas, mes]);

  // Parcelas em débito direto já cobradas, sem despesa gravada: linhas só de leitura (já contam no total).
  const linhasDeParcelas = useMemo(
    () => parcelasCobradasComoLinhas({ despesas: itens, parcelas, veiculo, mes, mesReal, hoje }),
    [itens, parcelas, veiculo, mes, mesReal, hoje],
  );
  const fixasVisiveis = despesasFixas.filter((f) => fixaAtivaNoMes(f, mes));
  // A folha de criar (`null`) e editar uma fixa.
  const [folhaFixaAberta, setFolhaFixaAberta] = useState(false);
  const [folhaFixaId, setFolhaFixaId] = useState<string | null>(null);
  const abrirFolhaFixa = (id: string | null) => {
    setFolhaFixaId(id);
    setFolhaFixaAberta(true);
  };
  const fixaAberta = folhaFixaId ? despesasFixas.find((f) => f.id === folhaFixaId) : undefined;

  const itensDespesasLista: ItemLista[] = useMemo(
    () =>
      [
        ...linhasDeParcelas,
        ...k.doPeriodo.map((d) => {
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
        }),
      ].sort(compararPorOrdem(ordem)),
    [linhasDeParcelas, k.doPeriodo, k.contamNosTotais, itens, moeda, ordem],
  );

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

  const itensTudoLista: ItemLista[] = useMemo(
    () =>
      [
        ...itensDespesasLista.map((item) => ({
          ...item,
          id: item.somenteLeitura ? item.id : `d:${item.id}`,
          tom: "vermelho" as const,
        })),
        ...itensReceitasLista.map((item) => ({
          ...item,
          id: `r:${item.id}`,
          tom: "verde" as const,
        })),
      ].sort(compararPorOrdem(ordem)),
    [itensDespesasLista, itensReceitasLista, ordem],
  );

  const termo = busca.trim().toLowerCase();
  const filtrarPorBusca = (lista: ItemLista[]) =>
    termo === ""
      ? lista
      : lista.filter(
          (item) =>
            item.descricao.toLowerCase().includes(termo) ||
            item.etiqueta.toLowerCase().includes(termo) ||
            (item.sub?.toLowerCase().includes(termo) ?? false),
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

  const fluxoMes = kRec.totalMes - k.totalKpi;
  const kpisAtivos =
    aba === "receitas"
      ? [
          {
            rotulo: "Total do mês",
            valor: formatMoney(kRec.totalMes, moeda),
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
              rotulo: "Despesas",
              valor: formatMoney(k.totalKpi, moeda),
              sub: "Inclui fixas, parcelas e veículo",
              tom: "vermelho" as const,
            },
            kpiContraMesAnterior({ ...k, totalMes: k.totalDoMes, moeda, subir: "mau" }),
          ]
        : [
            {
              rotulo: "Total do mês",
              valor: formatMoney(k.totalKpi, moeda),
              // O cartão soma quatro coisas (correntes, fixas, parcelas e veículo) e o rodapé da
              // lista só as correntes: o sub diz o que entra.
              sub: "Inclui fixas, parcelas e veículo",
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

  const paginaKpis = aba === "receitas" ? "receitas" : aba === "tudo" ? undefined : "despesas";

  const editarDoTudo = (id: string) => {
    if (id.startsWith("r:")) editarLancamento("receita", id.slice(2));
    else if (id.startsWith("d:")) editarLancamento("despesa", id.slice(2));
  };
  const excluirDoTudo = (id: string) => {
    if (id.startsWith("r:")) void excluirLancamento("receita", id.slice(2));
    else if (id.startsWith("d:")) void excluirLancamento("despesa", id.slice(2));
  };

  return (
    <Pagina titulo="Extrato" style={{ paddingBottom: recuo }}>
      <Kpis recolher pagina={paginaKpis} carregando={carregandoKpis} kpis={kpisAtivos} />

      <Segmentado rotulo="Extrato" opcoes={ABAS} valor={aba} aoMudar={setAba} />

      {aba !== "fixas" && (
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
          {busca !== "" && (
            <Toque
              resposta="encolher"
              accessibilityRole="button"
              accessibilityLabel={adaptarAoIdioma("Limpar pesquisa")}
              onPress={() => setBusca("")}
              style={{
                minWidth: alvo,
                minHeight: alvo,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={icones.pequeno} color={tema.textoSuave} />
            </Toque>
          )}
        </View>
      )}

      {aba === "tudo" && (
        <View style={{ gap: espaco.medio }}>
          <CabecalhoSecao titulo="Movimentos">
            <Botao
              variante="secundario"
              tamanho="pequeno"
              accessibilityLabel={adaptarAoIdioma("Importar extrato")}
              aoTocar={() => irPara("importar")}
            >
              <Upload size={icones.pequeno} color={tema.texto} />
              <Texto style={{ color: tema.texto, fontSize: letra.rotulo, fontWeight: peso.medio }}>
                Importar
              </Texto>
            </Botao>
            <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
          </CabecalhoSecao>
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
              termo !== "" ? "Nenhum movimento encontrado" : `Nenhum movimento em ${rotuloMes(mes)}`
            }
            vazioSub={termo !== "" ? "Tente outro termo de pesquisa." : "Toque em + para registar."}
            vazioIcone={ArrowLeftRight}
          />
        </View>
      )}

      {aba === "despesas" && (
        <View style={{ gap: espaco.medio }}>
          <CabecalhoSecao titulo="Movimentos">
            <Botao
              variante="secundario"
              tamanho="pequeno"
              accessibilityLabel={adaptarAoIdioma("Importar extrato")}
              aoTocar={() => irPara("importar")}
            >
              <Upload size={icones.pequeno} color={tema.texto} />
              <Texto style={{ color: tema.texto, fontSize: letra.rotulo, fontWeight: peso.medio }}>
                Importar
              </Texto>
            </Botao>
            <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
          </CabecalhoSecao>
          <ListaLancamentos
            key={`despesas-${mes}-${ordem}`}
            agruparPorDia={ordemPorData(ordem)}
            edicaoDireta
            aoEditar={(id) => editarLancamento("despesa", id)}
            aoExcluir={(id) => void excluirLancamento("despesa", id)}
            itens={despesasFiltradas}
            carregado={carregadoDespesas}
            erro={erroDespesas}
            tom="vermelho"
            moeda={moeda}
            // Soma só das despesas do dia a dia do período: não é o «Total do mês» de cima, que
            // soma também fixas, parcelas e veículo.
            rotuloTotal="Dia a dia"
            total={k.totalLista}
            vazio={
              termo !== "" ? "Nenhuma despesa encontrada" : `Nenhuma despesa em ${rotuloMes(mes)}`
            }
            vazioSub={termo !== "" ? "Tente outro termo de pesquisa." : "Toque em + para registar."}
            vazioIcone={TrendingDown}
          />
        </View>
      )}

      {aba === "receitas" && (
        <View style={{ gap: espaco.medio }}>
          <CabecalhoSecao titulo="Movimentos">
            <Botao
              variante="secundario"
              tamanho="pequeno"
              accessibilityLabel={adaptarAoIdioma("Importar extrato")}
              aoTocar={() => irPara("importar")}
            >
              <Upload size={icones.pequeno} color={tema.texto} />
              <Texto style={{ color: tema.texto, fontSize: letra.rotulo, fontWeight: peso.medio }}>
                Importar
              </Texto>
            </Botao>
            <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
          </CabecalhoSecao>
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
            vazioSub={termo !== "" ? "Tente outro termo de pesquisa." : "Toque em + para registar."}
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
                const paga = fixaEfetivamentePaga(f, mes, mesReal, hoje);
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
                    accessibilityLabel={`${f.descricao}, ${detalhe}${f.autoDebit ? ", débito direto" : ""}, ${valor}, ${paga ? "pago" : "a pagar"}`}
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
                        style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}
                      >
                        {f.descricao}
                      </Texto>
                      <View
                        style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}
                      >
                        <Texto
                          literal
                          style={{ flexShrink: 1, color: tema.textoSuave, fontSize: letra.rotulo }}
                        >
                          {detalhe}
                        </Texto>
                        {f.autoDebit && <RotateCw size={icones.pequeno} color={tema.textoSuave} />}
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
                        {paga ? "Pago" : "A pagar"}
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
            pagaNoMes={
              fixaAberta ? fixaEfetivamentePaga(fixaAberta, mes, mesReal, hoje) : undefined
            }
            podeAlternarPago={Boolean(fixaAberta && !fixaAberta.autoDebit)}
            aoAlternarPago={(id) => {
              setFolhaFixaAberta(false);
              void alternarPagoFixaComAviso(id, mes);
            }}
          />
        </View>
      )}
    </Pagina>
  );
}
