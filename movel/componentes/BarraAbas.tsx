// A barra de abas da app (porte de `layout/MobileNav.tsx`): uma cápsula flutuante com Início,
// Receitas, o «+» ao centro, Despesas e Mais, cada aba com o nome por baixo do ícone. A aba ativa
// é uma pílula de 44 de altura que desliza (mola crítica, sem ressalto; com movimento reduzido
// salta) entre os quatro destinos; a aba Mais é sempre «Mais» (ícone de três pontos) e acende-se
// quando a página aberta é uma do leque; o «+» nunca é destino. «Mais» abre um leque em coluna
// (`MenuEmLeque`, sem folha) com o resto das abas, menos o Veículo se o módulo estiver desligado, a
// marcar a página aberta, e muda de página na hora. O «+» roda para «×» e abre um leque em arco com
// Despesa, Receita e, com o módulo ligado, Veículo; escolher um abre logo a folha
// `RegistoRapido`, e a seta de voltar dela traz o leque de volta. Os leques desenham-se por baixo
// da barra (a barra fica à vista e o «+» continua a ser tocável).
import { useEffect, useState, type ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import type { Tabs } from "expo-router";
import { MoreHorizontal, Plus } from "lucide-react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import {
  abasDoMais,
  NAV_DIREITA,
  NAV_ESQUERDA,
  ORIGEM_DA_SUBPAGINA,
  type AbaDef,
} from "../navegacao/abas";
import { usePedidoAgendadaStore } from "../agendadas/pedidoAgendada";
import type { PedidoRegisto } from "../navegacao/linkRegisto";
import { useAbrirRegistoPorLink } from "../navegacao/useAbrirRegistoPorLink";
import {
  alvo,
  espaco,
  letra,
  mola,
  raio,
  useTema,
  useModoTema,
  peso,
  icones,
  opacidadeSombraCor,
  opacidadeVidroBarra,
} from "../tema";
import { comOpacidade, useReduzirMovimento } from "./base";
import CartaoDoPagamento from "./CartaoDoPagamento";
import FundoVidro from "./FundoVidro";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import MenuEmLeque, { type ItemLeque } from "./MenuEmLeque";
import { opcoesDoRegisto } from "./MenuRegisto";
import PainelEditarDespesa from "./PainelEditarDespesa";
import PainelEditarReceita from "./PainelEditarReceita";
import RegistoRapido, { type TipoFolha } from "./RegistoRapido";
import Toque from "./Toque";
import Texto from "./Texto";
import { adaptarAoIdioma, useIdioma } from "../idioma/idioma";

type PropsBarra = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** Altura da cápsula (56 da web mais ~5 %). */
export const ALTURA_BARRA = 59;
/** Recuo lateral da pílula ativa dentro da aba: deixa 8 de folga até ao «+» (e 16 entre pílulas). */
const RECUO_PILULA = 8;
/** Margem lateral da barra: 14 -> 19 encolhe a cápsula cerca de 3 % da largura de um iPhone. */
/** Recuo do nome dentro da aba: o nome fica dentro da pílula, com 12 de folga de cada lado
 *  (com 6 «Despesas» ainda encostava à curva da pílula, 28/11); se não couber,
 *  encolhe até 80 %. */
const RECUO_NOME = RECUO_PILULA + 12;
const MARGEM_LATERAL = 19;
const PREENCHIMENTO = 6;
const CENTRAL = 50;

/** Espaço até à borda de baixo: assenta 6 acima da faixa do indicador de gestos
 *  (`--folga-indicador`: entre 6 e 14, conforme a zona segura). */
export const folgaIndicador = (inferior: number) => Math.max(6, Math.min(14, inferior));
export const margemInferiorBarra = (inferior: number) => folgaIndicador(inferior) + 6;

/** Recuo de fim de página: a barra flutua por cima do conteúdo. */
export function useRecuoSobBarra(): number {
  const { bottom } = useSafeAreaInsets();
  return ALTURA_BARRA + margemInferiorBarra(bottom) + espaco.margem;
}

type Destino = AbaDef["id"] | "mais";

