// Calendário (P3, só leitura): porte de `pages/Calendario.tsx`, a aba Calendário do Planeamento. Os números vêm de
// `resumoDoCalendario` (a mesma conta da web): fixas, parcelas e faturas por vencer mais os
// eventos manuais. Como a web, o «+» regista um evento (`FolhaEvento`) e tocar num evento do dia
// abre o menu com Apagar (pergunta antes). O menu só abre depois de a folha do dia sair: duas folhas
// nativas ao mesmo tempo falham no iOS.
import { useMemo, useState } from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";
import { CalendarDays, Plus, Trash2 } from "lucide-react-native";
import { useDadosFatura } from "@partilhado/hooks/useDadosFatura";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { resumoDoCalendario } from "@partilhado/utils/cartoes-e-parcelas/compromissos";
import type { TipoVencimento } from "@partilhado/utils/cartoes-e-parcelas/vencimentos";
import {
  diasDoGrid,
  eventosDoDia,
  rotulosDiasSemana,
} from "@partilhado/utils/datas-e-semanas/calendario";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import AvisoDados from "../componentes/AvisoDados";
import Botao from "../componentes/Botao";
import MenuAcoesItem from "../componentes/MenuAcoesItem";
import { adaptarAoIdioma } from "../idioma/idioma";
import { excluirEvento } from "../registo/acoesEvento";
import FolhaEvento from "./planeamento/FolhaEvento";
import BottomSheet from "../componentes/BottomSheet";
import { estiloVidro, numeros } from "../componentes/base";
import EstadoVazio from "../componentes/EstadoVazio";
import { Kpis } from "../componentes/QuadroResumo";
import { useLetraGrande } from "../componentes/useLetraGrande";
import { espaco, icones, letra, raio, useTema, type Tema, peso } from "../tema";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";

/** A cor de cada tipo de compromisso (as da web: roxo, vermelho e acento). */
function corDoTipo(tema: Tema, tipo: TipoVencimento): string {
  return { fixa: tema.roxo, parcela: tema.vermelho, fatura: tema.destaque }[tipo];
}

function Ponto({ cor }: { cor: string }) {
  return <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: cor }} />;
}

