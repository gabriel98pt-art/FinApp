import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { useAcessorioConcluir } from "./AcessorioConcluir";
import { Alert, Keyboard, Pressable, ScrollView, TextInput, View } from "react-native";
import { CloudUpload } from "lucide-react-native";
import { useCaixa } from "@partilhado/hooks/useCaixa";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import type { PedidoAgendada } from "../agendadas/pedidoAgendada";
import {
  ATALHOS_PARCELAS,
  debitoDiretoSugerido,
  OUTROS_NUMEROS_DE_PARCELAS,
} from "@partilhado/utils/cartoes-e-parcelas/montarParcelada";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { CURRENCY_SYMBOLS, formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { candidatasDeReembolso } from "@partilhado/utils/lancamentos/reembolsos";
import { ordenarLocaisPorUso } from "@partilhado/utils/tvde-e-veiculo/locais";
import {
  dimensaoDoVeiculo,
  palpiteDeQuantidade,
  rotuloAbastecimento,
  type Dimensao,
  type ModoCusto,
} from "@partilhado/utils/tvde-e-veiculo/montarVeiculo";
import {
  agendarLancamento,
  confirmarComEdicao,
  editarAgendada,
} from "../registo/registarAgendadas";
import {
  atualizarLancamento,
  MSG_SEM_SESSAO,
  registarCarga,
  registarDespesaVeiculo,
  registarLancamento,
  registarParcelada,
  trocarLadoLancamento,
  type ResultadoRegisto,
} from "../registo/registarLancamento";
import { espaco, fonte, letra, raio, useTema, peso, icones } from "../tema";
import Botao from "./Botao";
import BottomSheet from "./BottomSheet";
import CampoValorDestaque from "./CampoValorDestaque";
import LinhaInterruptor from "./LinhaInterruptor";
import Segmentado from "./Segmentado";
import Seletor from "./Seletor";
import {
  avisoDeLimiteDaCompra,
  textoDoAvisoDaCompra,
} from "@partilhado/utils/planeamento/avisoOrcamento";
import SeletorCategoria from "./SeletorCategoria";
import SeletorData from "./SeletorData";
import { useAlturaDoCampo, useLetraGrande } from "./useLetraGrande";
import { vibrarSucesso } from "./vibrar";
import { haMudancas } from "./registoMudancas";
import Texto from "./Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

/** O `Seletor` traz `flex: 1` (feito para estar lado a lado numa linha). Solto numa coluna, esticava
 *  e abria espaços vazios que mudavam com o teclado; esta caixa dá-lhe a altura do que tem dentro. */
function Fixo({ children }: { children: ReactNode }) {
  return <View>{children}</View>;
}

/** Exportado para o teste. */
export { MSG_SEM_SESSAO };
export const MSG_JA_NAO_EXISTE = "Este lançamento já não existe.";

export type TipoRegisto = "despesa" | "receita";
/** O que a folha pode ser: despesa ou receita (que também se editam) e, só a criar e só com o
 *  módulo Veículo ligado, o abastecimento (`carga`) e a despesa do veículo. */
export type TipoFolha = TipoRegisto | "carga" | "despesaVeiculo";

const LADOS = [
  { valor: "despesa", rotulo: "Despesa" },
  { valor: "receita", rotulo: "Receita" },
] as const;
const MODOS_VALOR = [
  { valor: "total", rotulo: "Valor total" },
  { valor: "parcela", rotulo: "Valor da parcela" },
] as const;
const SIM_NAO = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "nao", rotulo: "Não" },
] as const;
const BOTOES_PARCELAS = ATALHOS_PARCELAS.map((n) => ({ valor: String(n), rotulo: `${n}x` }));
const rotuloParcelas = (n: string) => `${n}x`;

const TITULOS: Record<TipoFolha, string> = {
  despesa: "Nova despesa",
  receita: "Nova receita",
  carga: "Veículo",
  despesaVeiculo: "Veículo",
};
const DIMENSOES = [
  { valor: "eletrico", rotulo: "Elétrico" },
  { valor: "combustao", rotulo: "Combustível" },
] as const;