export function BarraAbas({ state, navigateToTab, insets }: PropsBarra) {
  const tema = useTema();
  // Subscreve o idioma: os rótulos acessíveis (`adaptarAoIdioma`) mudam com ele.
  useIdioma();
  const claro = useModoTema() === "light";
  const reduzir = useReduzirMovimento();
  const cfg = useCfgStore((s) => s.cfg);
  const [maisAberto, setMaisAberto] = useState(false);
  // O leque do «+» (arco com os tipos de registo); o do «Mais» é o `maisAberto`.
  const [menuRegistoAberto, setMenuRegistoAberto] = useState(false);
  const [registoAberto, setRegistoAberto] = useState(false);
  // A folha veio do leque do «+»: só então tem a seta de voltar a ele (o link do registo não).
  const [veioDoMenu, setVeioDoMenu] = useState(false);
  const [tipoRegisto, setTipoRegisto] = useState<TipoFolha>("despesa");
  // O que o link do registo (P4g) sugere; vazio quando a folha vem do menu do «+».
  const [preenchimento, setPreenchimento] = useState<Omit<PedidoRegisto, "tipo"> | undefined>();
  // A edição (P4b) abre-se das linhas das listas pelo `uiStore`, como na web; a folha é a mesma do
  // registo novo. Só despesa e receita têm edição aqui.
  const edicaoAberta = useUiStore((s) => s.registroAberto && s.editandoId !== null);
  const editandoId = useUiStore((s) => s.editandoId);
  const tipoEdicao = useUiStore((s) => s.registroTipo);
  // Um pedido de registo NOVO vindo de um ecrã (o «+» de Abastecimentos e Despesas, no Veículo) pelo
  // `uiStore`, sem `editandoId`: a mesma folha única, no tipo pedido.
  const criacaoAberta = useUiStore((s) => s.registroAberto && s.editandoId === null);
  // Um agendado que o sino pede para editar ou confirmar (F5): a mesma folha única.
  const pedidoAgendada = usePedidoAgendadaStore((s) => s.pedido);
  // Editar o lançamento de um pagamento de parcela só muda o cartão (P5c): outra folha, como na web.
  const editaPagamentoDeParcela = useDespesasStore(
    (s) => edicaoAberta && s.itens.find((d) => d.id === editandoId)?.origem === "parc",
  );
  // Editar uma despesa corrente ou receita abre o cartão flutuante único (sem subir a folha grande do registo).
  const editaDespesaCorrente = edicaoAberta && tipoEdicao === "despesa" && !editaPagamentoDeParcela;
  const editaReceita = edicaoAberta && tipoEdicao === "receita";
  // O link `finapp://registo/<tipo>` abre a folha diretamente, sem passar pelo leque do «+». Com um
  // leque aberto (`maisAberto`, `menuRegistoAberto`) o pedido é recusado, como com uma folha.
  useAbrirRegistoPorLink(
    maisAberto ||
      menuRegistoAberto ||
      registoAberto ||
      edicaoAberta ||
      criacaoAberta ||
      pedidoAgendada !== null,
    ({ tipo, ...sugestao }) => {
      setTipoRegisto(tipo);
      setPreenchimento(sugestao);
      setVeioDoMenu(false);
      setRegistoAberto(true);
    },
  );
  const [medidas, setMedidas] = useState<Partial<Record<Destino, { x: number; w: number }>>>({});

  const atual = state.routes[state.index]?.name ?? "";
  const abasMais = abasDoMais(cfg);
  // Caixa de saída e Importar contam como a página de onde se abrem. A aba é sempre «Mais»: acende-se
  // quando a página aberta é uma do leque (com o módulo desligado ela não está em `abasMais`), e o
  // leque marca qual é.
  const rotaBase = ORIGEM_DA_SUBPAGINA[atual] ?? atual;
  const maisAtivo = abasMais.some((a) => a.rota === rotaBase);
  const fixas = [...NAV_ESQUERDA, ...NAV_DIREITA];
  const ativo: Destino | null =
    fixas.find((a) => a.rota === atual)?.id ?? (maisAtivo ? "mais" : null);

  const irPara = (rota: string) => {
    const r = state.routes.find((x) => x.name === rota);
    if (r) navigateToTab(r.key);
  };

  const alvoX = ativo !== null ? medidas[ativo]?.x : undefined;
  const alvoW = ativo !== null ? medidas[ativo]?.w : undefined;
  // O «+» roda 45° e fica «×» com o leque aberto; com movimento reduzido troca de uma vez.
  const rotacaoMais = useSharedValue(0);
  useEffect(() => {
    const destino = menuRegistoAberto ? 1 : 0;
    rotacaoMais.set(reduzir ? destino : withSpring(destino, mola.padrao));
  }, [menuRegistoAberto, reduzir, rotacaoMais]);
  const estiloMais = useAnimatedStyle(() => ({
    transform: [{ rotate: `${45 * rotacaoMais.get()}deg` }],
  }));
  const estiloCirculo = useAnimatedStyle(
    () => ({
      opacity: alvoX === undefined ? 0 : 1,
      width: Math.max(0, (alvoW ?? 0) - 2 * RECUO_PILULA),
      transform: [
        {
          translateX: reduzir
            ? (alvoX ?? 0) + RECUO_PILULA
            : withSpring((alvoX ?? 0) + RECUO_PILULA, mola.padrao),
        },
      ],
    }),
    [alvoX, alvoW, reduzir],
  );

  const medir = (id: Destino) => (e: { nativeEvent: { layout: { x: number; width: number } } }) => {
    const { x, width: w } = e.nativeEvent.layout;
    setMedidas((anterior) =>
      anterior[id]?.x === x && anterior[id]?.w === w ? anterior : { ...anterior, [id]: { x, w } },
    );
  };

  /** Ícone de 20 com o nome por baixo (uma linha, letra com teto de escala; encolhe em vez de cortar). */
  const conteudo = (Icone: AbaDef["Icone"], nome: string, selecionado: boolean) => {
    const cor = selecionado ? tema.sobreAbaAtiva : tema.textoSuave;
    return (
      <>
        <Icone size={icones.grande} color={cor} />
        <Texto
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
          minimumFontScale={0.8}
          style={{ color: cor, fontSize: letra.micro, fontWeight: peso.medio }}
        >
          {nome}
        </Texto>
      </>
    );
  };

  // O leque do «Mais»: as páginas do resto da app; escolher uma muda de página na hora.
  const itensMais: ItemLeque[] = abasMais.map((a) => ({
    id: a.id,
    rotulo: a.titulo,
    Icone: a.Icone,
    selecionado: a.rota === rotaBase,
    aoEscolher: () => {
      setMaisAberto(false);
      irPara(a.rota);
    },
  }));
  // O leque do «+»: escolher um tipo abre logo a folha do registo e o leque recolhe.
  const itensRegisto: ItemLeque[] = opcoesDoRegisto(cfg.showVeiculo).map((o) => ({
    id: o.tipo,
    rotulo: o.titulo,
    dica: o.subtitulo,
    Icone: o.Icone,
    cor: corDaCategoriaVisual(cfg, o.categoria),
    aoEscolher: () => {
      setTipoRegisto(o.tipo);
      setPreenchimento(undefined);
      setVeioDoMenu(true);
      setMenuRegistoAberto(false);
      setRegistoAberto(true);
    },
  }));
  const topoDaBarra = ALTURA_BARRA + margemInferiorBarra(insets.bottom);

  const item = (a: AbaDef) => {
    const selecionado = ativo === a.id;
    const Icone = a.Icone;
    return (
      <Toque
        resposta="encolher"
        key={a.id}
        onLayout={medir(a.id)}
        accessibilityRole="tab"
        accessibilityLabel={a.titulo}
        accessibilityState={{ selected: selecionado }}
        onPress={() => {
          setMaisAberto(false);
          setMenuRegistoAberto(false);
          if (!selecionado) irPara(a.rota);
        }}
        style={estilos.item}
      >
        {conteudo(Icone, a.titulo, selecionado)}
      </Toque>
    );
  };

  return (
    <>
      <MenuEmLeque
        forma="coluna"
        aberto={maisAberto}
        aoFechar={() => setMaisAberto(false)}
        itens={itensMais}
        topoDaBarra={topoDaBarra}
        margemLateral={MARGEM_LATERAL}
      />
      <MenuEmLeque
        forma="arco"
        aberto={menuRegistoAberto}
        aoFechar={() => setMenuRegistoAberto(false)}
        itens={itensRegisto}
        topoDaBarra={topoDaBarra}
        margemLateral={MARGEM_LATERAL}
      />
      <CartaoDoPagamento
        aberta={edicaoAberta && editaPagamentoDeParcela}
        despesaId={editandoId}
        aoFechar={() => useUiStore.getState().fecharRegistro()}
      />
      <PainelEditarDespesa
        aberta={editaDespesaCorrente}
        despesaId={editandoId}
        aoFechar={() => useUiStore.getState().fecharRegistro()}
      />
      <PainelEditarReceita
        aberta={editaReceita}
        receitaId={editandoId}
        aoFechar={() => useUiStore.getState().fecharRegistro()}
      />
      <RegistoRapido
        aberta={
          registoAberto ||
          criacaoAberta ||
          (edicaoAberta && !editaPagamentoDeParcela && !editaDespesaCorrente && !editaReceita) ||
          pedidoAgendada !== null
        }
        agendada={pedidoAgendada}
        tipo={
          pedidoAgendada
            ? pedidoAgendada.agendada.tipo
            : edicaoAberta
              ? tipoEdicao === "receita"
                ? "receita"
                : "despesa"
              : criacaoAberta
                ? tipoEdicao
                : tipoRegisto
        }
        editandoId={edicaoAberta ? editandoId : null}
        preenchimento={edicaoAberta || criacaoAberta ? undefined : preenchimento}
        aoVoltar={
          veioDoMenu && !edicaoAberta && !criacaoAberta && pedidoAgendada === null
            ? () => {
                // O leque não é uma folha nativa: reaparece já, por baixo da folha que sai.
                setRegistoAberto(false);
                setMenuRegistoAberto(true);
              }
            : undefined
        }
        aoFechar={() => {
          setRegistoAberto(false);
          useUiStore.getState().fecharRegistro();
          usePedidoAgendadaStore.getState().fechar();
        }}
      />

      <View
        pointerEvents="box-none"
        style={[estilos.zona, { paddingBottom: margemInferiorBarra(insets.bottom) }]}
      >
        <View
          accessibilityRole="tablist"
          accessibilityLabel={adaptarAoIdioma("Navegação principal")}
          // A sombra (duas camadas) fica fora do recorte do vidro: o `overflow` cortá-la-ia.
          style={[estilos.barra, { boxShadow: tema.sombraBarra }]}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                overflow: "hidden",
                borderRadius: raio.capsula,
                // Linha fina por fora e brilho de 1 pt no topo por dentro (vidro).
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: tema.contorno,
                boxShadow: `inset 0 1px 0 ${tema.vidroBrilho}`,
              },
            ]}
          >
            {/* `--vidro-bg-blur`: o fundo do vidro; sólido com «Reduzir transparência» e no Android. */}
            <FundoVidro
              corVidro={comOpacidade(tema.vidroSolido, opacidadeVidroBarra)}
              corSolida={tema.vidroSolido}
            />
          </View>
          <Animated.View
            pointerEvents="none"
            style={[
              estilos.circulo,
              {
                backgroundColor: tema.abaAtiva,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: tema.separador,
                shadowColor: tema.sombraCartao.shadowColor,
                // No claro a pílula é escura e dispensa sombra.
                shadowOpacity: claro ? 0 : estilos.circulo.shadowOpacity,
              },
              estiloCirculo,
            ]}
          />
          {NAV_ESQUERDA.map(item)}
          <Toque
            resposta="encolher"
            accessibilityRole="button"
            accessibilityLabel={adaptarAoIdioma("Registo rápido")}
            accessibilityState={{ expanded: menuRegistoAberto }}
            onPress={() => {
              setMaisAberto(false);
              setMenuRegistoAberto(!menuRegistoAberto);
            }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[
              estilos.central,
              {
                backgroundColor: tema.destaque,
                // Pousado na barra: sombra da cor de destaque escolhida.
                shadowColor: tema.destaque,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: opacidadeSombraCor,
                shadowRadius: 6,
                elevation: 3,
              },
            ]}
          >
            <Animated.View testID="icone-mais" style={estiloMais}>
              <Plus size={icones.mais} color={tema.sobreDestaque} />
            </Animated.View>
          </Toque>
          {NAV_DIREITA.map(item)}
          <Toque
            resposta="encolher"
            onLayout={medir("mais")}
            accessibilityRole="tab"
            accessibilityLabel="Mais"
            accessibilityHint={adaptarAoIdioma("Abre as outras abas")}
            accessibilityState={{ selected: ativo === "mais", expanded: maisAberto }}
            onPress={() => {
              setMenuRegistoAberto(false);
              setMaisAberto(!maisAberto);
            }}
            style={estilos.item}
          >
            {conteudo(MoreHorizontal, "Mais", ativo === "mais")}
          </Toque>
        </View>
      </View>
    </>
  );
}

const estilos = {
  zona: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: MARGEM_LATERAL,
  },
  barra: {
    height: ALTURA_BARRA,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: PREENCHIMENTO,
    borderRadius: raio.capsula,
  },
  // O fundo da ativa: pílula de 44 de altura, a largura da aba menos o recuo de cada lado, por baixo dos ícones, centrado na vertical.
  circulo: {
    position: "absolute",
    top: (ALTURA_BARRA - 2 - alvo) / 2,
    left: 0,
    height: alvo,
    borderRadius: raio.capsula,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  item: {
    flex: 1,
    minHeight: alvo,
    // O nome usa a largura da pílula com uma folga curta e encolhe só se for preciso.
    paddingHorizontal: RECUO_NOME,
    borderRadius: raio.capsula,
    gap: espaco.fino,
    alignItems: "center",
    justifyContent: "center",
  },
  // Maior que o círculo (50 contra 44): nunca se lê como aba selecionada.
  central: {
    width: CENTRAL,
    height: CENTRAL,
    borderRadius: CENTRAL / 2,
    alignItems: "center",
    justifyContent: "center",
  },
} as const;
