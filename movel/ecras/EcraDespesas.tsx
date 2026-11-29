// Despesas (P3; editar e apagar as correntes na P4b): porte de `pages/Despesas.tsx`. As abas
// Correntes e Fixas; os quadros vêm de `kpisDeDespesas` (a mesma conta da web). Tocar numa despesa
// corrente abre Editar e Apagar (`registo/acoesLancamento`, com as travas da web). Tocar numa fixa
// (28/11/2026) abre o menu: Editar, Marcar como paga ou Desmarcar paga no mês visível (não na fixa
// em débito direto, que paga sozinha, como na web) e Apagar, que só a encerra
// (`registo/acoesDespesaFixa`, com os serviços da web). O selo Pago ou A pagar mostra o estado.
// O «+» do cabeçalho da aba e Editar abrem `FolhaFixaGeral`.
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  Check,
  Clock,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  RotateCw,
  Trash2,
  TrendingDown,
} from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasFixasStore, useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { fixaAtivaNoMes, fixaEfetivamentePaga } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import {
  indiceDaSemana,
  naSemana,
  rotuloDaSemana,
  semanasDoMes,
} from "@partilhado/utils/datas-e-semanas/semanas";
import { formatMoney, semQuebra } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { kpisDeDespesas } from "@partilhado/utils/lancamentos/kpisDeLista";
import { compararPorOrdem, ordemPorData, type Ordem } from "@partilhado/utils/lancamentos/ordem";
import { liquidoDaDespesa } from "@partilhado/utils/lancamentos/reembolsos";
import AvisoDados from "../componentes/AvisoDados";
import Botao from "../componentes/Botao";
import { estiloVidro, numeros } from "../componentes/base";
import EstadoVazio from "../componentes/EstadoVazio";
import ListaLancamentos from "../componentes/ListaLancamentos";
import MenuAcoesItem, { type AcaoItem } from "../componentes/MenuAcoesItem";
import Toque from "../componentes/Toque";
import Pagina from "../componentes/Pagina";
import { Kpis } from "../componentes/QuadroResumo";
import Segmentado from "../componentes/Segmentado";
import { parcelasCobradasComoLinhas } from "./parcelasCobradas";
import SeletorOrdem from "../componentes/SeletorOrdem";
import { AlternadorVisao, SeletorSemana, type Visao } from "../componentes/SeletorVisao";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { alternarPagoFixaComAviso, excluirDespesaFixa } from "../registo/acoesDespesaFixa";
import { adaptarAoIdioma } from "../idioma/idioma";
import { espaco, letra, raio, useTema, peso, icones, altura } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import FolhaFixaGeral from "./FolhaFixaGeral";
import { kpiContraMesAnterior, kpiMedia } from "./textosKpi";
import Texto from "../componentes/Texto";

type Aba = "correntes" | "fixas";
const ABAS = [
  { valor: "correntes", rotulo: "Correntes" },
  { valor: "fixas", rotulo: "Fixas" },
] as const;