/** Folha do registo rápido (porte do caso simples de `src/layout/RegistroRapido.tsx`): despesa ou
 *  receita com valor, descrição, data, categoria (ou fonte) e conta. Reembolso e compra parcelada
 *  (P4d e P4e) vêm abaixo; o veículo é de uma fase seguinte. Grava UM registo por `registarLancamento`.
 *
 *  Com `editandoId` é a edição desse registo (P4b): os campos arrancam com o que está guardado, o
 *  botão diz «Guardar alterações» e grava o registo inteiro no mesmo caminho
 *  (`atualizarLancamento`; os campos que o formulário não mostra mantêm-se). O registo é lido da
 *  conta no momento de gravar: se entretanto desapareceu, diz-se e não se cria outro. O lado
 *  (receita/despesa) troca-se aqui, num só pacote (`trocarLadoLancamento`, P4d). Apagar é das
 *  linhas das listas (`acoesLancamento`).
 *
 *  Reembolso (P4d): a despesa é sempre um gasto; o reembolso é uma pílula extra
 *  («Reembolso»; ativa, o título passa a «Novo reembolso» e tocar de novo volta atrás). Editar um
 *  reembolso abre já nesse modo. Pede a despesa de origem (opcional, dos 30 dias anteriores à
 *  data) e grava o valor negativo com `origem: "reemb"`. Numa receita nova a mesma pílula aparece
 *  e grava exatamente o mesmo reembolso (do lado da despesa), sem Parcelar.
 *
 *  Compra parcelada (P4e, só despesa nova e fora do reembolso): o padrão é à vista; a pílula
 *  «Parcelar» (tocar de novo volta à vista; as duas pílulas ficam sempre no mesmo sítio e a que não
 *  se pode usar fica esbatida). Ao parcelar o mesmo campo de valor passa a pedir o total (ou o valor da parcela) e
 *  abre-se o bloco das prestações aqui mesmo, na folha (a web usa uma segunda folha por cima desta;
 *  aqui seria uma terceira, com o calendário e o seletor, e a folha já rola). Grava UMA parcela
 *  (`registarParcelada`), não despesas.
 *
 *  Veículo (P4f, só a criar e só com `showVeiculo` ligado; o menu do «+» decide): `carga` é o
 *  abastecimento (elétrico, a combustível ou, no híbrido, à escolha) e `despesaVeiculo` a despesa do
 *  carro, com a escolha entre as duas no topo, como na web. Cada uma grava UM registo na árvore do
 *  veículo (`registarCarga` e `registarDespesaVeiculo`): não cria nenhum lançamento financeiro ao
 *  lado. O local escolhe-se da lista de `cfg.locaisCarregamento` (a web também só deixa escolher).
 *  O abastecimento tem Descrição opcional (a `nota`) e, com o valor a 0, não pede cartão.
 *
 *  - Erro de validação ou de gravação dentro do limite: a folha fica aberta com os dados e diz
 *    porquê (`mensagemDeErroDados`).
 *  - Sem rede: passados 2 s (`gravarComLimite`) o registo já está guardado no telemóvel; a folha
 *    deixa de estar presa e mostra isso, com «Concluir».
 *  Link do registo (P4g): `preenchimento` traz o valor e a descrição sugeridos; contam como o estado
 *  inicial (fechar sem mexer não pergunta nada) e só se grava ao tocar em Registar.
 *  Seta de voltar ao menu do «+» (`aoVoltar`): só a criar, vinda do menu, e some enquanto grava e no
 *  ecrã «Guardado no telemóvel» (já não há nada a descartar).
 *  Agendar (F5): num registo novo simples com data depois de hoje aparece o interruptor «Agendar e
 *  lembrar no dia» (desligado: o registo é o de sempre). Ligado, o botão diz «Agendar» e grava em
 *  `agendadas` (`agendarLancamento`), que o sino mostra. Com `agendada` a folha abre um agendado
 *  do sino: «editar» guarda por cima dele; «confirmar» (Editar e confirmar) cria o lançamento e
 *  apaga o agendado num só pacote. Nestes dois modos não há reembolso nem parcelas.
 *  O formulário recomeça de novo cada vez que a folha abre. */
