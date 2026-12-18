// Parcelas (P5b leitura, P5c escrita): porte da lista de `pages/Parcelas.tsx`, a segunda aba de
// Cartões. Cada compra parcelada com o anel «pagas/total», o que pesa por mês, o que falta pagar e,
// tocando, o detalhe (próximo mês em aberto, débito direto e os meses com o valor de cada um) e, no
// detalhe, as ações: pagar o mês, pagar tudo, ajustar os valores por mês (`FolhaValoresParcela`),
// estornar, editar (`FolhaEditarParcela`) e apagar. As ações são o menu da linha da web. Os números
// vêm de `quadroDeParcelas` (só junta as contas de `parcelas.ts` e `ordemParcelas.ts`, como a
// página) e o que se oferece vem de `acoesDaParcela`. Cada ação é UM pacote pela caixa de saída
// (`registo/registarParcelas.ts`). As liquidadas ficam numa linha discreta no fundo do cartão
// (só quando há alguma) e entram pelo lado em modo foco; os serviços de prestações vivem nas
// Definições. Criar uma compra parcelada faz-se, desde a P4e, pelo «+» (Nova despesa, Parcelada).
//
// Nunca há duas folhas empilhadas: o detalhe fecha-se antes de uma ação abrir outra folha ou um
// alerta (a ação corre quando a folha acaba de sair, ver `aoFicarFechada`).
import { useEffect, useMemo, useRef, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  ArrowLeft,
  Banknote,
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Layers,
  RotateCw,
  type LucideIcon,
} from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { DespesaCorrente, Parcela } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { acoesDaParcela } from "@partilhado/utils/cartoes-e-parcelas/acoesParcela";
import {
  LINHAS_ORDEM_PARCELA,
  type OrdemParcela,
} from "@partilhado/utils/cartoes-e-parcelas/ordemParcelas";
import {
  quadroDeParcelas,
  type LinhaParcela,
} from "@partilhado/utils/cartoes-e-parcelas/quadroParcelas";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import {
  chavesDivididas,
  mesesDaParcela,
  valorDaParcela,
} from "@partilhado/utils/cartoes-e-parcelas/parcelas";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import AnelProgresso from "../componentes/AnelProgresso";
import AvisoDados from "../componentes/AvisoDados";
import { comOpacidade, estiloVidro, numeros, useReduzirMovimento } from "../componentes/base";
import Botao from "../componentes/Botao";
import CategoriaBolha from "../componentes/CategoriaBolha";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import EstadoVazio from "../componentes/EstadoVazio";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import LinhaDetalhe from "../componentes/LinhaDetalhe";
import PainelFlutuante from "../componentes/PainelFlutuante";
import SeletorOrdemFolha from "../componentes/SeletorOrdemFolha";
import { useLetraGrande } from "../componentes/useLetraGrande";
import { MSG_SEM_SESSAO, type ResultadoRegisto } from "../registo/registarLancamento";
import { montarApagarFatia, mesParaDividir, podeDesfazerDivisao } from "../registo/divisaoParcela";
import {
  apagarFatia,
  apagarParcela,
  desfazerDivisao,
  desfazerPagarTudo,
  dividirMes,
  estornarMes,
  MSG_PARCELA_JA_NAO_EXISTE,
  MSG_VALOR_MUDOU,
  pagarMes,
  pagarTudo,
} from "../registo/registarParcelas";
import { altura, alvo, duracao, espaco, icones, letra, mola, peso, raio, useTema } from "../tema";
import AcoesDaParcelaBotoes from "./AcoesDaParcela";
import CabecalhoSecao from "./CabecalhoSecao";
import FolhaDividirParcela from "./FolhaDividirParcela";
import FolhaEditarParcela from "./FolhaEditarParcela";
import FolhaPagarMes, { type PagamentoDoMes } from "./FolhaPagarMes";
import FolhaValoresParcela from "./FolhaValoresParcela";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma, fraseComDado } from "../idioma/idioma";