/** «15/07». */
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default function SecaoCalendario() {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const eventos = useEventosStore((s) => s.itens);
  const carregado = useEventosStore((s) => s.carregado);
  const erro = useEventosStore((s) => s.erro);
  const dados = useDadosFatura();
  const mes = useMesVisivelStore((s) => s.mes);
  const [dia, setDia] = useState<string | null>(null);
  const [folhaAberta, setFolhaAberta] = useState(false);
  // O evento do menu fica guardado ao fechar: o título não some na saída.
  const [menuId, setMenuId] = useState<string | null>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const [menuDepois, setMenuDepois] = useState(false);
  const eventoDoMenu = eventos.find((e) => e.id === menuId);

  // Trocar de mês no topo fecha o detalhe do dia: ele já não está no mês exibido.
  const [mesDoDia, setMesDoDia] = useState(mes);
  if (mesDoDia !== mes) {
    setMesDoDia(mes);
    if (dia) setDia(null);
  }

  const hoje = hojeIso();
  const mesReal = mesAtual();
  const r = useMemo(
    () => resumoDoCalendario({ mes, eventos, dados, cfg, mesReal, hoje }),
    [mes, eventos, dados, cfg, mesReal, hoje],
  );
  const grid = diasDoGrid(mes, cfg.diaInicioSemana);
  const semanas: (typeof grid)[] = [];
  for (let i = 0; i < grid.length; i += 7) semanas.push(grid.slice(i, i + 7));
  const vencimentosDoDia = dia ? (r.vencimentosPorDia.get(dia) ?? []) : [];
  const eventosDoDiaSel = dia ? eventosDoDia(eventos, dia) : [];

  /** Uma linha de vencimento ou evento, no cartão de vidro (`.item` da web). */
  const linha = (
    chave: string,
    titulo: string,
    detalhe: string | undefined,
    valor: number | undefined,
    tipo?: TipoVencimento,
    data?: string,
    aoTocar?: () => void,
  ) => {
    const rotulo = [
      titulo,
      data ? ddmm(data) : null,
      detalhe,
      valor !== undefined ? formatMoney(valor, moeda) : null,
    ]
      .filter(Boolean)
      .join(", ");
    const estilo: StyleProp<ViewStyle> = [
      estiloVidro(tema),
      {
        // Letra muito grande: o valor passa para baixo do título, que assim não fica sem largura.
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "flex-start" : "center",
        justifyContent: "space-between",
        gap: letraGrande ? espaco.fino : espaco.bloco,
        paddingVertical: espaco.bloco,
        paddingHorizontal: espaco.margem,
      },
    ];
    const conteudo = (
      <>
        <View style={letraGrande ? undefined : { flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.rotulo }}>
            {tipo && <Ponto cor={corDoTipo(tema, tipo)} />}
            <Text
              style={{
                flexShrink: 1,
                color: tema.texto,
                fontSize: letra.titulo,
                fontWeight: peso.forte,
              }}
            >
              {titulo}
            </Text>
          </View>
          {(data || detalhe) && (
            <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
              {data ? ddmm(data) : ""}
              {data && detalhe ? " · " : ""}
              {detalhe ?? ""}
            </Text>
          )}
        </View>
        {valor !== undefined && (
          <Text
            style={{
              color: tema.texto,
              fontSize: letra.titulo,
              fontWeight: peso.forte,
              ...numeros,
            }}
          >
            {formatMoney(valor, moeda)}
          </Text>
        )}
      </>
    );
    // Só os eventos se tocam (abrem o menu); os vencimentos são só para ver.
    return aoTocar ? (
      <Toque
        key={chave}
        resposta="fundo"
        onPress={aoTocar}
        accessibilityRole="button"
        accessibilityHint={adaptarAoIdioma("Abre as ações")}
        accessibilityLabel={rotulo}
        style={estilo}
      >
        {conteudo}
      </Toque>
    ) : (
      <View key={chave} accessible accessibilityLabel={rotulo} style={estilo}>
        {conteudo}
      </View>
    );
  };

  return (
    <>
      {/* Só o «+», no corpo da página, como a web (o cabeçalho não recebe botões de criar). */}
      <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
        <Botao
          variante="secundario"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Registar evento")}
          aoTocar={() => setFolhaAberta(true)}
        >
          <Plus size={icones.medio} color={tema.texto} />
        </Botao>
      </View>

      <Kpis
        kpis={[
          {
            rotulo: `A pagar em ${rotuloMes(mes)}`,
            valor: formatMoney(r.aPagarNoMes, moeda),
            sub:
              r.qtdNoMes === 0
                ? "nada por vencer neste mês"
                : `${r.qtdNoMes} compromisso${r.qtdNoMes > 1 ? "s" : ""} em aberto`,
            tom: "amarelo",
          },
          {
            rotulo: `Vence até ${ddmm(r.limite7)}`,
            valor: formatMoney(r.aPagar7, moeda),
            sub: r.qtd7 === 0 ? "nada a vencer" : `${r.qtd7} compromisso${r.qtd7 > 1 ? "s" : ""}`,
            tom: "amarelo",
          },
        ]}
      />

      <View style={[estiloVidro(tema), { padding: espaco.bloco }]}>
        <View style={{ flexDirection: "row", marginBottom: espaco.rotulo }}>
          {rotulosDiasSemana(cfg.diaInicioSemana).map((d, i) => (
            <Text
              key={i}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                flex: 1,
                textAlign: "center",
                color: tema.textoSuave,
                fontSize: letra.micro,
                fontWeight: peso.forte,
              }}
            >
              {d}
            </Text>
          ))}
        </View>
        <View style={{ gap: espaco.fino }}>
          {semanas.map((semana, s) => (
            <View key={s} style={{ flexDirection: "row", gap: espaco.fino }}>
              {semana.map(({ data, foraDoMes }) => {
                const numero = parseInt(data.slice(8, 10), 10);
                const temEvento = r.diasComEvento.has(data);
                const doDia = r.vencimentosPorDia.get(data) ?? [];
                const tipos = [...new Set(doDia.map((v) => v.tipo))];
                const ehHoje = data === hoje;
                return (
                  <Toque
                    resposta="encolher"
                    key={data}
                    onPress={() => setDia(data)}
                    accessibilityRole="button"
                    // Os pontos são desenho: a informação toda vai no nome acessível.
                    accessibilityLabel={[
                      `Dia ${numero}`,
                      foraDoMes ? "de outro mês" : null,
                      ehHoje ? "hoje" : null,
                      doDia.length > 0
                        ? `${doDia.length} vencimento${doDia.length > 1 ? "s" : ""}`
                        : null,
                      temEvento ? "com evento" : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    style={({ pressed }) => ({
                      flex: 1,
                      aspectRatio: 1,
                      minHeight: 40,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: raio.pequeno,
                      backgroundColor: ehHoje
                        ? tema.destaque
                        : pressed
                          ? tema.superficie2
                          : "transparent",
                      opacity: foraDoMes ? 0.45 : 1,
                    })}
                  >
                    <Text
                      style={{
                        color: ehHoje
                          ? tema.sobreDestaque
                          : foraDoMes
                            ? tema.textoSuave
                            : tema.texto,
                        fontSize: letra.corpo,
                        fontWeight: ehHoje ? peso.forte : peso.medio,
                      }}
                    >
                      {numero}
                    </Text>
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                      style={{
                        position: "absolute",
                        bottom: 4,
                        left: 0,
                        right: 0,
                        flexDirection: "row",
                        justifyContent: "center",
                        gap: espaco.fino,
                      }}
                    >
                      {temEvento && <Ponto cor={ehHoje ? tema.fundo : tema.amarelo} />}
                      {tipos.map((t) => (
                        <Ponto key={t} cor={ehHoje ? tema.fundo : corDoTipo(tema, t)} />
                      ))}
                    </View>
                  </Toque>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: espaco.medio }}>
        <Texto
          accessibilityRole="header"
          style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
        >
          Próximos 7 dias
        </Texto>
        {r.itens7.length === 0 ? (
          <Texto
            style={{
              color: tema.textoSuave,
              fontSize: letra.corpo,
              textAlign: "center",
              padding: espaco.margem,
            }}
          >
            Nada agendado nos próximos 7 dias
          </Texto>
        ) : (
          r.itens7.map((it) => linha(it.chave, it.titulo, it.detalhe, it.valor, it.tipo, it.data))
        )}
      </View>

      {erro ? (
        <AvisoDados mensagem="O calendário pode estar incompleto: compromissos e eventos podem faltar." />
      ) : (
        carregado &&
        eventos.length === 0 && (
          <EstadoVazio
            Icone={CalendarDays}
            mensagem="Ainda não há eventos"
            sub="Toque em + para registar."
          />
        )
      )}

      <BottomSheet
        aberta={dia !== null}
        aoFechar={() => setDia(null)}
        aoFicarFechada={() => {
          if (!menuDepois) return;
          setMenuDepois(false);
          setMenuAberto(true);
        }}
        titulo={dia ? ddmm(dia) : ""}
        tamanho={vencimentosDoDia.length + eventosDoDiaSel.length > 3 ? "grande" : "conteudo"}
      >
        <View style={{ gap: espaco.medio, paddingBottom: espaco.margem }}>
          {vencimentosDoDia.map((v, i) =>
            linha(`${v.tipo}-${i}`, v.titulo, v.detalhe, v.valor, v.tipo),
          )}
          {eventosDoDiaSel.length === 0 ? (
            <Texto
              style={{
                color: tema.textoSuave,
                fontSize: letra.corpo,
                textAlign: "center",
                padding: espaco.margem,
              }}
            >
              {vencimentosDoDia.length > 0
                ? "Nenhum evento manual neste dia"
                : "Nenhum evento neste dia"}
            </Texto>
          ) : (
            eventosDoDiaSel.map((e) =>
              linha(e.id, e.titulo, e.descricao, e.valor, undefined, undefined, () => {
                setMenuId(e.id);
                setMenuDepois(true);
                setDia(null);
              }),
            )
          )}
        </View>
      </BottomSheet>

      <MenuAcoesItem
        aberta={menuAberto && eventoDoMenu !== undefined}
        aoFechar={() => setMenuAberto(false)}
        titulo={eventoDoMenu?.titulo ?? ""}
        acoes={
          eventoDoMenu
            ? [
                {
                  rotulo: "Apagar",
                  Icone: Trash2,
                  aoTocar: () => void excluirEvento(eventoDoMenu.id),
                  tom: "perigo",
                },
              ]
            : []
        }
      />
      <FolhaEvento aberta={folhaAberta} aoFechar={() => setFolhaAberta(false)} />
    </>
  );
}