export default function RegistoRapido({
  aberta,
  tipo,
  editandoId = null,
  preenchimento,
  agendada,
  aoFechar,
  aoVoltar,
  aoFicarFechada,
}: {
  aberta: boolean;
  tipo: TipoFolha;
  /** O registo a editar; sem ele a folha cria um novo. */
  editandoId?: Id | null;
  /** Valor e descrição que o link do registo (P4g) sugere. Só pré-preenche um registo NOVO: a
   *  pessoa confirma e toca em Registar; nada se grava sozinho. */
  preenchimento?: { valor?: Cents; descricao?: string };
  /** Um agendado vindo do sino (ver acima). Só conta ao abrir. */
  agendada?: PedidoAgendada | null;
  aoFechar: () => void;
  /** Dado só quando a folha veio do menu do «+»: mostra a seta que volta a esse menu (nunca na
   *  edição, no pedido de um ecrã ou no link do registo). Com alterações pergunta antes. */
  aoVoltar?: () => void;
  /** Corre quando o sistema acaba de fechar a folha (o menu só reabre depois disto). */
  aoFicarFechada?: () => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const { propsCampo, acessorio } = useAcessorioConcluir();
  const letraGrande = useLetraGrande();
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const estiloCampo = {
    ...alturaDoCampo,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: espaco.bloco,
    fontFamily: fonte.regular,
    fontSize: letra.titulo,
    backgroundColor: tema.superficie2,
    color: tema.texto,
    borderColor: tema.contorno,
  } as const;
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const despesas = useDespesasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  const caixa = useCaixa();
  // O que a folha é, fixado ao abrir: fechar muda as props (o menu volta ao «+», o `uiStore` limpa
  // o id) e o título não pode saltar durante a animação de saída.
  const [tipoAtual, setTipoAtual] = useState<TipoFolha>(tipo);
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(editandoId);
  // Fixado ao abrir, como o título: o agendado que a folha edita ou confirma.
  const [agendadaAtual, setAgendadaAtual] = useState<PedidoAgendada | null>(null);
  // O interruptor «Agendar e lembrar no dia» (só aparece com data futura num registo novo simples).
  const [agendar, setAgendar] = useState(false);
  // O porquê de se ter aberto a confirmar (ex.: o cartão já não existe); some ao tocar no botão.
  const [avisoInicial, setAvisoInicial] = useState<string | null>(null);
  // Fixado ao abrir, como o título: a seta não some a meio da animação de saída.
  const [comVoltar, setComVoltar] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState<Cents | null>(null);
  const [data, setData] = useState<IsoDate>(hojeIso());
  const [etiqueta, setEtiqueta] = useState("");
  const [conta, setConta] = useState("");
  const [reembolso, setReembolso] = useState(false);
  const [reembolsoDe, setReembolsoDe] = useState("");
  // Compra parcelada (P4e); recomeça em «À vista» de cada vez que a folha abre.
  const [parcelada, setParcelada] = useState(false);
  const [numParcelas, setNumParcelas] = useState(3);
  const [modoValor, setModoValor] = useState<"total" | "parcela">("total");
  // Débito direto: o cartão sugere (crédito liga) até a pessoa escolher; `null` = ainda não mexeu.
  const [debitoEscolhido, setDebitoEscolhido] = useState<boolean | null>(null);
  const [intermediador, setIntermediador] = useState("");
  // Veículo (P4f): o local, a dimensão (só o híbrido pergunta), como se informa o custo, os kWh ou
  // litros (texto, como se escrevem), o preço por unidade e a recarga da frota.
  const [local, setLocal] = useState("");
  const [dimensaoCarga, setDimensaoCarga] = useState<Dimensao>("eletrico");
  const [modoCusto, setModoCusto] = useState<ModoCusto>("total");
  const [kwh, setKwh] = useState("");
  const [litros, setLitros] = useState("");
  const [precoKwh, setPrecoKwh] = useState<Cents | null>(null);
  const [precoLitro, setPrecoLitro] = useState<Cents | null>(null);
  const [frota, setFrota] = useState(false);
  // O kWh ou litros preenche-se sozinho a partir do custo e do histórico do local, mas deixa de o
  // fazer assim que a pessoa toca no campo: o palpite nunca apaga o que ela escreveu.
  const [quantidadeTocada, setQuantidadeTocada] = useState(false);
  // O lado escolhido à mão numa edição, quando difere do que o registo é. Fica à parte de
  // `tipoAtual` porque é este que diz em que coleção o registo existe.
  const [ladoTrocado, setLadoTrocado] = useState<TipoRegisto | null>(null);
  // Como estava ao abrir, para saber se há alterações por perder.
  const [inicial, setInicial] = useState({
    descricao: "",
    valor: null as Cents | null,
    data: hojeIso(),
    etiqueta: "",
    conta: "",
    reembolso: false,
    reembolsoDe: "",
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração: um aviso que chega depois de a folha fechar (e talvez reabrir)
  // não pode fechar nem pintar a seguinte. As refs espelham o estado para os avisos tardios, que
  // leem o valor de agora e não o do render em que nasceram.
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);
  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  /** O veículo recomeça vazio a cada abertura e a cada troca entre abastecimento e despesa (a
   *  web também limpa o que só pertence a um dos dois). */
  function reporVeiculo() {
    setLocal("");
    setDimensaoCarga("eletrico");
    setModoCusto("total");
    setKwh("");
    setLitros("");
    setPrecoKwh(null);
    setPrecoLitro(null);
    setFrota(false);
    setQuantidadeTocada(false);
  }

  // Recomeça ao abrir ("ajustar estado durante o render", sem effect; como a folha da web).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setGeracao((g) => g + 1);
      setTipoAtual(agendada ? agendada.agendada.tipo : tipo);
      setEditandoAtual(editandoId);
      setAgendadaAtual(agendada ?? null);
      setAgendar(false);
      setAvisoInicial(agendada?.aviso ?? null);
      setComVoltar(aoVoltar !== undefined && editandoId === null && !agendada);
      const doRegisto =
        editandoId === null
          ? undefined
          : (tipo === "receita" ? receitas : despesas).find((i) => i.id === editandoId);
      // Um reembolso está guardado negativo; o campo mostra-o positivo, como o pediu ao criá-lo.
      const eraReembolso = doRegisto?.origem === "reemb";
      const campos = agendada
        ? {
            descricao: agendada.agendada.descricao,
            valor: agendada.agendada.valor as Cents | null,
            data: agendada.agendada.data,
            etiqueta: agendada.agendada.etiqueta,
            conta: agendada.agendada.conta,
            reembolso: false,
            reembolsoDe: "",
          }
        : doRegisto
          ? {
              descricao: doRegisto.descricao,
              valor: (eraReembolso ? Math.abs(doRegisto.valor) : doRegisto.valor) as Cents | null,
              data: doRegisto.data,
              etiqueta: "fonte" in doRegisto ? doRegisto.fonte : doRegisto.categoria,
              conta: ("fonte" in doRegisto ? doRegisto.conta : doRegisto.contaCartao) ?? "",
              reembolso: eraReembolso,
              reembolsoDe: ("reembolsoDeId" in doRegisto && doRegisto.reembolsoDeId) || "",
            }
          : {
              descricao: preenchimento?.descricao ?? "",
              valor: preenchimento?.valor ?? null,
              data: hojeIso(),
              etiqueta: "",
              conta: "",
              reembolso: false,
              reembolsoDe: "",
            };
      setInicial(campos);
      setDescricao(campos.descricao);
      setValor(campos.valor);
      setData(campos.data);
      setEtiqueta(campos.etiqueta);
      setConta(campos.conta);
      setReembolso(campos.reembolso);
      setReembolsoDe(campos.reembolsoDe);
      setLadoTrocado(null);
      setParcelada(false);
      setNumParcelas(3);
      setModoValor("total");
      setDebitoEscolhido(null);
      setIntermediador("");
      reporVeiculo();
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  // O lado que o formulário mostra e vai gravar; o `tipoAtual` é o do registo guardado.
  const lado = ladoTrocado ?? tipoAtual;
  const emEdicao = editandoAtual !== null;
  // Numa receita nova, a pílula Reembolso faz da folha o reembolso de sempre (uma despesa negativa):
  // as categorias, a gravação e a despesa de origem passam a ser as do lado da despesa.
  const reembolsoNaReceita = lado === "receita" && !emEdicao && !agendadaAtual;
  const reembolsoAtivo = reembolso && (lado === "despesa" || reembolsoNaReceita);
  const ladoEfetivo = reembolsoAtivo ? "despesa" : lado;
  const ehReceita = ladoEfetivo === "receita";
  const ehCarga = tipoAtual === "carga";
  const ehVeiculo = ehCarga || tipoAtual === "despesaVeiculo";
  const dimensao = dimensaoDoVeiculo(cfg.tipoVeiculo, dimensaoCarga);
  const eletrico = dimensao === "eletrico";
  const rotuloDescricao = ehCarga ? "Descrição (opcional)" : "Descrição";
  const simbolo = CURRENCY_SYMBOLS[cfg.currency];
  // No modo «preço por unidade» o campo grande pede o preço por kWh ou litro, não o custo total.
  const campoPorUnidade = ehCarga && modoCusto === "unidade";
  const valorDoCampo = campoPorUnidade ? (eletrico ? precoKwh : precoLitro) : valor;
  const quantidade = eletrico ? kwh : litros;
  const locaisPorUso = useMemo(
    () => ordenarLocaisPorUso(cfg.locaisCarregamento, veiculo.cargas),
    [cfg.locaisCarregamento, veiculo.cargas],
  );
  const opcoes = ehReceita ? cfg.fontesReceita : cfg.categoriasDespesa;
  const editando =
    editandoAtual === null
      ? undefined
      : (tipoAtual === "receita" ? receitas : despesas).find((i) => i.id === editandoAtual);
  const sujo =
    haMudancas(inicial, { descricao, valor, data, etiqueta, conta, reembolso, reembolsoDe }) ||
    parcelada ||
    lado !== tipoAtual ||
    local !== "" ||
    kwh !== "" ||
    litros !== "" ||
    precoKwh !== null ||
    precoLitro !== null ||
    frota;
  // O erro fala do que estava escrito ao tocar em Registar: mexer num campo apaga-o (ajustar estado
  // durante o render). A assinatura junta todos os campos da folha.
  const assinatura = JSON.stringify([
    descricao,
    valor,
    data,
    etiqueta,
    conta,
    reembolso,
    reembolsoDe,
    lado,
    tipoAtual,
    parcelada,
    numParcelas,
    modoValor,
    debitoEscolhido,
    intermediador,
    local,
    dimensaoCarga,
    modoCusto,
    kwh,
    litros,
    precoKwh,
    precoLitro,
    frota,
    agendar,
  ]);
  const [assinaturaDoErro, setAssinaturaDoErro] = useState("");
  if (erro !== null && assinatura !== assinaturaDoErro) setErro(null);
  // Um reembolso não se parcela (dinheiro que volta), e uma edição não cria parcelas.
  const podeParcelar = !emEdicao && !agendadaAtual && lado === "despesa" && !reembolso;
  const parceladaAtiva = podeParcelar && parcelada;
  // Agendar: só num registo novo simples (nem edição, nem veículo, nem parcelado, nem reembolso) e
  // com a data depois de hoje.
  const agendarVisivel =
    !emEdicao &&
    !agendadaAtual &&
    !ehVeiculo &&
    !parceladaAtiva &&
    !reembolsoAtivo &&
    data > hojeIso();
  const agendarAtivo = agendarVisivel && agendar;
  const debitoDireto = debitoEscolhido ?? debitoDiretoSugerido(conta, cfg.tipoCartao);
  // Esta compra passa o limite da categoria no mês em que vai contar (no crédito, o do vencimento)?
  const avisoDaCompra =
    ladoEfetivo === "despesa" &&
    !ehVeiculo &&
    !reembolsoAtivo &&
    !parceladaAtiva &&
    etiqueta !== "" &&
    data !== "" &&
    valor !== null
      ? avisoDeLimiteDaCompra(
          caixa,
          cfg.orcamentos,
          {
            id: editandoAtual ?? "compra-nova",
            data,
            valor,
            categoria: etiqueta,
            descricao,
            contaCartao: conta || undefined,
          },
          mesAtual(),
          hojeIso(),
        )
      : null;
  // As despesas que podem ter gerado este reembolso. Na edição o próprio registo fica de fora (a
  // web deixa-o aparecer como candidato a reembolsar-se a si mesmo).
  const candidatas = useMemo(
    () =>
      reembolsoAtivo
        ? candidatasDeReembolso(despesas, data, etiqueta).filter((d) => d.id !== editandoAtual)
        : [],
    [reembolsoAtivo, despesas, data, etiqueta, editandoAtual],
  );

  /** A seta do cabeçalho: com algo escrito ou escolhido pergunta antes de largar a folha. */
  function voltar() {
    // A gravar ou já guardado, não há nada a descartar: o registo seguiu.
    if (!aoVoltar || salvando || guardadoNoTelemovel) return;
    if (!sujo) {
      aoVoltar();
      return;
    }
    Alert.alert(adaptarAoIdioma("Descartar alterações?"), undefined, [
      { text: adaptarAoIdioma("Continuar a editar"), style: "cancel" },
      { text: adaptarAoIdioma("Descartar"), style: "destructive", onPress: aoVoltar },
    ]);
  }

  /** Refaz o palpite de kWh ou litros com o custo e o local de agora (ver `palpiteDeQuantidade`). */
  function palpitar(custo: Cents | null, localEscolhido: string) {
    const p = palpiteDeQuantidade(veiculo.cargas, localEscolhido, custo, dimensao, modoCusto);
    if (p === undefined) return;
    if (eletrico) setKwh(p);
    else setLitros(p);
  }

  function mudarValor(novo: Cents | null) {
    if (campoPorUnidade) {
      if (eletrico) setPrecoKwh(novo);
      else setPrecoLitro(novo);
      return;
    }
    setValor(novo);
    if (ehCarga && !quantidadeTocada) palpitar(novo, local);
  }

  function mudarLocal(novo: string) {
    setLocal(novo);
    // Outro local, outro preço: o palpite volta a valer.
    setQuantidadeTocada(false);
    palpitar(valor, novo);
  }

  /** Abastecimento ou despesa: o que só pertence a um dos dois recomeça vazio (como na web). */
  function escolherDoVeiculo(novo: "carga" | "despesaVeiculo") {
    if (novo === tipoAtual) return;
    setTipoAtual(novo);
    reporVeiculo();
    // As duas têm Descrição: a de uma não passa para a outra.
    setDescricao("");
    setErro(null);
  }

  function mudarQuantidade(texto: string) {
    setQuantidadeTocada(true);
    if (eletrico) setKwh(texto);
    else setLitros(texto);
  }

  async function registar() {
    // Um segundo toque enquanto o primeiro corre não pode criar outro registo.
    if (emCurso.current) return;
    if (!uid) {
      // Sem sessão não há conta onde gravar nem onde registar o erro (`erros_app` é da conta):
      // diz-se à pessoa, para o toque nunca parecer ignorado.
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    setErro(null);
    setAvisoInicial(null);
    const avisar = (mensagem: string) => {
      if (geracaoAtual.current === minha && mensagem === MSG_PENDENTE) {
        setGuardadoNoTelemovel(true);
        return;
      }
      mostrarToast(mensagem);
      if (geracaoAtual.current === minha) aoFechar();
    };
    const entrada = {
      tipo: ladoEfetivo === "receita" ? ("receita" as const) : ("despesa" as const),
      descricao,
      valor,
      data,
      etiqueta,
      conta,
      opcoes,
      contasCartoes: cfg.contasCartoes,
      reembolso: reembolsoAtivo,
      reembolsoDeId: reembolsoAtivo ? reembolsoDe : undefined,
    };
    let resultado: ResultadoRegisto;
    if (ehVeiculo) {
      resultado = ehCarga
        ? await registarCarga(
            uid,
            {
              dimensao,
              modo: modoCusto,
              valor: valorDoCampo,
              quantidade,
              data,
              local,
              conta,
              contasCartoes: cfg.contasCartoes,
              frota,
              nota: descricao,
            },
            avisar,
          )
        : await registarDespesaVeiculo(
            uid,
            { descricao, valor, data, conta, contasCartoes: cfg.contasCartoes },
            avisar,
          );
    } else if (agendadaAtual) {
      resultado =
        agendadaAtual.modo === "editar"
          ? await editarAgendada(uid, agendadaAtual.agendada, entrada, avisar)
          : await confirmarComEdicao(uid, agendadaAtual.agendada.id, entrada, avisar);
    } else if (parceladaAtiva) {
      resultado = await registarParcelada(
        uid,
        {
          descricao,
          valor,
          data,
          etiqueta,
          conta,
          opcoes,
          contasCartoes: cfg.contasCartoes,
          numParcelas,
          modo: modoValor,
          debitoDireto,
          intermediador,
        },
        avisar,
      );
    } else if (agendarAtivo) resultado = await agendarLancamento(uid, entrada, avisar);
    else if (!emEdicao) resultado = await registarLancamento(uid, entrada, avisar);
    // Apagado entretanto (por exemplo noutro aparelho): gravar criaria o registo outra vez.
    else if (!editando) resultado = { estado: "invalido", erro: MSG_JA_NAO_EXISTE };
    else if (lado !== tipoAtual) {
      resultado = await trocarLadoLancamento(uid, editando, entrada, despesas, avisar);
    } else resultado = await atualizarLancamento(uid, editando, entrada, avisar);
    if (geracaoAtual.current !== minha) return;
    // Pedido ou guardado: a folha fecha ou muda de ecrã, por isso fica «a gravar» até reabrir e um
    // toque a mais não cria outro registo. Só uma recusa deixa corrigir e repetir.
    if (resultado.estado === "invalido" || resultado.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setAssinaturaDoErro(assinatura);
      // A frase fica por cima do botão, no fim da folha: com o teclado aberto ficava tapada.
      Keyboard.dismiss();
      setErro(resultado.erro);
    } else {
      vibrarSucesso();
      if (resultado.estado === "guardado") setGuardadoNoTelemovel(true);
    }
  }

  // Categoria e Cartão lado a lado; sozinho, cada um ocupa a linha toda. Com letra muito grande
  // passam a coluna (os nomes não cabem em meia largura). A despesa do veículo não escolhe
  // categoria: é sempre «Veículo» (como na web).
  const categoriaEl = !ehVeiculo ? (
    <SeletorCategoria
      rotulo={ehReceita ? "Fonte" : "Categoria"}
      valor={etiqueta}
      opcoes={opcoes}
      aoMudar={setEtiqueta}
      aviso={
        ehReceita
          ? "Nenhuma fonte ainda. Crie em Definições."
          : "Nenhuma categoria ainda. Crie em Definições."
      }
    />
  ) : null;
  const cartaoEl =
    cfg.contasCartoes.length > 0 ? (
      <Seletor
        rotulo="Origem"
        valor={conta}
        opcoes={cfg.contasCartoes}
        aoMudar={setConta}
        rotuloOpcao={(c) => rotuloContaComTipo(cfg, c)}
      />
    ) : null;
  const categoriaCartaoEl =
    categoriaEl && cartaoEl && !letraGrande ? (
      <View testID="categoria-cartao" style={{ flexDirection: "row", gap: espaco.medio }}>
        {categoriaEl}
        {cartaoEl}
      </View>
    ) : categoriaEl || cartaoEl ? (
      <View testID="categoria-cartao" style={{ gap: espaco.medio }}>
        {categoriaEl ? <Fixo>{categoriaEl}</Fixo> : null}
        {cartaoEl ? <Fixo>{cartaoEl}</Fixo> : null}
      </View>
    ) : null;
  // Data e Categoria/Cartão formam um cartão com linhas finas entre as linhas (o padrão das listas
  // de Definições).
  const linhasDoCartao = [
    <SeletorData
      key="data"
      valor={data}
      aoMudar={setData}
      rotulo={parceladaAtiva ? "Data 1º pagamento" : undefined}
    />,
    ...(agendarVisivel
      ? [
          <LinhaInterruptor
            key="agendar"
            titulo="Agendar e lembrar no dia"
            ligado={agendar}
            aoAlternar={() => setAgendar((a) => !a)}
            desativado={salvando}
          />,
        ]
      : []),
    ...(categoriaCartaoEl ? [<View key="categoria-cartao">{categoriaCartaoEl}</View>] : []),
  ];

  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={
        agendadaAtual
          ? agendadaAtual.modo === "editar"
            ? "Editar agendado"
            : "Confirmar lançamento"
          : reembolsoAtivo
            ? emEdicao
              ? "Editar reembolso"
              : "Novo reembolso"
            : emEdicao
              ? "Editar lançamento"
              : TITULOS[tipoAtual]
      }
      tituloFixo
      refRolagem={rolagem}
      aoVoltar={comVoltar && !salvando && !guardadoNoTelemovel ? voltar : undefined}
      rotuloVoltar="Voltar ao menu"
      aoFicarFechada={aoFicarFechada}
      // `grande`: com a troca de lado, as ações extra (reembolso, parcelas) e a despesa de origem, o
      // formulário já não cabe em altura de conteúdo; a folha grande rola e o teclado não esconde campos.
      tamanho="grande"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
    >
      {guardadoNoTelemovel ? (
        <View style={{ gap: espaco.margem, paddingVertical: espaco.secao, alignItems: "center" }}>
          <CloudUpload size={icones.grande} color={tema.destaqueTexto} />
          <Texto
            accessibilityRole="alert"
            style={{
              color: tema.texto,
              fontSize: letra.titulo,
              fontWeight: peso.medio,
              textAlign: "center",
            }}
          >
            {MSG_PENDENTE}
          </Texto>
          <View style={{ alignSelf: "stretch" }}>
            <Botao variante="primario" tamanho="grande" aoTocar={aoFechar}>
              Concluir
            </Botao>
          </View>
        </View>
      ) : (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre do formulário
        // fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.secao, paddingBottom: espaco.margem }}
        >
          {ehVeiculo || (emEdicao && editando) ? (
            <View style={{ gap: espaco.bloco }}>
              {ehVeiculo ? (
                <Segmentado
                  rotulo="Lançamento do veículo"
                  opcoes={[
                    {
                      valor: "carga",
                      rotulo:
                        cfg.tipoVeiculo === "eletrico"
                          ? "Carregamento"
                          : rotuloAbastecimento(cfg.tipoVeiculo),
                    },
                    { valor: "despesaVeiculo", rotulo: "Despesa" },
                  ]}
                  valor={ehCarga ? "carga" : "despesaVeiculo"}
                  aoMudar={escolherDoVeiculo}
                />
              ) : null}
              {ehCarga ? (
                <Fixo>
                  <Seletor
                    rotulo="Local"
                    valor={local}
                    opcoes={locaisPorUso}
                    aoMudar={mudarLocal}
                    aviso="Sem locais. Adicione um em Veículo"
                  />
                </Fixo>
              ) : null}
              {/* Só um veículo híbrido pergunta: elétrico e combustão têm uma só dimensão. */}
              {ehCarga && cfg.tipoVeiculo === "hibrido" ? (
                <Segmentado
                  rotulo="Elétrico ou combustível"
                  opcoes={DIMENSOES}
                  valor={dimensaoCarga}
                  aoMudar={setDimensaoCarga}
                />
              ) : null}
              {ehCarga ? (
                <Segmentado
                  rotulo="Como informar o custo"
                  estilo="pilulas"
                  opcoes={[
                    { valor: "total", rotulo: "Custo total" },
                    { valor: "unidade", rotulo: `${simbolo}/${eletrico ? "kWh" : "litro"}` },
                  ]}
                  valor={modoCusto}
                  aoMudar={setModoCusto}
                />
              ) : null}
              {/* Classificar mal receita ou despesa é o engano mais comum: na edição dá para trocar. */}
              {emEdicao && editando ? (
                <Segmentado
                  rotulo="Receita ou despesa"
                  opcoes={LADOS}
                  valor={lado === "receita" ? "receita" : "despesa"}
                  aoMudar={(novo) => {
                    if (novo === lado) return;
                    setLadoTrocado(novo === tipoAtual ? null : novo);
                    // Fonte de receita e categoria de despesa são listas diferentes: a escolha
                    // antiga não se traduz.
                    setEtiqueta("");
                  }}
                />
              ) : null}
            </View>
          ) : null}
          {/* Bloco 1: o valor e a descrição. */}
          <View style={{ gap: espaco.medio }}>
            <CampoValorDestaque
              rotulo={
                parceladaAtiva
                  ? modoValor === "parcela"
                    ? "Valor da parcela"
                    : "Valor total"
                  : campoPorUnidade
                    ? `Preço por ${eletrico ? "kWh" : "litro"} (${simbolo})`
                    : undefined
              }
              valor={valorDoCampo}
              aoMudar={mudarValor}
              // Um reembolso pela receita fica verde: é dinheiro a entrar.
              tom={lado === "receita" ? "receita" : undefined}
              disabled={salvando}
            />
            {ehCarga ? (
              <LinhaInterruptor
                titulo="Recarga da frota"
                ligado={frota}
                aoAlternar={() => setFrota((f) => !f)}
                desativado={salvando}
              />
            ) : null}
            {ehCarga ? (
              <View style={{ gap: espaco.rotulo }}>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  {eletrico ? "kWh" : "Litros"}
                </Texto>
                <TextInput
                  accessibilityLabel={eletrico ? "kWh" : "Litros"}
                  value={quantidade}
                  onChangeText={mudarQuantidade}
                  editable={!salvando}
                  {...propsCampo}
                  keyboardType="decimal-pad"
                  placeholderTextColor={tema.textoSuave}
                  style={estiloCampo}
                />
                {acessorio}
              </View>
            ) : null}
            <View style={{ gap: espaco.rotulo }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                {rotuloDescricao}
              </Texto>
              <TextInput
                accessibilityLabel={adaptarAoIdioma(rotuloDescricao)}
                value={descricao}
                onChangeText={setDescricao}
                editable={!salvando}
                maxLength={120}
                returnKeyType="done"
                placeholderTextColor={tema.textoSuave}
                style={estiloCampo}
              />
            </View>
          </View>
          {/* Bloco 2: data, categoria e cartão num só cartão. */}
          <View
            style={{
              borderWidth: 1,
              borderColor: tema.contorno,
              borderRadius: raio.cartao,
              paddingHorizontal: espaco.medio,
            }}
          >
            {linhasDoCartao.map((linha, i) => (
              <View
                key={linha.key}
                style={{
                  paddingVertical: espaco.bloco,
                  ...(i === 0 ? null : { borderTopWidth: 1, borderTopColor: tema.separador }),
                }}
              >
                {linha}
              </View>
            ))}
          </View>
          {/* Reembolso e compra parcelada: duas pílulas fixas, sempre no mesmo sítio. Ativa fica
              realçada; a que não se pode usar fica esbatida em vez de desaparecer. */}
          {!agendadaAtual && (lado === "despesa" || reembolsoNaReceita) ? (
            <View style={{ gap: espaco.bloco }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
                <Botao
                  tamanho="pequeno"
                  variante={reembolsoAtivo ? "secundario" : "neutro"}
                  selecionado={reembolsoAtivo}
                  desativado={parceladaAtiva}
                  aoTocar={() => {
                    const novo = !reembolso;
                    setReembolso(novo);
                    if (lado === "receita") {
                      // Fonte e categoria são listas diferentes: a escolha antiga não se traduz.
                      setEtiqueta("");
                      setConta("");
                      setReembolsoDe("");
                      return;
                    }
                    // Um reembolso não herda o cartão que pagou a conta original: o dinheiro
                    // costuma voltar para a conta ou em numerário (como na web).
                    if (novo) {
                      setConta("");
                      setParcelada(false);
                    } else setReembolsoDe("");
                  }}
                >
                  Reembolso
                </Botao>
                {!emEdicao && lado === "despesa" ? (
                  <Botao
                    tamanho="pequeno"
                    variante={parceladaAtiva ? "secundario" : "neutro"}
                    selecionado={parceladaAtiva}
                    desativado={!podeParcelar}
                    aoTocar={() => setParcelada(!parcelada)}
                  >
                    Parcelar
                  </Botao>
                ) : null}
              </View>
              {reembolsoAtivo ? (
                <Fixo>
                  <Seletor
                    rotulo="Despesa de origem (opcional)"
                    valor={reembolsoDe}
                    opcoes={candidatas.map((d) => d.id)}
                    aoMudar={setReembolsoDe}
                    rotuloOpcao={(id) => {
                      const d = despesas.find((x) => x.id === id);
                      if (!d) return "Despesa que já não existe";
                      return `${d.descricao} · ${formatMoney(d.valor, cfg.currency)} · ${d.data.slice(8, 10)}/${d.data.slice(5, 7)}`;
                    }}
                    rotuloVazio="Sem despesa de origem"
                    aviso="Nenhuma despesa nos últimos 30 dias para associar."
                  />
                </Fixo>
              ) : null}
              {parceladaAtiva ? (
                <View style={{ gap: espaco.margem }}>
                  {/* Sem rótulo à vista: as duas opções já dizem o que escolhem. */}
                  <Segmentado
                    rotulo="Como sabe o valor"
                    estilo="pilulas"
                    opcoes={MODOS_VALOR}
                    valor={modoValor}
                    aoMudar={setModoValor}
                  />
                  <View style={{ gap: espaco.rotulo }}>
                    <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                      Nº de parcelas
                    </Texto>
                    <Segmentado
                      rotulo="Nº de parcelas"
                      estilo="pilulas"
                      opcoes={BOTOES_PARCELAS}
                      valor={ATALHOS_PARCELAS.includes(numParcelas) ? String(numParcelas) : ""}
                      aoMudar={(n) => setNumParcelas(Number(n))}
                    />
                  </View>
                  {/* Vazio enquanto um botão estiver aceso: um só número manda (como na web). */}
                  <Fixo>
                    <Seletor
                      rotulo="Outro número de parcelas"
                      valor={ATALHOS_PARCELAS.includes(numParcelas) ? "" : String(numParcelas)}
                      opcoes={OUTROS_NUMEROS_DE_PARCELAS.map(String)}
                      aoMudar={(n) => setNumParcelas(Number(n))}
                      rotuloOpcao={rotuloParcelas}
                    />
                  </Fixo>
                  <View style={{ gap: espaco.rotulo }}>
                    <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                      Débito direto: entra na fatura do cartão
                    </Texto>
                    <Segmentado
                      rotulo="Débito direto"
                      estilo="pilulas"
                      opcoes={SIM_NAO}
                      valor={debitoDireto ? "sim" : "nao"}
                      aoMudar={(v) => setDebitoEscolhido(v === "sim")}
                    />
                  </View>
                  <Fixo>
                    <Seletor
                      rotulo="Intermediador (opcional)"
                      valor={intermediador}
                      opcoes={cfg.intermediadoresParcelamento}
                      aoMudar={setIntermediador}
                      rotuloVazio="Sem intermediador"
                      aviso="Nenhum intermediador guardado."
                    />
                  </Fixo>
                </View>
              ) : null}
            </View>
          ) : null}
          {avisoDaCompra ? (
            <Texto
              literal
              accessibilityLiveRegion="polite"
              style={{ color: tema.amarelo, fontSize: letra.corpo, textAlign: "center" }}
            >
              {adaptarAoIdioma(textoDoAvisoDaCompra(avisoDaCompra, cfg.currency))}
            </Texto>
          ) : null}
          {erro !== null || avisoInicial !== null ? (
            <Texto
              accessibilityRole="alert"
              // Num formulário mais alto que a folha a frase nasce fora da vista: vai-se até ela.
              onLayout={erro === null ? undefined : () => rolagem.current?.scrollToEnd()}
              style={{
                color: tema.vermelho,
                fontSize: letra.corpo,
                textAlign: "center",
              }}
            >
              {erro ?? avisoInicial}
            </Texto>
          ) : null}
          <Botao
            variante="primario"
            tamanho="grande"
            carregando={salvando}
            // Numa edição, sem nada mudado não há o que guardar.
            desativado={(emEdicao || agendadaAtual?.modo === "editar") && !sujo}
            aoTocar={() => void registar()}
          >
            {agendadaAtual
              ? agendadaAtual.modo === "editar"
                ? "Guardar alterações"
                : "Confirmar"
              : emEdicao
                ? "Guardar alterações"
                : agendarAtivo
                  ? "Agendar"
                  : "Registar"}
          </Botao>
        </Pressable>
      )}
    </BottomSheet>
  );
}
