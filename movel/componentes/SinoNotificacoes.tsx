// O sino do cabeçalho (porte de `components/NotificacoesSino.tsx`): quanto está vencido e por pagar,
// agora. A lista é o retrato do momento (`utils/dados/notificacoes.ts`, via o mesmo hook da web):
// sem «marcar como lido» e sem nada gravado. Paga-se a parcela ou a fatura e ela sai daqui.
import { Fragment, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Bell, BellOff, CreditCard, Layers, PiggyBank, Repeat } from "lucide-react-native";
import { useNotificacoes } from "@partilhado/hooks/useNotificacoes";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import type { Notificacao, TipoNotificacao } from "@partilhado/utils/dados/notificacoes";
import { alvo, espaco, letra, raio, useTema, peso, icones, altura } from "../tema";
import { FioDeLinha } from "../ecras/inicio/SecaoInicio";
import { estiloVidro, numeros } from "./base";
import BottomSheet from "./BottomSheet";
import EstadoVazio from "./EstadoVazio";
import Toque from "./Toque";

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

export default function SinoNotificacoes({ irPara }: { irPara: IrPara }) {
  const tema = useTema();
  const moeda = useCfgStore((s) => s.cfg.currency);
  const notificacoes = useNotificacoes();
  const [aberta, setAberta] = useState(false);
  // Navega-se só depois de a folha sair (o iOS falha se se mudar de ecrã a meio da saída).
  const pendente = useRef<(() => void) | null>(null);
  const n = notificacoes.length;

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
              <Text
                allowFontScaling={false}
                style={{
                  color: tema.fundo,
                  fontSize: letra.micro,
                  fontWeight: peso.forte,
                  ...numeros,
                }}
              >
                {n}
              </Text>
            </View>
          )}
        </View>
      </Toque>

      <BottomSheet
        tituloFixo
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Lembretes"
        // Uma lista longa não cabe numa folha que só ajusta a altura (essa não rola).
        tamanho={n > 5 ? "grande" : "conteudo"}
        aoFicarFechada={() => {
          const seguir = pendente.current;
          pendente.current = null;
          seguir?.();
        }}
      >
        {n === 0 ? (
          <EstadoVazio
            Icone={BellOff}
            mensagem="Tudo em dia"
            sub="Parcelas, fixas e faturas vencidas, e categorias que estouraram o orçamento, aparecem aqui."
          />
        ) : (
          // Uma lista só num cartão de vidro, linhas separadas por fio (como A pagar este mês).
          <View
            style={[
              estiloVidro(tema),
              { paddingHorizontal: espaco.margem, marginBottom: espaco.medio },
            ]}
          >
            {notificacoes.map((nt, i) => {
              const { Icone } = POR_TIPO[nt.tipo];
              const valor = `${nt.tipo === "orcamento" ? "+" : ""}${formatMoney(nt.valor, moeda)}`;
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
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                      style={{
                        width: icones.quadrado,
                        height: icones.quadrado,
                        borderRadius: 16,
                        backgroundColor: tema.suaveVermelho,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icone size={icones.pequeno} color={tema.vermelho} />
                    </View>
                    <View style={{ flex: 1, gap: espaco.fino }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: tema.texto,
                          fontSize: letra.titulo,
                          fontWeight: peso.forte,
                        }}
                      >
                        {nt.titulo}
                      </Text>
                      <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                        {detalheDaNotificacao(nt)}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: tema.texto,
                        fontSize: letra.titulo,
                        fontWeight: peso.medio,
                        ...numeros,
                      }}
                    >
                      {valor}
                    </Text>
                  </Toque>
                </Fragment>
              );
            })}
          </View>
        )}
      </BottomSheet>
    </>
  );
}