export default function EcraDespesas({
  recuo = 0,
  abaInicial,
  pedidoDeAba,
}: {
  recuo?: number;
  /** A aba em que abrir (o «Ver em Despesas» do extrato abre em Fixas). */
  abaInicial?: Aba;
  /** Muda a cada pedido novo: com o ecrã já montado, repete a mesma aba mesmo que a pessoa a tenha
   *  trocado entretanto. */
  pedidoDeAba?: string;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const itens = useDespesasStore((s) => s.itens);
  const carregado = useDespesasStore((s) => s.carregado);
  const erroDespesas = useDespesasStore((s) => s.erro);
  const erroFixas = useDespesasFixasStore((s) => s.erro);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  const mes = useMesVisivelStore((s) => s.mes);
  const mesReal = mesAtual();
  const hoje = hojeIso();

  const [aba, setAba] = useState<Aba>(abaInicial ?? "correntes");
  // Um pedido novo de aba (ecrã já montado) muda a aba na hora, sem efeito ("ajustar durante o render").
  const [pedidoVisto, setPedidoVisto] = useState(pedidoDeAba);
  if (pedidoDeAba !== pedidoVisto) {
    setPedidoVisto(pedidoDeAba);
    if (abaInicial) setAba(abaInicial);
  }
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [visao, setVisao] = useState<Visao>("mes");

  // Já nasce na semana de hoje, e trocar de mês reposiciona-a (ver `indiceDaSemana`).
  const semanas = semanasDoMes(mes, cfg.diaInicioSemana);
  const idxPadrao = indiceDaSemana(semanas, hoje);
  const [semanaIdx, setSemanaIdx] = useState(idxPadrao);
  const [mesDaSemana, setMesDaSemana] = useState(mes);
  if (mesDaSemana !== mes) {
    setMesDaSemana(mes);
    setSemanaIdx(idxPadrao);
  }
  const semana = semanas[Math.min(semanaIdx, semanas.length - 1)];
  // O primeiro número só fala da semana na aba Correntes, onde vive o alternador Mês e Semana.
  const porSemana = aba === "correntes" && visao === "semana" && semana !== undefined;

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
        semana: porSemana ? semana : undefined,
      }),
    [
      itens,
      despesasFixas,
      parcelas,
      veiculo,
      cfg.orcamentos,
      mes,
      mesReal,
      hoje,
      porSemana,
      semana,
    ],
  );
  // Parcelas em débito direto já cobradas, sem despesa gravada: linhas só de leitura (já contam no total).
  const linhasDeParcelas = useMemo(() => {
    const todas = parcelasCobradasComoLinhas({
      despesas: itens,
      parcelas,
      veiculo,
      mes,
      mesReal,
      hoje,
    });
    return porSemana && semana ? naSemana(todas, semana) : todas;
  }, [itens, parcelas, veiculo, mes, mesReal, hoje, porSemana, semana]);
  const fixasVisiveis = despesasFixas.filter((f) => fixaAtivaNoMes(f, mes));
  // Um só menu para a lista toda. A fixa fica guardada ao fechar: o título não some na saída.
  const [menuFixaId, setMenuFixaId] = useState<string | null>(null);
  const [menuFixaAberto, setMenuFixaAberto] = useState(false);
  const fixaDoMenu = despesasFixas.find((f) => f.id === menuFixaId);
  // A folha de criar (`null`) e editar uma fixa.
  const [folhaFixaAberta, setFolhaFixaAberta] = useState(false);
  const [folhaFixaId, setFolhaFixaId] = useState<string | null>(null);
  const abrirFolhaFixa = (id: string | null) => {
    setFolhaFixaId(id);
    setFolhaFixaAberta(true);
  };
  const acoesDaFixa: AcaoItem[] = fixaDoMenu
    ? [
        { rotulo: "Editar", Icone: Pencil, aoTocar: () => abrirFolhaFixa(fixaDoMenu.id) },
        ...(fixaDoMenu.autoDebit
          ? []
          : fixaEfetivamentePaga(fixaDoMenu, mes, mesReal, hoje)
            ? [
                {
                  rotulo: "Desmarcar paga",
                  Icone: RotateCcw,
                  aoTocar: () => void alternarPagoFixaComAviso(fixaDoMenu.id, mes),
                },
              ]
            : [
                {
                  rotulo: "Marcar como paga",
                  Icone: Check,
                  aoTocar: () => void alternarPagoFixaComAviso(fixaDoMenu.id, mes),
                },
              ]),
        {
          rotulo: "Apagar",
          Icone: Trash2,
          aoTocar: () => void excluirDespesaFixa(fixaDoMenu.id),
          tom: "perigo",
        },
      ]
    : [];

  const tomMaior =
    k.tetoMaiorCategoria === "estourou"
      ? "vermelho"
      : k.tetoMaiorCategoria === "perto"
        ? "amarelo"
        : "neutro";

  return (
    <Pagina titulo="Despesas" style={{ paddingBottom: recuo }}>
      <Kpis
        recolher
        pagina="despesas"
        carregando={!carregado}
        kpis={[
          {
            rotulo: porSemana ? "Total da semana" : "Total do mês",
            chave: "Total do mês",
            valor: formatMoney(k.totalKpi, moeda),
            // O cartão soma quatro coisas (correntes, fixas, parcelas e veículo) e o rodapé da
            // lista só as correntes: o sub diz o que entra.
            sub: porSemana && semana ? rotuloDaSemana(semana) : "Inclui fixas, parcelas e veículo",
            tom: "vermelho",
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
            tom: tomMaior,
          },
          // Aqui subir é mau: o verde e o vermelho são o contrário do cartão de Receitas.
          kpiContraMesAnterior({ ...k, totalMes: k.totalDoMes, moeda, subir: "mau" }),
          kpiMedia(k.media, moeda),
        ]}
      />

      <Segmentado rotulo="Despesas" opcoes={ABAS} valor={aba} aoMudar={setAba} />

      {aba === "correntes" && (
        <View style={{ gap: espaco.bloco }}>
          <CabecalhoSecao titulo="Movimentos">
            <AlternadorVisao valor={visao} aoMudar={setVisao} />
            <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
          </CabecalhoSecao>
          {visao === "semana" && (
            <SeletorSemana semanas={semanas} indice={semanaIdx} aoMudar={setSemanaIdx} />
          )}
          <ListaLancamentos
            key={`${mes}-${ordem}-${visao}-${semanaIdx}`}
            agruparPorDia={ordemPorData(ordem)}
            aoEditar={(id) => editarLancamento("despesa", id)}
            aoExcluir={(id) => void excluirLancamento("despesa", id)}
            itens={[
              ...linhasDeParcelas,
              ...k.doPeriodo.map((d) => {
                // O líquido conta contra o mês INTEIRO e não contra o período: na visão por
                // semana o reembolso costuma cair noutra semana que não a do jantar.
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
            ].sort(compararPorOrdem(ordem))}
            carregado={carregado}
            erro={erroDespesas}
            tom="vermelho"
            moeda={moeda}
            // Soma só das despesas do dia a dia do período: não é o «Total do mês» de cima, que
            // soma também fixas, parcelas e veículo.
            rotuloTotal="Dia a dia"
            total={k.totalLista}
            vazio={
              visao === "semana" && semana
                ? `Nenhuma despesa em ${rotuloDaSemana(semana)}`
                : `Nenhuma despesa em ${rotuloMes(mes)}`
            }
            vazioSub="Toque em + para registar."
            vazioIcone={TrendingDown}
          />
        </View>
      )}

      {aba === "fixas" && (
        <View style={{ gap: espaco.bloco }}>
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
                    accessibilityHint={adaptarAoIdioma("Abre as ações")}
                    onPress={() => {
                      setMenuFixaId(f.id);
                      setMenuFixaAberto(true);
                    }}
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
                      <Text
                        style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}
                      >
                        {f.descricao}
                      </Text>
                      <View
                        style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}
                      >
                        <Text
                          style={{ flexShrink: 1, color: tema.textoSuave, fontSize: letra.rotulo }}
                        >
                          {detalhe}
                        </Text>
                        {f.autoDebit && <RotateCw size={icones.pequeno} color={tema.textoSuave} />}
                      </View>
                    </View>
                    <Text
                      style={{
                        color: tema.texto,
                        fontSize: letra.titulo,
                        fontWeight: peso.medio,
                        ...numeros,
                      }}
                    >
                      {semQuebra(valor)}
                    </Text>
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
          <MenuAcoesItem
            aberta={menuFixaAberto && fixaDoMenu !== undefined}
            aoFechar={() => setMenuFixaAberto(false)}
            titulo={fixaDoMenu?.descricao ?? ""}
            acoes={acoesDaFixa}
          />
          <FolhaFixaGeral
            aberta={folhaFixaAberta}
            editandoId={folhaFixaId}
            aoFechar={() => setFolhaFixaAberta(false)}
            aoPedirApagar={(id) => void excluirDespesaFixa(id)}
          />
        </View>
      )}
    </Pagina>
  );
}