function SetaRecolher({ aberta }: { aberta: boolean }) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const p = useSharedValue(aberta ? 1 : 0);
  useEffect(() => {
    const dest = aberta ? 1 : 0;
    p.set(reduzir ? dest : withSpring(dest, mola.padrao));
  }, [aberta, reduzir, p]);
  const estilo = useAnimatedStyle(() => ({
    transform: [{ rotate: `${p.get() * 180}deg` }],
  }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={estilo}
    >
      <ChevronDown size={icones.pequeno} color={tema.textoSuave} />
    </Animated.View>
  );
}

function CelulaDetalhe({
  Icone,
  rotulo,
  valor,
  larga,
  tom = "neutro",
  categoria,
}: {
  Icone?: LucideIcon;
  rotulo: string;
  valor: string;
  larga: boolean;
  tom?: "neutro" | "destaque" | "verde";
  categoria?: string;
}) {
  const tema = useTema();
  const coresSlot = {
    neutro: { fundo: tema.superficie2, icone: tema.textoSuave },
    destaque: { fundo: comOpacidade(tema.destaque, 0.14), icone: tema.destaqueTexto },
    verde: { fundo: tema.suaveVerde, icone: tema.verde },
  }[tom];
  return (
    <View
      accessible
      accessibilityLabel={`${adaptarAoIdioma(rotulo)}: ${valor}`}
      style={{
        width: larga ? "100%" : "47%",
        flexDirection: "row",
        alignItems: "flex-start",
        gap: espaco.medio,
      }}
    >
      {categoria !== undefined ? (
        <CategoriaBolha categoria={categoria} tamanho={icones.quadrado} />
      ) : Icone ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: icones.quadrado,
            height: icones.quadrado,
            borderRadius: raio.pequeno,
            backgroundColor: coresSlot.fundo,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icone size={icones.pequeno} color={coresSlot.icone} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0, gap: espaco.fino }}>
        <Texto numberOfLines={1} style={{ color: tema.textoSuave, fontSize: letra.micro }}>
          {rotulo}
        </Texto>
        <Text
          numberOfLines={2}
          style={{
            color: tema.texto,
            fontSize: letra.corpo,
            fontWeight: peso.medio,
            ...numeros,
          }}
        >
          {valor}
        </Text>
      </View>
    </View>
  );
}

/** Uma linha da lista: o anel, o nome, o cartão e o «por mês» e, à direita, o que falta pagar. */
function LinhaDaParcela({
  linha,
  dinheiro,
  primeira,
  aoAbrir,
}: {
  linha: LinhaParcela;
  dinheiro: (c: number) => string;
  primeira: boolean;
  aoAbrir: () => void;
}) {
  const tema = useTema();
  const porMes = `${dinheiro(linha.porMes)}/mês`;
  const falta = linha.quitada ? "liquidada" : `${dinheiro(linha.porPagar)} a pagar`;
  return (
    <Toque
      resposta="fundo"
      onPress={aoAbrir}
      accessibilityRole="button"
      accessibilityLabel={`${linha.descricao}, ${linha.pagas} de ${linha.total} pagas, ${linha.nomeCartao ? `${linha.nomeCartao}, ` : ""}${porMes}, ${falta}`}
      accessibilityHint={adaptarAoIdioma("Abre o detalhe")}
      style={{
        minHeight: altura.linhaLista,
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.bloco,
        paddingVertical: espaco.pequeno,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <AnelProgresso pagas={linha.pagas} total={linha.total} quitada={linha.quitada} />
      <View style={{ flex: 1, gap: espaco.fino }}>
        <Text
          numberOfLines={1}
          style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
        >
          {linha.descricao}
        </Text>
        {/* Se faltar espaço encurta-se o nome do cartão, nunca o valor. */}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {linha.nomeCartao !== null && (
            <>
              <Text
                numberOfLines={1}
                style={{ flexShrink: 1, color: tema.textoSuave, fontSize: letra.rotulo }}
              >
                {linha.nomeCartao}
              </Text>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}> · </Texto>
            </>
          )}
          <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
            {porMes}
          </Text>
        </View>
      </View>
      <View style={{ alignItems: "flex-end", gap: espaco.fino }}>
        {linha.quitada ? (
          <Texto style={{ color: tema.verde, fontSize: letra.corpo, fontWeight: peso.medio }}>
            liquidada
          </Texto>
        ) : (
          <>
            <Text
              style={{
                color: tema.texto,
                fontSize: letra.titulo,
                fontWeight: peso.medio,
                ...numeros,
              }}
            >
              {dinheiro(linha.porPagar)}
            </Text>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.micro }}>a pagar</Texto>
          </>
        )}
      </View>
    </Toque>
  );
}

