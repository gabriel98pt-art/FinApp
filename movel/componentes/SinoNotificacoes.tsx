// O sino do cabeçalho (porte de `components/NotificacoesSino.tsx`): quanto está vencido e por pagar,
// agora. A lista é o retrato do momento (`utils/dados/notificacoes.ts`, via o mesmo hook da web):
// sem «marcar como lido» e sem nada gravado. Paga-se a parcela ou a fatura e ela sai daqui.
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Bell, BellOff, CreditCard, Layers, PiggyBank, Repeat } from "lucide-react-native";
import { useNotificacoes } from "@partilhado/hooks/useNotificacoes";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import type { Notificacao, TipoNotificacao } from "@partilhado/utils/dados/notificacoes";
import { alvo, espaco, letra, raio, useTema, peso, icones, altura } from "../tema";
import { numeros } from "./base";
import BottomSheet from "./BottomSheet";
import EstadoVazio from "./EstadoVazio";
import Toque from "./Toque";

/** Para onde cada tipo leva (nomes de rotas de `app/(conta)/(abas)/`) e o ícone na lista. */
export const POR_TIPO: Record<TipoNotificacao, { rota: string; Icone: typeof Bell }> = {
  parcela: { rota: "cartoes", Icone: Layers },
  fixa: { rota: "despesas", Icone: Repeat },
  fatura: { rota: "cartoes", Icone: CreditCard },
  orcamento: { rota: "planeamento", Icone: PiggyBank },
};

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

export default function SinoNotificacoes({ irPara }: { irPara: (rota: string) => void }) {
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
                top: -6,
                right: -7,
                minWidth: 14,
                height: 14,
                paddingHorizontal: espaco.fino,
                borderRadius: raio.capsula,
                backgroundColor: tema.vermelho,
                borderWidth: 2,
                borderColor: tema.fundo,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {/* O selo tem tamanho fixo (14): o número dentro não cresce com a letra do sistema. */}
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
          <View style={{ gap: espaco.rotulo, paddingBottom: espaco.medio }}>
            {notificacoes.map((nt) => {
              const { rota, Icone } = POR_TIPO[nt.tipo];
              const valor = `${nt.tipo === "orcamento" ? "+" : ""}${formatMoney(nt.valor, moeda)}`;
              return (
                <Toque
                  resposta="fundo"
                  key={nt.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${nt.titulo}, ${detalheDaNotificacao(nt)}, ${valor}`}
                  onPress={() => {
                    pendente.current = () => irPara(rota);
                    setAberta(false);
                  }}
                  style={{
                    minHeight: altura.linhaLista,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: espaco.bloco,
                    paddingVertical: espaco.bloco,
                    paddingHorizontal: espaco.margem,
                    backgroundColor: tema.superficie,
                    borderWidth: 1,
                    borderColor: tema.contorno,
                    borderRadius: raio.cartao,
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
                      style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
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
              );
            })}
          </View>
        )}
      </BottomSheet>
    </>
  );
}
