// O sino do cabeçalho (porte de `components/NotificacoesSino.tsx`): quanto está vencido e por pagar,
// agora. A lista é o retrato do momento (`utils/dados/notificacoes.ts`, via o mesmo hook da web):
// sem «marcar como lido» e sem nada gravado. Paga-se a parcela ou a fatura e ela sai daqui.
//
// Os lançamentos agendados (F5) vivem aqui, sem ecrã próprio: «Para confirmar» (os de hoje e os
// atrasados, ficam até serem confirmados ou descartados) por cima dos lembretes, e «Agendadas»
// (as futuras) no fim. O selo conta os lembretes e os que há para confirmar.
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  Bell,
  BellOff,
  CalendarClock,
  Check,
  CreditCard,
  Layers,
  Pencil,
  PiggyBank,
  Repeat,
  Trash2,
  X,
} from "lucide-react-native";
import { useNotificacoes } from "@partilhado/hooks/useNotificacoes";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import type { Notificacao, TipoNotificacao } from "@partilhado/utils/dados/notificacoes";
import {
  agendadasFuturas,
  agendadasParaConfirmar,
  detalheDaAgendada,
  diaEMes,
  type Agendada,
} from "../agendadas/agendadas";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import { usePedidoLembretesStore } from "../agendadas/pedidoLembretes";
import { MSG_FOLHA_ABERTA } from "../navegacao/useAbrirRegistoPorLink";
import {
  abrirAgendada,
  apagarDoSino,
  confirmarDoSino,
  descartarDoSino,
} from "../registo/acoesAgendadas";
import { adaptarAoIdioma } from "../idioma/idioma";
import { alvo, espaco, letra, raio, useTema, peso, icones, altura } from "../tema";
import { FioDeLinha } from "../ecras/inicio/SecaoInicio";
import { numeros } from "./base";
import Botao from "./Botao";
import EstadoVazio from "./EstadoVazio";
import { haFolhaAberta } from "./folhasAbertas";
import MenuAcoesItem from "./MenuAcoesItem";
import PainelFlutuante from "./PainelFlutuante";
import Texto from "./Texto";
import TituloGrupo from "./TituloGrupo";
import Toque from "./Toque";
import { vibrarSucesso } from "./vibrar";

/** Para onde cada tipo leva (nomes de rotas de `app/(conta)/(abas)/` e a aba) e o ícone na lista.
 *  Serve também as linhas de A pagar este mês do Início. */
export const POR_TIPO: Record<TipoNotificacao, { rota: string; aba?: string; Icone: typeof Bell }> =
  {
    parcela: { rota: "cartoes", aba: "parcelas", Icone: Layers },
    fixa: { rota: "despesas", aba: "fixas", Icone: Repeat },
    fatura: { rota: "cartoes", Icone: CreditCard },
    orcamento: { rota: "planeamento", aba: "orcamento", Icone: PiggyBank },
  };

export type IrPara = (rota: string, params?: Record<string, string>) => void;

/** Vai ao ecrã de `tipo`, na aba certa. `pedido` muda a cada toque: a aba repete-se mesmo com o
 *  ecrã já aberto noutra. */
export function irParaTipo(tipo: TipoNotificacao, ir: IrPara): void {
  const { rota, aba } = POR_TIPO[tipo];
  ir(rota, aba ? { aba, pedido: String(Date.now()) } : undefined);
}

/** «há 3 dias», «há 1 dia» ou, no orçamento, «120% do teto». */
export function detalheDaNotificacao(n: Notificacao): string {
  const quando =
    n.tipo === "orcamento"
      ? `${n.pct}% do teto`
      : n.diasAtraso === 1
        ? "há 1 dia"
        : `há ${n.diasAtraso} dias`;
  return `${quando}${n.detalhe ? ` · ${n.detalhe}` : ""}`;
}

/** O quadrado do ícone de uma linha da lista (o dos lembretes é vermelho; o dos agendados, neutro). */
function QuadradoIcone({ fundo, children }: { fundo: string; children: ReactNode }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: icones.quadrado,
        height: icones.quadrado,
        borderRadius: 16,
        backgroundColor: fundo,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </View>
  );
}

