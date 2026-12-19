// Cartões (P5a leitura, P5d escrita das faturas): porte da lista «Cartões e contas» e da folha de cada
// conta de `pages/Cartoes.tsx`. Por mês: o que falta pagar de cada cartão de crédito (com o fecho e
// o vencimento) e o saldo de hoje de cada conta de débito. Os números vêm de `linhasDosCartoes`
// (só junta `calcularFatura`, `resumosDasContas` e `pagamentosDaFatura`, como a página).
// Na folha do crédito: Pagar (total ou em parte), Ajustar valor, Reabrir e, em cada pagamento,
// apagar; na do débito: Ajustar saldo. Pagar, apagar e reabrir só com rede, em UMA escrita direta,
// e só depois de conferir que a fatura é a que se via (`registo/registarFaturas.ts`); o valor manual
// e o saldo são um valor absoluto e vão pela caixa de saída. O detalhe da conta é um ecrã sobreposto
// (`EcraSobreposto`, não uma folha nativa): Pagar, Ajustar valor e Ajustar saldo são passos no mesmo
// ecrã, e Reabrir e Apagar perguntam por cima dele, sem o fechar antes. Por baixo da lista, as abas Transações e Parcelas e, no fim,
// as transferências entre contas (P5e): criar, editar e apagar, também a partir do detalhe do extrato.
import { useCallback, useMemo, useRef, useState } from "react";
import { LayoutAnimation, View } from "react-native";
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  Landmark,
  Pencil,
  Upload,
  X,
} from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCartoesVistaStore } from "@partilhado/stores/cartoesVistaStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Cents, Currency, PagamentoFatura, YearMonth } from "@partilhado/types";
import type { DadosContas } from "@partilhado/utils/cartoes-e-parcelas/contas";
import { ciclosDaFatura, montarDadosFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import {
  debitoDaMesmaInstituicao,
  nomeAtualDoMetodo,
} from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import {
  linhasDosCartoes,
  type LinhaCartao,
} from "@partilhado/utils/cartoes-e-parcelas/quadroCartoes";
import { MSG_PENDENTE, mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual, rotuloMes, somarMeses } from "@partilhado/utils/lancamentos/calculos";
import AvisoDados from "../componentes/AvisoDados";
import { estiloVidro, numeros, useReduzirMovimento } from "../componentes/base";
import Botao from "../componentes/Botao";
import FolhaContasCartoes from "./definicoes/FolhaContasCartoes";
import TituloGrupo from "../componentes/TituloGrupo";
import PainelFlutuante from "../componentes/PainelFlutuante";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import EstadoVazio from "../componentes/EstadoVazio";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import { ValorGrande } from "../componentes/QuadroResumo";
import Pagina from "../componentes/Pagina";
import { alvo, altura, espaco, letra, peso, raio, useTema, type Tema, icones } from "../tema";
import { useLetraGrande } from "../componentes/useLetraGrande";
import { irPara } from "../navegacao/irPara";
import { excluirTransferencia } from "../registo/acoesCartoes";
import { excluirContaOuCartao } from "../registo/acoesContas";
import { agruparContasECartoes } from "../registo/agruparContas";
import {
  guardarDebitoAutomatico,
  naoFoiDebitado,
  passarSaldoParaMes,
  primeiroMesDoDebito,
} from "../registo/acoesContagem";
import LinhaInterruptor from "../componentes/LinhaInterruptor";
import Seletor from "../componentes/Seletor";
import { textoDaPassagem } from "./contagem";
import { MSG_SEM_SESSAO } from "../registo/registarLancamento";
import {
  ajustarSaldo,
  corrigirPagamento,
  definirValorManual,
  MSG_SEM_RESPOSTA,
  pagarFaturaNativa,
  registarFalha,
  removerPagamento,
  reabrir,
  type FaturaVista,
  type ResultadoFatura,
} from "../registo/registarFaturas";
import CabecalhoSecao from "./CabecalhoSecao";
import FolhaTransferencia from "./FolhaTransferencia";
import {
  CorpoCorrigirPagamento,
  CorpoPagarFatura,
  CorpoPassarSaldo,
  CorpoSaldo,
  CorpoValorManual,
  type DadosDoPagamento,
  type DadosDoValorManual,
} from "./FolhasDeFatura";
import SecaoParcelas from "./SecaoParcelas";
import SecaoTransferencias from "./SecaoTransferencias";
import CartaoDestaque, { contarParcelasAtivasDoCartao } from "./cartoes/CartaoDestaque";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

type Aba = "transacoes" | "parcelas";
/** O formulário que a folha da conta mostra no lugar do resumo, ou nenhum. */
type PassoConta = "pagar" | "manual" | "saldo" | "corrigir" | "passar" | null;

/** «dd/mm» de uma data ISO. Um pagamento do formato antigo pode vir sem data: fica vazio (a web
 *  desenha só «/» nesse caso; aqui não se desenha lixo). */
const ddmm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");

/** «dd/mm · de onde saiu», sem separadores a mais quando falta uma das partes. */
const textoDoPagamento = (data: string, de: string) => [ddmm(data), de].filter(Boolean).join(" · ");

/** O selo Pago, Parcial ou A pagar (verde só no pago; neutro nos outros para manter calma visual). */
function Selo({ texto, pago, tema }: { texto: string; pago: boolean; tema: Tema }) {
  return (
    <View
      accessible
      accessibilityLabel={`Estado da fatura: ${texto}`}
      style={{
        paddingHorizontal: espaco.selo,
        paddingVertical: espaco.pequeno,
        borderRadius: raio.capsula,
        backgroundColor: pago ? tema.suaveVerde : tema.superficie2,
      }}
    >
      <Texto
        style={{
          fontSize: letra.micro,
          fontWeight: peso.forte,
          color: pago ? tema.verde : tema.textoSuave,
        }}
      >
        {texto}
      </Texto>
    </View>
  );
}

function LinhaDaLista({
  linha,
  moeda,
  discreto,
  primeira,
  aoAbrir,
}: {
  linha: LinhaCartao;
  moeda: Currency;
  discreto: boolean;
  primeira: boolean;
  aoAbrir: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const credito = linha.tipo === "credit";
  const sub = credito
    ? `${linha.listaNaSeguinte ? "Próxima fatura" : "Fatura"}${linha.diaFecho ? ` · fecha dia ${linha.diaFecho}` : ""}${linha.diaVencimento ? ` · vence dia ${linha.diaVencimento}` : ""}`
    : null;
  const valor = discreto ? VALOR_DISCRETO : formatMoney(linha.valor, moeda);
  const estado = linha.estadoNaLista === "Pago" ? "pago" : "a pagar";
  const Icone = credito ? CreditCard : Landmark;
  return (
    <Toque
      resposta="fundo"
      onPress={aoAbrir}
      accessibilityRole="button"
      accessibilityLabel={`${linha.nome}, ${sub ? `${sub}, ` : ""}${discreto ? "valor oculto" : valor}${credito ? `, ${estado}` : ""}`}
      style={{
        minHeight: altura.linhaLista,
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.bloco,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: icones.quadrado,
          height: icones.quadrado,
          borderRadius: raio.pequeno,
          backgroundColor: tema.superficie2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icone size={icones.pequeno} color={tema.textoSuave} />
      </View>
      {/* Com letra muito grande o nome e o valor não cabem lado a lado: o valor passa para baixo.
          É a mesma árvore nos dois casos; só muda o estilo do contentor. */}
      <View
        style={
          letraGrande
            ? { flex: 1, gap: espaco.medio }
            : { flex: 1, flexDirection: "row", alignItems: "center", gap: espaco.bloco }
        }
      >
        <View style={{ flex: letraGrande ? undefined : 1, gap: espaco.fino }}>
          <Texto
            literal
            numberOfLines={letraGrande ? undefined : 1}
            style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
          >
            {linha.nome}
          </Texto>
          {sub && (
            <Texto
              literal
              numberOfLines={letraGrande ? undefined : 1}
              style={{ color: tema.textoSuave, fontSize: letra.rotulo }}
            >
              {sub}
            </Texto>
          )}
        </View>
        <View style={{ alignItems: letraGrande ? "flex-start" : "flex-end", gap: espaco.fino }}>
          <Texto
            literal
            numberOfLines={letraGrande ? undefined : 1}
            style={{
              // O vermelho é só do saldo negativo de uma conta de débito.
              color: !credito && linha.saldoAtual < 0 ? tema.vermelho : tema.texto,
              fontSize: letra.titulo,
              fontWeight: peso.medio,
              ...numeros,
            }}
          >
            {valor}
          </Texto>
          {credito && (
            <Texto style={{ color: tema.textoSuave, fontSize: letra.micro }}>{estado}</Texto>
          )}
        </View>
      </View>
    </Toque>
  );
}

export default function EcraCartoes({
  recuo = 0,
}: {
  recuo?: number;
  /** Mantido na assinatura por compatibilidade com links legados; Transações agora vivem no Extrato. */
  abaInicial?: Aba;
  pedidoDeAba?: string;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const cfg = useCfgStore((s) => s.cfg);
  const cfgCarregada = useCfgStore((s) => s.carregado);
  const moeda = cfg.currency;
  const discreto = cfg.modoDiscreto;
  const despesas = useDespesasStore((s) => s.itens);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  // As faturas e o saldo saem destes seis domínios: se um não sincroniza, os números podem estar
  // curtos e o aviso diz-o (em vez de os deixar passar por certos).
  const erroValores = [
    useDespesasStore((s) => s.erro),
    useDespesasFixasStore((s) => s.erro),
    useParcelasStore((s) => s.erro),
    useVeiculoStore((s) => s.erro),
    useReceitasStore((s) => s.erro),
    useTransferenciasStore((s) => s.erro),
  ].some(Boolean);
  const mes = useMesVisivelStore((s) => s.mes);
  const hoje = hojeIso();
  const escondidas = useCartoesVistaStore((s) => s.contasEscondidas);
  const alternarContas = useCartoesVistaStore((s) => s.alternarContas);

  // A conta aberta guarda-se à parte do estado da folha: ao fechar, o conteúdo fica até ela sair.
  const [contaAberta, setContaAberta] = useState<string | null>(null);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [abriuDiretoNoPasso, setAbriuDiretoNoPasso] = useState(false);
  const [focoParcelas, setFocoParcelas] = useState(false);
  const aoMudarFocoParcelas = useCallback(
    (emFoco: boolean) => {
      if (!reduzir && typeof LayoutAnimation?.configureNext === "function") {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setFocoParcelas(emFoco);
    },
    [reduzir],
  );
  const emFoco = focoParcelas;

  // ---- escrita (P5d) ----
  const uid = useAuthStore((s) => s.sessao?.uid);
  // Cada folha guarda os dados do que abriu à parte do estado «aberta»: ao fechar, o conteúdo fica
  // até ela sair.
  const [pagar, setPagar] = useState<DadosDoPagamento | null>(null);
  const [manual, setManual] = useState<
    (DadosDoValorManual & { cartao: string; mes: string }) | null
  >(null);
  const [saldo, setSaldo] = useState<{ id: string; titulo: string } | null>(null);
  // O formulário que a folha da conta mostra no lugar do resumo (passo com seta de voltar), ou nenhum.
  // Pagar, ajustar o valor e ajustar o saldo não fecham a folha da conta para abrir outra por baixo.
  const [passo, setPassoEstado] = useState<PassoConta>(null);
  const passoAtual = useRef<PassoConta>(null);
  const mudarPasso = (novo: PassoConta) => {
    passoAtual.current = novo;
    setPassoEstado(novo);
  };
  const [corrigir, setCorrigir] = useState<{ vista: FaturaVista; p: PagamentoFatura } | null>(null);
  const [contasAberta, setContasAberta] = useState(false);
  // Um só pedido de escrita de cada vez, em todo o ecrã: os botões ficam desligados até haver
  // resposta (também depois de «sem resposta do servidor», até a escrita pendente se resolver).
  const [emCurso, setEmCurso] = useState(false);
  const emCursoRef = useRef(false);
  // ---- transferências (P5e) ----
  const [tfAberta, setTfAberta] = useState(false);
  const [tfId, setTfId] = useState<string | null>(null);
  const abrirTransferencia = (id: string | null) => {
    setTfId(id);
    setTfAberta(true);
  };

  const linhas = useMemo(() => {
    const dados = montarDadosFatura({
      despesas,
      despesasFixas,
      transferencias,
      parcelas,
      veiculo,
      receitas,
    });
    const dadosContas: DadosContas = {
      receitas,
      despesasCorrentes: despesas,
      despesasFixas,
      despesasFixasVeiculo: veiculo.despesasFixas,
      transferencias,
      cargas: veiculo.cargas,
      despesasVeiculo: veiculo.despesas,
      parcelas,
    };
    return linhasDosCartoes({ cfg, dados, dadosContas, mes, hoje });
  }, [cfg, despesas, despesasFixas, transferencias, receitas, parcelas, veiculo, mes, hoje]);

  const parcelasPorCartao = useMemo(() => {
    const contagem: Record<string, number> = {};
    for (const l of linhas) {
      if (l.tipo !== "credit") continue;
      contagem[l.id] = contarParcelasAtivasDoCartao(parcelas, l.id, (id) =>
        nomeAtualDoMetodo(cfg, id),
      );
    }
    return contagem;
  }, [linhas, parcelas, cfg]);

  const atual = linhas.find((l) => l.id === contaAberta) ?? null;
  // A última conta vista: se for apagada, o ecrã fecha-se (sem a conta) a mostrar ainda o que tinha.
  const [ultima, setUltima] = useState<LinhaCartao | null>(null);
  if (atual && atual !== ultima) setUltima(atual);
  const aberta = atual ?? ultima;
  const dinheiro = (c: number) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));

  const linhaDetalhe = (rotulo: string, valor: string, primeira = false) => (
    <View
      key={rotulo}
      accessible
      accessibilityLabel={`${rotulo}: ${valor === VALOR_DISCRETO ? "valor oculto" : valor}`}
      style={{
        minHeight: alvo,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: espaco.bloco,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <Texto style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Texto>
      <Texto
        literal
        style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio, ...numeros }}
      >
        {valor}
      </Texto>
    </View>
  );

  const fatura = aberta?.fatura ?? null;
  const credito = aberta?.tipo === "credit";
  // O número grande do cartão: a fatura do mês (crédito) ou o saldo de hoje (débito).
  const tituloDoValor = credito ? `Fatura de ${rotuloMes(mes)}` : "Saldo atual";
  const valorDoCartao = dinheiro(credito ? (fatura?.devido ?? 0) : (aberta?.saldoAtual ?? 0));
  const paga = aberta?.estado === "Pago";
  const letraGrande = useLetraGrande();
  // Os blocos do quadro da fatura: o 1.º só tem a folga, os seguintes levam um fio por cima.
  const blocoDaFatura = {
    paddingVertical: espaco.bloco,
    borderTopWidth: 1,
    borderTopColor: tema.separador,
  } as const;
  const botaoDaFatura = letraGrande
    ? ({ alignSelf: "stretch" } as const)
    : ({ flex: 1, alignSelf: "center" } as const);

  /** Fecha a folha da conta depois de gravar um formulário, se ele ainda é o que está à vista (a
   *  resposta pode chegar quando a pessoa já fechou a folha e abriu outra). */
  const fecharPasso = (qual: Exclude<PassoConta, null>) => {
    if (passoAtual.current === qual) setFolhaAberta(false);
  };

  /** A fatura como a folha a mostra, para a escrita conferir que não mudou. */
  const vistaDe = (l: LinhaCartao): FaturaVista | null =>
    l.fatura
      ? { cartao: l.id, mes: l.fatura.mes, devido: l.fatura.devido, pagamentos: l.pagamentos }
      : null;

  /** Corre UM pedido de escrita, diz o que correu mal e mantém os botões desligados enquanto
   *  houver resposta por chegar. Devolve `null` se já havia outro pedido a correr. */
  async function correr(pedido: () => Promise<ResultadoFatura>): Promise<ResultadoFatura | null> {
    if (emCursoRef.current) return null;
    emCursoRef.current = true;
    setEmCurso(true);
    const libertar = () => {
      emCursoRef.current = false;
      setEmCurso(false);
    };
    let r: ResultadoFatura;
    try {
      r = await pedido();
    } catch (e) {
      // Dados estranhos podem fazer o cálculo lançar: sem isto os botões ficavam presos.
      if (uid) registarFalha(uid, e);
      libertar();
      mostrarToast(mensagemDeErroDados(e, "Não foi possível concluir. Tente de novo."));
      return null;
    }
    if (r.estado === "semResposta") {
      mostrarToast(MSG_SEM_RESPOSTA);
      void r.fim.then(libertar);
      return r;
    }
    libertar();
    if (r.estado === "recusado") mostrarToast(r.erro);
    else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
    return r;
  }

  /** Fecha a folha depois de um pedido aceite (ou, sem resposta, quando a resposta chegar). */
  function fecharQuando(r: ResultadoFatura | null, fechar: () => void) {
    if (r === null) return;
    if (r.estado === "feito" || r.estado === "guardado") fechar();
    else if (r.estado === "semResposta") void r.fim.then((ok) => ok && fechar());
  }

  const aoPagar = (l: LinhaCartao) => {
    const vista = vistaDe(l);
    if (!vista || !l.fatura) return;
    const contasDebito = cfg.contasCartoes.filter((c) => cfg.tipoCartao[c] !== "credit");
    setPagar({
      vista,
      titulo: "Pagar fatura",
      subtitulo: `${l.nome} · ${rotuloMes(vista.mes)}`,
      pago: l.fatura?.pago ?? 0,
      restante: l.fatura?.restante ?? 0,
      contasDebito,
      valorInicial: l.fatura?.restante ?? 0,
      // O débito do MESMO banco do cartão, quando existir; senão a primeira conta de débito.
      deInicial: debitoDaMesmaInstituicao(cfg, l.id) ?? contasDebito[0] ?? "",
      dataInicial: hojeIso(),
    });
    mudarPasso("pagar");
  };

  async function submeterPagamento(
    valor: Cents | null,
    de: string,
    data: string,
    juros: Cents | null,
  ) {
    if (!pagar) return;
    if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
    const vista = pagar.vista;
    fecharQuando(
      await correr(() =>
        pagarFaturaNativa(uid, { vista, valor, de, data, ...(juros ? { juros } : {}) }),
      ),
      () => fecharPasso("pagar"),
    );
  }

  const aoApagarPagamento = (l: LinhaCartao, p: PagamentoFatura) => {
    const vista = vistaDe(l);
    if (!vista) return;
    void (async () => {
      if (!(await confirmarAcao(adaptarAoIdioma("Apagar este pagamento?")))) return;
      if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
      await correr(() => removerPagamento(uid, vista, p));
    })();
  };

  const aoCorrigirPagamento = (l: LinhaCartao, p: PagamentoFatura) => {
    const vista = vistaDe(l);
    if (!vista) return;
    setCorrigir({ vista, p });
    mudarPasso("corrigir");
  };

  async function submeterCorrecao(novo: { data: string; valor: Cents | null }) {
    if (!corrigir) return;
    if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
    const { vista, p } = corrigir;
    fecharQuando(await correr(() => corrigirPagamento(uid, vista, p.id, novo)), () =>
      fecharPasso("corrigir"),
    );
  }

  async function submeterPassagem(destino: YearMonth, valor: Cents | null) {
    const f = aberta?.fatura;
    if (!aberta || !f) return;
    if (valor === null || valor <= 0 || valor > f.restante) {
      return void mostrarToast("Valor inválido.");
    }
    // O que já tinha passado para esse mês soma-se: grava-se o total que lá está.
    const jaPassado = f.transferido?.find((t) => t.mes === destino)?.valor ?? 0;
    if (await passarSaldoParaMes(aberta.id, f.mes, destino, jaPassado + valor)) {
      fecharPasso("passar");
    }
  }

  const aoReabrir = (l: LinhaCartao) => {
    const vista = vistaDe(l);
    if (!vista) return;
    void (async () => {
      const sim = await confirmarAcao(
        adaptarAoIdioma(
          `Reabrir a fatura de ${rotuloMes(vista.mes)}? Apaga ${vista.pagamentos.length} pagamento(s).`,
        ),
        { verbo: "Reabrir", perigo: true },
      );
      if (!sim) return;
      if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
      await correr(() => reabrir(uid, vista));
    })();
  };

  const aoAjustarValor = (l: LinhaCartao) => {
    const f = l.fatura;
    if (!f) return;
    setManual({
      cartao: l.id,
      mes: f.mes,
      titulo: `Fatura · ${l.nome} · ${rotuloMes(f.mes)}`,
      devidoAutomatico: f.devidoAutomatico,
      valorInicial: f.overrideManual,
    });
    mudarPasso("manual");
  };

  async function submeterManual(valor: Cents | null) {
    if (!manual) return;
    if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
    const { cartao, mes: mesDaFatura } = manual;
    fecharQuando(await correr(() => definirValorManual(uid, cartao, mesDaFatura, valor)), () =>
      fecharPasso("manual"),
    );
  }

  const aoAjustarSaldo = (l: LinhaCartao) => {
    setSaldo({ id: l.id, titulo: `Saldo · ${l.nome}` });
    mudarPasso("saldo");
  };

  async function submeterSaldo(alvoSaldo: Cents | null) {
    if (!saldo) return;
    if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
    // Os números de agora (o último desenho, que acompanha a conta): o que a folha mostra em
    // «Calculado agora» é a base da conta.
    const l = linhas.find((x) => x.id === saldo.id);
    if (!l) return void mostrarToast("Esta conta já não existe.");
    const inicial = cfg.saldosIniciais?.[l.id] ?? 0;
    fecharQuando(await correr(() => ajustarSaldo(uid, l, inicial, alvoSaldo)), () =>
      fecharPasso("saldo"),
    );
  }
  const linhaDoSaldo = saldo ? linhas.find((x) => x.id === saldo.id) : undefined;
  // O passo à vista dentro da folha da conta: o título dele e o formulário (nulo se faltam os dados).
  const passoPagar = passo === "pagar" && pagar ? pagar : null;
  const passoManual = passo === "manual" && manual ? manual : null;
  const passoSaldo = passo === "saldo" && saldo ? saldo : null;
  const passoCorrigir = passo === "corrigir" ? corrigir : null;
  const passoPassar = passo === "passar" && aberta?.fatura ? aberta.fatura : null;
  const tituloDoPasso =
    passoPagar?.titulo ??
    passoManual?.titulo ??
    passoSaldo?.titulo ??
    (passoCorrigir ? "Corrigir pagamento" : passoPassar ? "Passar saldo" : null);
  const debitoDaFatura = aberta ? cfg.debitoAutomaticoFatura?.[aberta.id] : undefined;
  const contasDeDebito = cfg.contasCartoes.filter((c) => cfg.tipoCartao[c] !== "credit");
  const contaDoDebito = aberta
    ? (debitoDaFatura?.de ?? debitoDaMesmaInstituicao(cfg, aberta.id) ?? contasDeDebito[0] ?? "")
    : "";
  const semContas = cfgCarregada && cfg.contasCartoes.length === 0;
  // A lista em dois grupos, com a ordem das contas dentro de cada um; um grupo vazio não aparece.
  const gruposDaLista = (() => {
    const g = agruparContasECartoes(cfg);
    const porId = new Map(linhas.map((l) => [l.id, l]));
    const doGrupo = (ids: string[]) =>
      ids.flatMap((id) => {
        const l = porId.get(id);
        return l ? [l] : [];
      });
    return [
      { titulo: "Contas", linhas: doGrupo(g.contas) },
      { titulo: "Cartões de crédito", linhas: doGrupo(g.cartoes) },
    ].filter((x) => x.linhas.length > 0);
  })();
  // Abre o ecrã de importar extrato (P6a). Vive no cabeçalho «Cartões e contas», que está sempre lá
  // (qualquer mês, as duas abas), em vez de ocupar uma linha só sua.
  const importar = (
    <Botao
      variante="neutro"
      tamanho="pequeno"
      icone={<Upload size={icones.pequeno} color={tema.texto} />}
      aoTocar={() => irPara("importar")}
    >
      <Texto style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}>
        Importar
      </Texto>
    </Botao>
  );

  return (
    <Pagina
      titulo="Cartões"
      style={{ paddingBottom: recuo }}
      // Sem contas não há o cabeçalho «Cartões e contas»: o «Importar» fica por cima, como antes.
      acao={semContas ? <View style={{ alignItems: "flex-start" }}>{importar}</View> : undefined}
    >
      {erroValores && <AvisoDados />}

      {semContas ? (
        <EstadoVazio
          emQuadro
          Icone={CreditCard}
          mensagem="Nenhuma conta ou cartão"
          sub="Adicione a primeira em Definições › Contas e cartões."
          acao={
            // A mesma folha de Definições › Contas e cartões, aberta aqui sem mudar de aba.
            <Botao variante="secundario" aoTocar={() => setContasAberta(true)}>
              Adicionar conta
            </Botao>
          }
        />
      ) : (
        <>
          {!emFoco && (
            <>
              <View style={{ gap: espaco.medio }}>
                <CabecalhoSecao
                  titulo={`Cartões e contas${escondidas ? ` · ${linhas.length} escondidos` : ""}`}
                >
                  {importar}
                  <Botao
                    variante="neutro"
                    tamanho="pequeno"
                    soIcone
                    accessibilityLabel={
                      escondidas ? "Mostrar cartões e contas" : "Esconder cartões e contas"
                    }
                    aoTocar={alternarContas}
                  >
                    {escondidas ? (
                      <ChevronDown size={icones.pequeno} color={tema.texto} />
                    ) : (
                      <ChevronUp size={icones.pequeno} color={tema.texto} />
                    )}
                  </Botao>
                </CabecalhoSecao>
                {!escondidas && (
                  <>
                    <CartaoDestaque
                      linhas={linhas}
                      parcelasPorCartao={parcelasPorCartao}
                      moeda={moeda}
                      discreto={discreto}
                      aoAbrirDetalhe={(l) => {
                        setAbriuDiretoNoPasso(false);
                        setContaAberta(l.id);
                        mudarPasso(null);
                        setFolhaAberta(true);
                      }}
                      aoPagarFatura={(l) => {
                        setAbriuDiretoNoPasso(true);
                        setContaAberta(l.id);
                        setFolhaAberta(true);
                        aoPagar(l);
                      }}
                    />
                    <View
                      style={[
                        estiloVidro(tema),
                        { paddingHorizontal: espaco.margem, paddingVertical: espaco.fino },
                      ]}
                    >
                      {gruposDaLista.map(({ titulo, linhas: doGrupo }) => (
                        <View key={titulo}>
                          <View style={{ paddingTop: espaco.medio }}>
                            <TituloGrupo titulo={titulo} />
                          </View>
                          {doGrupo.map((l, i) => (
                            <LinhaDaLista
                              key={l.id}
                              linha={l}
                              moeda={moeda}
                              discreto={discreto}
                              primeira={i === 0}
                              aoAbrir={() => {
                                setAbriuDiretoNoPasso(false);
                                setContaAberta(l.id);
                                mudarPasso(null);
                                setFolhaAberta(true);
                              }}
                            />
                          ))}
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </View>
            </>
          )}
          <SecaoParcelas aoMudarFoco={aoMudarFocoParcelas} />
        </>
      )}

      {!emFoco && (
        <SecaoTransferencias
          aoNova={() => abrirTransferencia(null)}
          aoEditar={abrirTransferencia}
          aoApagar={(id) => void excluirTransferencia(id)}
        />
      )}

      <PainelFlutuante
        tamanho="grande"
        // Uma conta apagada fecha o painel (a linha já não existe).
        aberta={folhaAberta && atual !== null}
        aoFechar={() => {
          setFolhaAberta(false);
          setAbriuDiretoNoPasso(false);
        }}
        titulo={tituloDoPasso ?? (aberta ? aberta.nome : "")}
        aoVoltar={
          tituloDoPasso !== null && !abriuDiretoNoPasso ? () => mudarPasso(null) : undefined
        }
        rotuloVoltar="Voltar à conta"
      >
        {passoPagar && (
          <CorpoPagarFatura
            dados={passoPagar}
            nomeDe={(id) => nomeAtualDoMetodo(cfg, id)}
            moeda={moeda}
            discreto={discreto}
            ocupado={emCurso}
            aoPagar={(valor, de, data, juros) => void submeterPagamento(valor, de, data, juros)}
          />
        )}
        {passoManual && (
          <CorpoValorManual
            dados={passoManual}
            moeda={moeda}
            discreto={discreto}
            ocupado={emCurso}
            aoGuardar={(valor) => void submeterManual(valor)}
          />
        )}
        {passoSaldo && (
          <CorpoSaldo
            saldoAtual={linhaDoSaldo?.saldoAtual ?? 0}
            moeda={moeda}
            discreto={discreto}
            ocupado={emCurso}
            aoGuardar={(valor) => void submeterSaldo(valor)}
          />
        )}
        {passoCorrigir && (
          <CorpoCorrigirPagamento
            valorInicial={passoCorrigir.p.valor}
            dataInicial={passoCorrigir.p.data || hojeIso()}
            ocupado={emCurso}
            aoGuardar={(novo) => void submeterCorrecao(novo)}
          />
        )}
        {passoPassar && (
          <CorpoPassarSaldo
            mes={passoPassar.mes}
            restante={passoPassar.restante}
            ocupado={emCurso}
            aoGuardar={(destino, valor) => void submeterPassagem(destino, valor)}
          />
        )}
        {tituloDoPasso === null && aberta && (
          <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
            <View style={{ gap: espaco.pequeno }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: espaco.medio,
                }}
              >
                <Texto
                  style={{
                    color: tema.textoSuave,
                    fontSize: letra.rotulo,
                    fontWeight: peso.medio,
                  }}
                >
                  {tituloDoValor}
                </Texto>
                {credito && aberta.estado && <Selo texto={aberta.estado} pago={paga} tema={tema} />}
              </View>

              <View
                accessible
                accessibilityLabel={`${tituloDoValor}: ${valorDoCartao === VALOR_DISCRETO ? "valor oculto" : valorDoCartao}`}
              >
                <ValorGrande texto={valorDoCartao} discreto={discreto} />
              </View>

              {(() => {
                const ciclos = fatura
                  ? ciclosDaFatura(
                      fatura.mes,
                      aberta.diaFecho ?? undefined,
                      aberta.diaVencimento ?? undefined,
                    )
                  : [];
                const notas = [
                  credito && aberta.diaFecho ? `fecha dia ${aberta.diaFecho}` : "",
                  credito && aberta.diaVencimento ? `vence dia ${aberta.diaVencimento}` : "",
                  fatura && fatura.overrideManual !== null ? "Valor manual" : "",
                  fatura && ciclos.some((c) => c !== fatura.mes)
                    ? `compras de ${ciclos.map(rotuloMes).join(" e ")}`
                    : "",
                ].filter(Boolean);
                if (notas.length === 0) return null;
                return (
                  <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                    {notas.join(" · ")}
                  </Texto>
                );
              })()}
            </View>

            {fatura && fatura.pago > 0 && (
              <View
                style={{
                  paddingHorizontal: espaco.margem,
                  borderRadius: raio.pequeno,
                  backgroundColor: tema.superficie2,
                }}
              >
                <View
                  style={{ paddingVertical: espaco.bloco, flexDirection: "row", gap: espaco.medio }}
                >
                  {(
                    [
                      ["Total", fatura.devido, tema.texto],
                      ["Pago", fatura.pago, tema.verde],
                      ["Falta pagar", fatura.restante, tema.texto],
                    ] as const
                  ).map(([rotulo, valor, cor]) => (
                    <View
                      key={rotulo}
                      accessible
                      accessibilityLabel={`${rotulo}: ${discreto ? "valor oculto" : dinheiro(valor)}`}
                      style={{ flex: 1, gap: espaco.fino }}
                    >
                      <Texto
                        style={{
                          color: tema.textoSuave,
                          fontSize: letra.micro,
                          fontWeight: peso.medio,
                        }}
                      >
                        {rotulo}
                      </Texto>
                      <Texto
                        literal
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={{
                          color: valor === 0 ? tema.textoSuave : cor,
                          fontSize: letra.titulo,
                          fontWeight: peso.forte,
                          ...numeros,
                        }}
                      >
                        {dinheiro(valor)}
                      </Texto>
                    </View>
                  ))}
                </View>

                <View style={[blocoDaFatura, { gap: espaco.pequeno }]}>
                  {aberta.pagamentos.map((p) => (
                    <View key={p.id}>
                      <View
                        style={{
                          minHeight: alvo,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: espaco.bloco,
                        }}
                      >
                        <View
                          accessible
                          accessibilityLabel={[
                            ddmm(p.data),
                            p.de ? nomeAtualDoMetodo(cfg, p.de) : "",
                            p.automatico ? "automático" : "",
                            discreto ? "valor oculto" : dinheiro(p.valor),
                          ]
                            .filter(Boolean)
                            .join(", ")}
                          style={{
                            flex: 1,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: espaco.bloco,
                          }}
                        >
                          <Texto
                            literal
                            numberOfLines={1}
                            style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}
                          >
                            {[
                              textoDoPagamento(p.data, p.de ? nomeAtualDoMetodo(cfg, p.de) : ""),
                              p.automatico ? "automático" : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </Texto>
                          <Texto
                            literal
                            style={{ color: tema.texto, fontSize: letra.corpo, ...numeros }}
                          >
                            {dinheiro(p.valor)}
                          </Texto>
                        </View>
                        <Botao
                          variante="neutro"
                          tamanho="pequeno"
                          soIcone
                          style={{ alignSelf: "center" }}
                          accessibilityLabel={adaptarAoIdioma("Corrigir pagamento")}
                          desativado={emCurso}
                          aoTocar={() => aoCorrigirPagamento(aberta, p)}
                        >
                          <Pencil size={icones.pequeno} color={tema.texto} />
                        </Botao>
                        <Botao
                          variante="perigo"
                          tamanho="pequeno"
                          soIcone
                          style={{ alignSelf: "center" }}
                          accessibilityLabel={adaptarAoIdioma("Apagar pagamento")}
                          desativado={emCurso}
                          aoTocar={() => aoApagarPagamento(aberta, p)}
                        >
                          <X size={icones.pequeno} color={tema.vermelho} />
                        </Botao>
                      </View>
                      {p.automatico && (
                        <Botao
                          variante="fantasma"
                          tamanho="pequeno"
                          desativado={emCurso}
                          aoTocar={() =>
                            void naoFoiDebitado(`Fatura ${aberta.nome}`, {
                              tipo: "fatura",
                              cartao: aberta.id,
                              mes: aberta.fatura!.mes,
                              pagamentoId: p.id,
                            })
                          }
                          style={{ alignSelf: "flex-start" }}
                        >
                          Não foi debitado
                        </Botao>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {credito &&
              fatura?.transferido?.map((t) => (
                <View
                  key={t.mes}
                  style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}
                >
                  <Texto literal style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>
                    {discreto
                      ? `Saldo passou para ${rotuloMes(t.mes)}`
                      : textoDaPassagem({ valor: t.valor, destino: t.mes }, moeda)}
                  </Texto>
                  <Botao
                    variante="fantasma"
                    tamanho="pequeno"
                    desativado={emCurso}
                    aoTocar={() => void passarSaldoParaMes(aberta.id, fatura.mes, t.mes, null)}
                  >
                    Desfazer
                  </Botao>
                </View>
              ))}

            <View
              style={{
                backgroundColor: tema.superficie2,
                borderRadius: raio.pequeno,
                paddingHorizontal: espaco.margem,
              }}
            >
              {credito &&
                linhaDetalhe(
                  `Próxima fatura · ${rotuloMes(somarMeses(mes, 1)).split(" ")[0]}${aberta.seguinteEmFormacao ? " (em formação)" : ""}`,
                  dinheiro(aberta.faturaSeguinte?.devido ?? 0),
                  true,
                )}
              {linhaDetalhe("Despesas", String(aberta.despesasMes), !credito)}
              {linhaDetalhe("Receitas", String(aberta.receitasMes))}
            </View>

            {aberta.tipo !== "credit" ? (
              <Botao
                variante="neutro"
                tamanho="grande"
                desativado={emCurso}
                aoTocar={() => aoAjustarSaldo(aberta)}
              >
                Ajustar saldo
              </Botao>
            ) : (
              fatura && (
                <View
                  style={{
                    flexDirection: letraGrande ? "column" : "row",
                    flexWrap: letraGrande ? "nowrap" : "wrap",
                    alignItems: "center",
                    gap: espaco.medio,
                  }}
                >
                  {fatura.restante > 0 && (
                    <Botao
                      variante="primario"
                      desativado={emCurso}
                      aoTocar={() => aoPagar(aberta)}
                      style={
                        !letraGrande && fatura.pago > 0
                          ? { width: "100%", alignSelf: "center" }
                          : botaoDaFatura
                      }
                    >
                      Pagar
                    </Botao>
                  )}
                  {fatura.pago > 0 && (
                    <Botao
                      variante="neutro"
                      desativado={emCurso}
                      aoTocar={() => aoReabrir(aberta)}
                      style={botaoDaFatura}
                    >
                      Reabrir
                    </Botao>
                  )}
                  <Botao
                    variante="neutro"
                    desativado={emCurso}
                    aoTocar={() => aoAjustarValor(aberta)}
                    style={botaoDaFatura}
                  >
                    Ajustar valor
                  </Botao>
                </View>
              )
            )}

            {credito && fatura && fatura.restante > 0 && (
              <Botao variante="neutro" desativado={emCurso} aoTocar={() => mudarPasso("passar")}>
                Passar saldo para outro mês
              </Botao>
            )}

            {credito && contasDeDebito.length > 0 && (
              <View
                style={{
                  backgroundColor: tema.superficie2,
                  borderRadius: raio.pequeno,
                  paddingHorizontal: espaco.margem,
                }}
              >
                <LinhaInterruptor
                  titulo="Débito automático da fatura"
                  ligado={Boolean(debitoDaFatura)}
                  aoAlternar={() =>
                    void guardarDebitoAutomatico(
                      aberta.id,
                      debitoDaFatura
                        ? null
                        : {
                            de: contaDoDebito,
                            desde: primeiroMesDoDebito(aberta.id, mesAtual(), hojeIso()),
                          },
                    )
                  }
                />
                {debitoDaFatura && (
                  <Seletor
                    rotulo="Sai de"
                    variante="linha"
                    valor={contaDoDebito}
                    opcoes={contasDeDebito}
                    rotuloOpcao={(id) => nomeAtualDoMetodo(cfg, id)}
                    aoMudar={(de) =>
                      void guardarDebitoAutomatico(aberta.id, { de, desde: debitoDaFatura.desde })
                    }
                  />
                )}
              </View>
            )}

            <Botao
              variante="fantasma"
              tamanho="pequeno"
              desativado={emCurso}
              aoTocar={() => void excluirContaOuCartao(aberta.id)}
              style={{ alignSelf: "center" }}
            >
              <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                {aberta.tipo === "credit" ? "Apagar cartão" : "Apagar conta"}
              </Texto>
            </Botao>
          </View>
        )}
      </PainelFlutuante>

      <FolhaTransferencia
        aberta={tfAberta}
        editandoId={tfId}
        aoFechar={() => setTfAberta(false)}
        aoPedirApagar={(id) => void excluirTransferencia(id)}
      />
      <FolhaContasCartoes aberta={contasAberta} aoFechar={() => setContasAberta(false)} />
    </Pagina>
  );
}