function ListaDeParcelas({
  linhas,
  dinheiro,
  aoAbrir,
}: {
  linhas: LinhaParcela[];
  dinheiro: (c: number) => string;
  aoAbrir: (id: string) => void;
}) {
  return (
    <>
      {linhas.map((l, i) => (
        <LinhaDaParcela
          key={l.id}
          linha={l}
          dinheiro={dinheiro}
          primeira={i === 0}
          aoAbrir={() => aoAbrir(l.id)}
        />
      ))}
    </>
  );
}

export default function SecaoParcelas({
  aoMudarFoco,
}: {
  /** Avisa o ecrã pai quando as liquidadas entram em foco (o topo sobe para dar lugar). */
  aoMudarFoco?: (emFoco: boolean) => void;
} = {}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const letraGrande = useLetraGrande();
  const { width } = useWindowDimensions();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const discreto = cfg.modoDiscreto;
  const mes = useMesVisivelStore((s) => s.mes);
  const hoje = hojeIso();
  const parcelas = useParcelasStore((s) => s.itens);
  const carregado = useParcelasStore((s) => s.carregado);
  const erro = useParcelasStore((s) => s.erro);
  const [ordem, setOrdem] = useState<OrdemParcela>("recentes");
  const [verLiquidadas, setVerLiquidadas] = useState(false);
  // A parcela aberta guarda-se à parte do estado da folha: ao fechar, o conteúdo fica até ela sair.
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const [detalheAberto, setDetalheAberto] = useState(false);
  const [mesesAbertos, setMesesAbertos] = useState(false);
  const [editarAberto, setEditarAberto] = useState(false);
  const [valoresAberto, setValoresAberto] = useState(false);
  // Pagar um mês e dividir um mês abrem a sua folha depois de o detalhe sair; o que se grava corre
  // depois de essa folha sair também (nunca duas folhas, nunca um aviso por cima de uma a sair).
  const [pagamento, setPagamento] = useState<(PagamentoDoMes & { mes: string }) | null>(null);
  const [pagarAberto, setPagarAberto] = useState(false);
  const [mesADividir, setMesADividir] = useState<string | null>(null);
  const [dividirAberto, setDividirAberto] = useState(false);
  const depoisDaFolha = useRef<(() => void) | null>(null);
  const uid = useAuthStore((s) => s.sessao?.uid);
  const despesas = useDespesasStore((s) => s.itens);
  // O que corre quando o detalhe acaba de sair (abrir outra folha, ou uma pergunta): duas folhas
  // nativas não se trocam a meio da saída, e um alerta por cima de uma folha a sair falha no iOS.
  const depoisDoDetalhe = useRef<(() => void) | null>(null);

  const quadro = useMemo(
    () => quadroDeParcelas({ parcelas, cfg, mes, hoje, ordem }),
    [parcelas, cfg, mes, hoje, ordem],
  );
  const dinheiro = (c: number) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));
  const emLiquidadas = verLiquidadas && quadro.liquidadas.length > 0;
  const aoMudarFocoRef = useRef(aoMudarFoco);
  useEffect(() => {
    aoMudarFocoRef.current = aoMudarFoco;
  });
  useEffect(() => {
    aoMudarFocoRef.current?.(emLiquidadas);
  }, [emLiquidadas]);
  useEffect(() => () => aoMudarFocoRef.current?.(false), []);

  // Transição lateral entre as parcelas ativas e as liquidadas (entra da direita, volta da esquerda).
  const prevLiquidadas = useRef(emLiquidadas);
  const progressoVista = useSharedValue(1);
  const direcaoVista = useSharedValue(1);
  useEffect(() => {
    if (prevLiquidadas.current === emLiquidadas) return;
    const entrando = emLiquidadas;
    prevLiquidadas.current = emLiquidadas;
    direcaoVista.set(entrando ? 1 : -1);
    progressoVista.set(0);
    progressoVista.set(
      reduzir ? withTiming(1, { duration: duracao.rapido }) : withSpring(1, mola.padrao),
    );
  }, [emLiquidadas, reduzir, progressoVista, direcaoVista]);
  const estiloVista = useAnimatedStyle(() => ({
    opacity: progressoVista.get(),
    transform: reduzir
      ? []
      : [{ translateX: (1 - progressoVista.get()) * direcaoVista.get() * width * 0.25 }],
  }));

  const aberta = [...quadro.ativas, ...quadro.liquidadas].find((l) => l.id === abertaId) ?? null;
  const parcelaAberta = parcelas.find((x) => x.id === abertaId) ?? null;
  // As ações vêm com os meses divididos no cartão: esses não se estornam (as fatias contam-nos).
  // Ao gravar, lê-se a conta de AGORA (`acoesAgora`), como nas outras ações.
  const acoesAgora = (p: Parcela, d: DespesaCorrente[]) =>
    acoesDaParcela(p, d, mes, hoje, chavesDivididas(useParcelasStore.getState().itens));
  const acoes = parcelaAberta
    ? acoesDaParcela(parcelaAberta, despesas, mes, hoje, chavesDivididas(parcelas))
    : null;
  const divisao = {
    dividir:
      parcelaAberta !== null &&
      mesParaDividir(parcelaAberta, parcelas, despesas, cfg.tipoCartao) !== null,
    desfazer:
      parcelaAberta !== null &&
      podeDesfazerDivisao(parcelaAberta, { parcelas, despesas }, mesAtual(), hoje),
  };
  const abrir = (id: string) => {
    setAbertaId(id);
    setMesesAbertos(false);
    setDetalheAberto(true);
  };
  /** O que ficou à espera de o cartão filho sair; corre uma só vez. */
  const correrDepoisDaFolha = () => {
    const seguir = depoisDaFolha.current;
    depoisDaFolha.current = null;
    seguir?.();
  };
  /** Volta de um cartão flutuante filho para o detalhe da parcela. */
  const voltarAoDetalhe = (fecharFilho: () => void) => {
    depoisDaFolha.current = () => setDetalheAberto(true);
    fecharFilho();
  };
  /** Fecha o detalhe e só então corre `acao`. */
  const depoisDeFechar = (acao: () => void) => {
    depoisDoDetalhe.current = acao;
    setDetalheAberto(false);
  };

  /** Pede a gravação à parcela (lida da conta AGORA, não a de quando se tocou) e diz o resultado:
   *  o aviso de sucesso é do próprio pedido (`gravarComLimite`); aqui só o que correu mal. */
  async function executar(
    escrever: (
      uid: string,
      atual: NonNullable<typeof parcelaAberta>,
      despesasAgora: typeof despesas,
    ) => Promise<ResultadoRegisto>,
  ) {
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    const atual = useParcelasStore.getState().itens.find((x) => x.id === abertaId);
    if (!atual) {
      mostrarToast(MSG_PARCELA_JA_NAO_EXISTE);
      return;
    }
    const r = await escrever(uid, atual, useDespesasStore.getState().itens);
    if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
    else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
  }

  /** O que a conta diz AGORA que se pode fazer: outro aparelho pode ter pago o mês entretanto, e
   *  pagá-lo outra vez criaria um segundo lançamento. */
  const mudouEntretanto = (erro: string): Promise<ResultadoRegisto> =>
    Promise.resolve({ estado: "invalido", erro });

  const pedidos = {
    // Abre a folha que escolhe com que cartão se paga; grava-se quando ela sai (`aoPagarNaFolha`).
    aoPagarMes: () => {
      const m = acoes?.pagarMes;
      const p = parcelaAberta;
      if (!m || !p) return;
      depoisDeFechar(() => {
        setPagamento({
          mes: m,
          titulo: `Pagar ${rotuloMes(m).split(" ")[0]}`,
          descricao: `${p.descricao} · ${mesesDaParcela(p).indexOf(m) + 1}ª de ${p.numParcelas}`,
          valor: valorDaParcela(p, m),
          cartaoDaCompra: p.cartao ?? "",
        });
        setPagarAberto(true);
      });
    },
    aoDividir: () => {
      const m = parcelaAberta
        ? mesParaDividir(parcelaAberta, parcelas, despesas, cfg.tipoCartao)
        : null;
      if (!m) return;
      depoisDeFechar(() => {
        setMesADividir(m);
        setDividirAberto(true);
      });
    },
    aoDesfazerDivisao: () =>
      depoisDeFechar(async () => {
        const p = parcelaAberta;
        if (!p?.divisaoDeMes) return;
        const sim = await confirmarAcao(
          fraseComDado(
            `Desfazer a divisão de {}?\nEsta parcela é apagada e o pagamento de ${rotuloMes(p.divisaoDeMes)} volta a contar como antes.`,
            p.descricao,
          ),
          { verbo: "Desfazer", perigo: true },
        );
        if (!sim) return;
        await executar((u, atual, d) =>
          desfazerDivisao(
            u,
            atual,
            { parcelas: useParcelasStore.getState().itens, despesas: d },
            mesAtual(),
            hoje,
          ),
        );
      }),
    // A pergunta diz o que sai da conta: o que se grava tem de ser exatamente isso. A parcela é lida
    // de novo ao gravar; se outro aparelho mudou os meses ou o valor entretanto, recusa-se.
    aoPagarTudo: () =>
      depoisDeFechar(async () => {
        const p = useParcelasStore.getState().itens.find((x) => x.id === abertaId);
        if (!p) return mostrarToast(MSG_PARCELA_JA_NAO_EXISTE);
        const confirmado = acoesAgora(p, despesas).pagarTudo;
        if (!confirmado) return;
        const valor = formatMoney(confirmado.valor, moeda);
        const sim = await confirmarAcao(
          fraseComDado(
            `Pagar tudo de {} agora?\n\n${confirmado.meses} parcela(s) em aberto → ${valor} numa única despesa, registada hoje.\n\nPode desfazer no menu da parcela.`,
            p.descricao,
          ),
          { verbo: "Pagar", perigo: false },
        );
        if (!sim) return;
        await executar((u, atual, d) => {
          const agora = acoesAgora(atual, d).pagarTudo;
          return agora?.meses === confirmado.meses && agora.valor === confirmado.valor
            ? pagarTudo(u, atual, mes, hoje, moeda, cfg.tipoCartao)
            : mudouEntretanto(MSG_VALOR_MUDOU);
        });
      }),
    aoAjustar: () => depoisDeFechar(() => setValoresAberto(true)),
    aoEstornar: () =>
      depoisDeFechar(async () => {
        const m = acoes?.estornar;
        if (!m || !parcelaAberta) return;
        const sim = await confirmarAcao(
          fraseComDado(
            `Estornar ${rotuloMes(m)} de {}?\nO pagamento deixa de contar e o lançamento desse mês é apagado.`,
            parcelaAberta.descricao,
          ),
          { verbo: "Estornar", perigo: true },
        );
        if (!sim) return;
        await executar((u, p, d) => {
          const agora = acoesAgora(p, d).estornar;
          return agora === m
            ? estornarMes(u, p, m, d)
            : mudouEntretanto("Este pagamento já mudou.");
        });
      }),
    // A pergunta diz o valor e os meses que voltam a ficar por pagar; se a liquidação mudou
    // entretanto (outro aparelho), recusa-se em vez de apagar outra coisa.
    aoDesfazerPagarTudo: () =>
      depoisDeFechar(async () => {
        const q = acoes?.desfazerPagarTudo;
        if (!q || !parcelaAberta) return;
        const meses = q.meses.map((m) => rotuloMes(m)).join(", ");
        const sim = await confirmarAcao(
          fraseComDado(
            `Desfazer o pagar tudo de {}?\n\nA despesa de ${formatMoney(q.despesa.valor, moeda)} é apagada e estes meses voltam a ficar por pagar: ${meses}.`,
            parcelaAberta.descricao,
          ),
          { verbo: "Desfazer", perigo: true },
        );
        if (!sim) return;
        await executar((u, p, d) => {
          const agora = acoesAgora(p, d).desfazerPagarTudo;
          return agora?.despesa.id === q.despesa.id && agora.meses.join() === q.meses.join()
            ? desfazerPagarTudo(u, p, d)
            : mudouEntretanto("Este pagamento já mudou.");
        });
      }),
    aoEditar: () => depoisDeFechar(() => setEditarAberto(true)),
    aoApagar: () =>
      depoisDeFechar(async () => {
        if (!parcelaAberta) return;
        // Uma fatia: a pergunta diz o que acontece ao mês dividido (ver `montarApagarFatia`).
        const fatia = montarApagarFatia(parcelaAberta, { parcelas, despesas }, mesAtual(), hoje);
        const mesDaFatia = rotuloMes(parcelaAberta.divisaoDeMes ?? "");
        const cartaoDaFatia = parcelaAberta.cartao
          ? nomeAtualDoMetodo(cfg, parcelaAberta.cartao)
          : "";
        const efeito =
          fatia?.efeito === "volta"
            ? `\nA parcela original volta a contar ${mesDaFatia}.`
            : fatia?.efeito === "desfaz"
              ? `\nO pagamento de ${mesDaFatia} volta ao ${cartaoDaFatia}, como antes da divisão.`
              : fatia?.efeito === "solta"
                ? `\nA parcela original já não existe: o pagamento de ${mesDaFatia} volta ao ${cartaoDaFatia} como despesa normal.`
                : fatia?.efeito === "soltaSemCartao"
                  ? `\nA parcela original já não existe: o pagamento de ${mesDaFatia} fica como despesa normal, sem cartão, porque o cartão já cobrou os meses pagos desta parcela.`
                  : "";
        const sim = await confirmarAcao(
          fraseComDado(
            `Apagar a parcela {}?\nOs meses já pagos continuam no histórico de despesas.${efeito}`,
            parcelaAberta.descricao,
          ),
        );
        if (!sim) return;
        // Com as parcelas da conta, o lançamento de um mês dividido fica ligado à original.
        await executar((u, p, d) => {
          const conta = { parcelas: useParcelasStore.getState().itens, despesas: d };
          return montarApagarFatia(p, conta, mesAtual(), hoje)
            ? apagarFatia(u, p, conta, mesAtual(), hoje)
            : apagarParcela(u, p, d, undefined, conta.parcelas);
        });
      }),
  };

  return (
    <View style={{ gap: espaco.bloco }}>
      <Animated.View style={[{ gap: espaco.bloco }, estiloVista]}>
        {emLiquidadas ? (
          <>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: espaco.bloco,
                minHeight: altura.linhaCompacta,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio, flex: 1 }}
              >
                <Botao
                  variante="neutro"
                  tamanho="pequeno"
                  soIcone
                  accessibilityLabel="Voltar às parcelas"
                  aoTocar={() => setVerLiquidadas(false)}
                >
                  <ArrowLeft size={icones.pequeno} color={tema.texto} />
                </Botao>
                <Texto
                  accessibilityRole="header"
                  style={{
                    color: tema.texto,
                    fontSize: letra.cabecalho,
                    fontWeight: peso.medio,
                  }}
                >
                  Parcelas liquidadas
                </Texto>
              </View>
              <Text style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                {quadro.liquidadas.length}
              </Text>
            </View>
            <View
              style={[
                estiloVidro(tema),
                { paddingHorizontal: espaco.margem, paddingVertical: espaco.fino },
              ]}
            >
              <ListaDeParcelas
                key={`${mes}-${ordem}-liquidadas`}
                linhas={quadro.liquidadas}
                dinheiro={dinheiro}
                aoAbrir={abrir}
              />
            </View>
          </>
        ) : (
          <>
            <CabecalhoSecao titulo="Parcelas">
              {parcelas.length > 1 && (
                <SeletorOrdemFolha valor={ordem} linhas={LINHAS_ORDEM_PARCELA} aoMudar={setOrdem} />
              )}
            </CabecalhoSecao>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
              {`${dinheiro(quadro.totalDoMes)}/mês · ${dinheiro(quadro.restanteTotal)} a pagar`}
            </Texto>

            {erro && <AvisoDados />}

            {carregado && parcelas.length === 0 ? (
              <EstadoVazio
                Icone={Layers}
                mensagem="Nenhuma compra em prestações"
                sub="Registe uma compra parcelada pelo botão +, em Nova despesa."
              />
            ) : quadro.ativas.length > 0 || quadro.liquidadas.length > 0 ? (
              <View
                style={[
                  estiloVidro(tema),
                  { paddingHorizontal: espaco.margem, paddingVertical: espaco.fino },
                ]}
              >
                {quadro.ativas.length > 0 ? (
                  <ListaDeParcelas
                    key={`${mes}-${ordem}-ativas`}
                    linhas={quadro.ativas}
                    dinheiro={dinheiro}
                    aoAbrir={abrir}
                  />
                ) : (
                  <Texto
                    style={{
                      color: tema.textoSuave,
                      fontSize: letra.corpo,
                      textAlign: "center",
                      paddingVertical: espaco.margem,
                    }}
                  >
                    Tudo liquidado.
                  </Texto>
                )}

                {/* Linha discreta integrada no fundo do cartão: toca e entra pelo lado em modo foco. */}
                {quadro.liquidadas.length > 0 && (
                  <Toque
                    resposta="fundo"
                    accessibilityRole="button"
                    accessibilityLabel={`Liquidadas (${quadro.liquidadas.length})`}
                    onPress={() => setVerLiquidadas(true)}
                    style={{
                      minHeight: alvo,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderTopWidth: 1,
                      borderTopColor: tema.separador,
                      paddingVertical: espaco.medio,
                    }}
                  >
                    <Texto
                      style={{
                        color: tema.textoSuave,
                        fontSize: letra.corpo,
                        fontWeight: peso.medio,
                      }}
                    >
                      Liquidadas
                    </Texto>
                    <View
                      style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}
                    >
                      <Text style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                        {quadro.liquidadas.length}
                      </Text>
                      <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
                    </View>
                  </Toque>
                )}
              </View>
            ) : null}
          </>
        )}
      </Animated.View>

      <PainelFlutuante
        aberta={detalheAberto}
        aoFechar={() => setDetalheAberto(false)}
        titulo={aberta ? aberta.descricao : ""}
        tamanho="grande"
        aoFicarFechada={() => {
          const seguir = depoisDoDetalhe.current;
          depoisDoDetalhe.current = null;
          seguir?.();
        }}
      >
        {aberta && (
          <View style={{ gap: espaco.margem, paddingBottom: espaco.medio }}>
            {acoes && <AcoesDaParcelaBotoes acoes={acoes} divisao={divisao} pedidos={pedidos} />}
            <View style={{ height: 1, backgroundColor: tema.separador }} />
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                rowGap: espaco.bloco,
                columnGap: espaco.bloco,
              }}
            >
              <CelulaDetalhe
                Icone={Banknote}
                rotulo="Por mês"
                valor={dinheiro(aberta.porMes)}
                larga={letraGrande}
                tom="destaque"
              />
              <CelulaDetalhe
                Icone={Clock}
                rotulo="Falta pagar"
                valor={dinheiro(aberta.porPagar)}
                larga={letraGrande}
                tom="destaque"
              />
              <CelulaDetalhe
                Icone={Layers}
                rotulo="Parcelas pagas"
                valor={`${aberta.pagas} de ${aberta.total}`}
                larga={letraGrande}
                tom={aberta.quitada ? "verde" : "destaque"}
              />
              <CelulaDetalhe
                Icone={Calendar}
                rotulo="Próximo mês em aberto"
                valor={aberta.proximoMes ? rotuloMes(aberta.proximoMes) : "Nenhum"}
                larga={letraGrande}
              />
              <CelulaDetalhe
                Icone={CreditCard}
                rotulo="Cartão"
                valor={aberta.nomeCartao ?? "Sem cartão"}
                larga={letraGrande}
              />
              <CelulaDetalhe
                rotulo="Categoria"
                valor={aberta.categoria}
                larga={letraGrande}
                categoria={aberta.categoria}
              />
              <CelulaDetalhe
                Icone={RotateCw}
                rotulo="Débito direto"
                valor={aberta.debitoDireto ? "Sim, entra na fatura do cartão" : "Não"}
                larga={letraGrande}
              />
              {aberta.intermediador !== null && (
                <CelulaDetalhe
                  Icone={Briefcase}
                  rotulo="Serviço de prestações"
                  valor={aberta.intermediador}
                  larga={letraGrande}
                />
              )}
            </View>
            <View style={{ height: 1, backgroundColor: tema.separador }} />
            <View style={{ gap: espaco.pequeno }}>
              <Toque
                resposta="fundo"
                accessibilityRole="button"
                accessibilityLabel={adaptarAoIdioma("Meses")}
                accessibilityState={{ expanded: mesesAbertos }}
                onPress={() => setMesesAbertos((v) => !v)}
                style={{
                  minHeight: alvo,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingVertical: espaco.pequeno,
                }}
              >
                <Texto
                  style={{
                    color: tema.texto,
                    fontSize: letra.corpo,
                    fontWeight: peso.medio,
                  }}
                >
                  Meses
                </Texto>
                <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}>
                  <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
                    {aberta.meses.length}
                  </Text>
                  <SetaRecolher aberta={mesesAbertos} />
                </View>
              </Toque>
              {mesesAbertos && (
                <View>
                  {aberta.meses.map((m, i) => (
                    <LinhaDetalhe
                      key={m.mes}
                      rotulo={`${rotuloMes(m.mes)} · ${m.paga ? "paga" : "em aberto"}${m.dividida ? " · dividida" : ""}`}
                      valor={dinheiro(m.valor)}
                      primeira={i === 0}
                      cor={m.paga ? tema.verde : undefined}
                    />
                  ))}
                </View>
              )}
            </View>
          </View>
        )}
      </PainelFlutuante>

      <FolhaPagarMes
        aberta={pagarAberto}
        pagamento={pagamento}
        aoVoltar={() => voltarAoDetalhe(() => setPagarAberto(false))}
        aoFechar={() => setPagarAberto(false)}
        aoPagar={(cartao) => {
          const m = pagamento?.mes;
          if (!m) return;
          // A parcela é lida de novo ao gravar: se outro aparelho pagou o mês, não se paga outra vez.
          depoisDaFolha.current = () =>
            void executar((u, p, d) => {
              const agora = acoesAgora(p, d).pagarMes;
              return agora === m
                ? pagarMes(u, p, m, undefined, cartao || undefined)
                : mudouEntretanto("Já não há mês por pagar nesta parcela.");
            });
          setPagarAberto(false);
        }}
        aoFicarFechada={correrDepoisDaFolha}
      />
      <FolhaDividirParcela
        aberta={dividirAberto}
        parcelaId={abertaId}
        mes={mesADividir}
        aoVoltar={() => voltarAoDetalhe(() => setDividirAberto(false))}
        aoFechar={() => setDividirAberto(false)}
        aoDividir={(entrada) => {
          depoisDaFolha.current = () =>
            void executar((u, p, d) =>
              dividirMes(
                u,
                { ...entrada, original: p },
                {
                  parcelas: useParcelasStore.getState().itens,
                  despesas: d,
                  tipoCartao: cfg.tipoCartao,
                  mesAtual: mesAtual(),
                },
                moeda,
              ),
            );
          setDividirAberto(false);
        }}
        aoFicarFechada={correrDepoisDaFolha}
      />
      <FolhaEditarParcela
        aberta={editarAberto}
        parcelaId={abertaId}
        aoVoltar={() => voltarAoDetalhe(() => setEditarAberto(false))}
        aoFechar={() => setEditarAberto(false)}
        aoFicarFechada={correrDepoisDaFolha}
      />
      <FolhaValoresParcela
        aberta={valoresAberto}
        parcelaId={abertaId}
        aoVoltar={() => voltarAoDetalhe(() => setValoresAberto(false))}
        aoFechar={() => setValoresAberto(false)}
        aoFicarFechada={correrDepoisDaFolha}
      />
    </View>
  );
}