export default function SinoNotificacoes({
  irPara,
  rota,
}: {
  irPara: IrPara;
  /** O ecrã deste cabeçalho: diz se o toque num aviso se atende neste sino (há vários montados). */
  rota?: string;
}) {
  const tema = useTema();
  const moeda = useCfgStore((s) => s.cfg.currency);
  const notificacoes = useNotificacoes();
  const agendadas = useAgendadasStore((s) => s.itens);
  const [aberta, setAberta] = useState(false);
  // Navega-se (ou abre-se outra folha) só depois de a folha sair (o iOS falha se se mudar de ecrã a
  // meio da saída).
  const pendente = useRef<(() => void) | null>(null);
  // O agendado que está a ser confirmado ou descartado: um segundo toque não cria outro lançamento.
  const [ocupada, setOcupada] = useState<string | null>(null);
  // O menu de uma agendada futura (Editar ou Apagar). `menuItem` guarda-se depois de fechar para o
  // título não saltar durante a saída.
  const [menuItem, setMenuItem] = useState<Agendada | null>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  // Toque num aviso (`pedidoLembretes`): abre a folha. Com outra folha no ecrã não se empilha nem
  // se fecha a que lá está (pode ter dados por gravar): só se avisa.
  useEffect(() => {
    if (rota === undefined) return undefined;
    const atender = () => {
      if (!usePedidoLembretesStore.getState().tomar(rota) || aberta) return;
      if (haFolhaAberta()) mostrarToast(MSG_FOLHA_ABERTA);
      else setAberta(true);
    };
    atender();
    return usePedidoLembretesStore.subscribe(atender);
  }, [rota, aberta]);
  const hoje = hojeIso();
  const atrasos = useMemo(
    () => notificacoes.filter((nt) => nt.tipo !== "orcamento"),
    [notificacoes],
  );
  const paraConfirmar = useMemo(() => agendadasParaConfirmar(agendadas, hoje), [agendadas, hoje]);
  const futuras = useMemo(() => agendadasFuturas(agendadas, hoje), [agendadas, hoje]);
  const n = atrasos.length + paraConfirmar.length;
  const comGrupos = paraConfirmar.length > 0 || futuras.length > 0;

  /** Corre `acao` com o agendado marcado como ocupado até ela acabar. */
  async function comOcupada(a: Agendada, acao: () => Promise<void>) {
    if (ocupada !== null) return;
    setOcupada(a.id);
    try {
      await acao();
    } finally {
      setOcupada(null);
    }
  }

  async function confirmar(a: Agendada) {
    await comOcupada(a, async () => {
      const erro = await confirmarDoSino(a);
      if (erro === null) return;
      // Não deu para confirmar às cegas: abre «Editar e confirmar» com o porquê.
      pendente.current = () => abrirAgendada(a, "confirmar", erro);
      setAberta(false);
    });
  }

  function abrirEditor(a: Agendada, modo: "editar" | "confirmar") {
    pendente.current = () => abrirAgendada(a, modo);
    setAberta(false);
  }

  const valorDe = (a: Agendada) =>
    `${a.tipo === "receita" ? "+" : ""}${formatMoney(a.valor, moeda)}`;

  const linhasDeLembretes = (
    <View
      style={{
        backgroundColor: tema.superficie2,
        borderRadius: raio.pequeno,
        paddingHorizontal: espaco.margem,
        marginBottom: espaco.medio,
      }}
    >
      {atrasos.map((nt, i) => {
        const { Icone } = POR_TIPO[nt.tipo];
        const valor = formatMoney(nt.valor, moeda);
        return (
          <Fragment key={nt.id}>
            {i > 0 && <FioDeLinha />}
            <Toque
              resposta="fundo"
              accessibilityRole="button"
              accessibilityLabel={`${nt.titulo}, ${detalheDaNotificacao(nt)}, ${valor}`}
              onPress={() => {
                pendente.current = () => irParaTipo(nt.tipo, irPara);
                setAberta(false);
              }}
              style={{
                minHeight: altura.linhaLista,
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.bloco,
                paddingVertical: espaco.medio,
              }}
            >
              <QuadradoIcone fundo={tema.suaveVermelho}>
                <Icone size={icones.pequeno} color={tema.vermelho} />
              </QuadradoIcone>
              <View style={{ flex: 1, gap: espaco.fino }}>
                <Texto
                  literal
                  numberOfLines={1}
                  style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
                >
                  {nt.titulo}
                </Texto>
                <Texto literal style={{ color: tema.vermelho, fontSize: letra.rotulo }}>
                  {detalheDaNotificacao(nt)}
                </Texto>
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
                {valor}
              </Texto>
            </Toque>
          </Fragment>
        );
      })}
    </View>
  );

  return (
    <>
      <Toque
        resposta="encolher"
        accessibilityRole="button"
        accessibilityLabel={n === 0 ? "Lembretes, nada pendente" : `Lembretes, ${n} pendência(s)`}
        onPress={() => setAberta(true)}
        style={{ width: alvo, height: alvo, alignItems: "center", justifyContent: "center" }}
      >
        <View>
          <Bell size={icones.grande} color={tema.textoSuave} />
          {n > 0 && (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                position: "absolute",
                top: -7,
                right: -8,
                minWidth: 16,
                height: 16,
                paddingHorizontal: espaco.fino,
                borderRadius: raio.capsula,
                backgroundColor: tema.vermelho,
                borderWidth: 2,
                borderColor: tema.fundo,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {/* O selo tem tamanho fixo (16): o número dentro não cresce com a letra do sistema. */}
              <Texto
                literal
                allowFontScaling={false}
                style={{
                  color: tema.fundo,
                  fontSize: letra.micro,
                  fontWeight: peso.forte,
                  ...numeros,
                }}
              >
                {n}
              </Texto>
            </View>
          )}
        </View>
      </Toque>

      <PainelFlutuante
        tituloFixo
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Lembretes"
        tamanho={n + futuras.length > 4 ? "grande" : "conteudo"}
        aoFicarFechada={() => {
          const seguir = pendente.current;
          pendente.current = null;
          seguir?.();
        }}
      >
        {n === 0 && !comGrupos ? (
          <EstadoVazio
            Icone={BellOff}
            mensagem="Tudo em dia"
            sub="Agendamentos por confirmar e contas em atraso aparecem aqui."
          />
        ) : (
          <View style={{ gap: espaco.medio }}>
            {paraConfirmar.length > 0 && (
              <>
                <TituloGrupo titulo="Para confirmar" />
                <View
                  style={{
                    backgroundColor: tema.superficie2,
                    borderRadius: raio.pequeno,
                    paddingHorizontal: espaco.margem,
                    marginBottom: espaco.medio,
                  }}
                >
                  {paraConfirmar.map((a, i) => {
                    const atrasada = a.data < hoje;
                    return (
                      <Fragment key={a.id}>
                        {i > 0 && <FioDeLinha />}
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: espaco.medio,
                            paddingVertical: espaco.pequeno,
                          }}
                        >
                          <Toque
                            resposta="fundo"
                            accessibilityRole="button"
                            accessibilityLabel={`${a.descricao}, ${detalheDaAgendada(a, hoje)}, ${valorDe(a)}`}
                            accessibilityHint={adaptarAoIdioma("Abre para editar e confirmar")}
                            disabled={ocupada !== null}
                            onPress={() => abrirEditor(a, "confirmar")}
                            style={{
                              flex: 1,
                              minHeight: altura.linhaLista,
                              flexDirection: "row",
                              alignItems: "center",
                              gap: espaco.bloco,
                            }}
                          >
                            <QuadradoIcone fundo={atrasada ? tema.suaveVermelho : tema.superficie}>
                              <CalendarClock
                                size={icones.pequeno}
                                color={atrasada ? tema.vermelho : tema.destaqueTexto}
                              />
                            </QuadradoIcone>
                            <View style={{ flex: 1, gap: espaco.fino }}>
                              <Texto
                                literal
                                numberOfLines={1}
                                style={{
                                  color: tema.texto,
                                  fontSize: letra.titulo,
                                  fontWeight: peso.medio,
                                }}
                              >
                                {a.descricao}
                              </Texto>
                              <Texto literal numberOfLines={1} style={{ fontSize: letra.rotulo }}>
                                <Texto
                                  literal
                                  style={{ color: atrasada ? tema.vermelho : tema.textoSuave }}
                                >
                                  {detalheDaAgendada(a, hoje)}
                                </Texto>
                                <Texto literal style={{ color: tema.textoSuave }}>
                                  {" · "}
                                </Texto>
                                <Texto
                                  literal
                                  style={{
                                    color: a.tipo === "receita" ? tema.verde : tema.texto,
                                    fontWeight: peso.medio,
                                    ...numeros,
                                  }}
                                >
                                  {valorDe(a)}
                                </Texto>
                              </Texto>
                            </View>
                          </Toque>

                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: espaco.medio,
                            }}
                          >
                            <Botao
                              soIcone
                              tamanho="pequeno"
                              variante="secundario"
                              accessibilityLabel="Confirmar"
                              desativado={ocupada !== null}
                              carregando={ocupada === a.id}
                              style={{ backgroundColor: tema.suaveVerde }}
                              aoTocar={() => {
                                vibrarSucesso();
                                void confirmar(a);
                              }}
                            >
                              <Check size={icones.pequeno} color={tema.verde} />
                            </Botao>
                            <Botao
                              soIcone
                              tamanho="pequeno"
                              variante="neutro"
                              accessibilityLabel="Não aconteceu"
                              desativado={ocupada !== null}
                              style={{ backgroundColor: tema.superficie }}
                              aoTocar={() => void comOcupada(a, () => descartarDoSino(a))}
                            >
                              <X size={icones.pequeno} color={tema.textoSuave} />
                            </Botao>
                          </View>
                        </View>
                      </Fragment>
                    );
                  })}
                </View>
              </>
            )}

            {atrasos.length > 0 && (
              <>
                {comGrupos && <TituloGrupo titulo="Em atraso" />}
                {linhasDeLembretes}
              </>
            )}

            {futuras.length > 0 && (
              <>
                <TituloGrupo titulo="Agendadas" />
                <View
                  style={{
                    backgroundColor: tema.superficie2,
                    borderRadius: raio.pequeno,
                    paddingHorizontal: espaco.margem,
                    marginBottom: espaco.medio,
                  }}
                >
                  {futuras.map((a, i) => (
                    <Fragment key={a.id}>
                      {i > 0 && <FioDeLinha />}
                      <Toque
                        resposta="fundo"
                        accessibilityRole="button"
                        accessibilityLabel={`${a.descricao}, ${diaEMes(a.data)}, ${valorDe(a)}`}
                        onPress={() => {
                          pendente.current = () => {
                            setMenuItem(a);
                            setMenuAberto(true);
                          };
                          setAberta(false);
                        }}
                        style={{
                          minHeight: altura.linhaLista,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: espaco.bloco,
                          paddingVertical: espaco.medio,
                        }}
                      >
                        <QuadradoIcone fundo={tema.superficie}>
                          <CalendarClock size={icones.pequeno} color={tema.destaqueTexto} />
                        </QuadradoIcone>
                        <View style={{ flex: 1, gap: espaco.fino }}>
                          <Texto
                            literal
                            numberOfLines={1}
                            style={{
                              color: tema.texto,
                              fontSize: letra.titulo,
                              fontWeight: peso.medio,
                            }}
                          >
                            {a.descricao}
                          </Texto>
                          <Texto literal style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                            {diaEMes(a.data)}
                          </Texto>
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
                          {valorDe(a)}
                        </Texto>
                      </Toque>
                    </Fragment>
                  ))}
                </View>
              </>
            )}
          </View>
        )}
      </PainelFlutuante>

      {/* O menu das agendadas futuras só existe quando há futuras. */}
      {futuras.length > 0 && (
        <MenuAcoesItem
          aberta={menuAberto}
          aoFechar={() => setMenuAberto(false)}
          titulo={menuItem?.descricao ?? ""}
          acoes={
            menuItem
              ? [
                  {
                    rotulo: "Editar",
                    Icone: Pencil,
                    aoTocar: () => abrirAgendada(menuItem, "editar"),
                  },
                  {
                    rotulo: "Apagar",
                    Icone: Trash2,
                    tom: "perigo",
                    aoTocar: () => void apagarDoSino(menuItem),
                  },
                ]
              : []
          }
        />
      )}
    </>
  );
}
