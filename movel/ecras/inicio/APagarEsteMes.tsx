import { View } from "react-native";
import { CreditCard, Receipt, Repeat, type LucideIcon } from "lucide-react-native";
import type { Cents, Currency, IsoDate } from "@partilhado/types";
import { rotuloDoVencimento } from "@partilhado/utils/cartoes-e-parcelas/compromissos";
import type { TipoVencimento, Vencimento } from "@partilhado/utils/cartoes-e-parcelas/vencimentos";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { numeros } from "../../componentes/base";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import { espaco, letra, raio, useTema, peso, icones, altura } from "../../tema";
import SecaoInicio, { FioDeLinha } from "./SecaoInicio";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";

const ICONE: Record<TipoVencimento, LucideIcon> = {
  fixa: Repeat,
  parcela: CreditCard,
  fatura: Receipt,
};

/** Quantas linhas se mostram; o total e a contagem são sempre de todos os pendentes. */
export const QUANTOS_A_PAGAR = 4;

/** «Próximos vencimentos» (porte de `components/APagarEsteMes.tsx`): o que está em atraso, com a
 *  data original, e depois o que vence a seguir, já ordenado e somado por `aPagarEsteMes`. Segue o mês REAL e não o do
 *  seletor. São previsões, nunca movimentos já realizados. Tocar numa linha abre o ecrã do item
 *  (a web não tem este toque; segue os destinos do sino). */
export default function APagarEsteMes({
  vencimentos,
  total,
  moeda,
  hoje,
  discreto,
  aoVerTodos,
  aoAbrir,
}: {
  vencimentos: Vencimento[];
  total: Cents;
  moeda: Currency;
  hoje: IsoDate;
  discreto: boolean;
  aoVerTodos: () => void;
  /** Tocar numa linha abre o ecrã onde o item se gere (fixa, parcela ou fatura). */
  aoAbrir: (tipo: TipoVencimento) => void;
}) {
  const tema = useTema();
  if (vencimentos.length === 0) return null;
  const n = vencimentos.length;
  return (
    <SecaoInicio
      titulo="Próximos vencimentos"
      verTodos="Ver todos"
      aoVerTodos={aoVerTodos}
      resumo={
        <Texto
          style={{
            marginTop: espaco.fino,
            color: tema.textoSuave,
            fontSize: letra.rotulo,
            ...numeros,
          }}
        >
          <Texto literal style={{ color: tema.texto, fontWeight: peso.medio }}>
            {discreto ? VALOR_DISCRETO : formatMoney(total, moeda)}
          </Texto>
          {` em ${n} ${n === 1 ? "pagamento" : "pagamentos"}`}
        </Texto>
      }
    >
      {vencimentos.slice(0, QUANTOS_A_PAGAR).map((v, i) => {
        const Icone = ICONE[v.tipo];
        const dia = rotuloDoVencimento(v.dia, hoje);
        // `vencimentos.ts` (partilhado com a web) devolve o detalhe em minúscula; a maiúscula é só daqui.
        const detalhe =
          v.tipo === "fixa"
            ? "Despesa fixa"
            : `${v.detalhe?.charAt(0).toUpperCase() ?? ""}${v.detalhe?.slice(1) ?? ""}`;
        const atraso = v.atrasado ? "Em atraso · " : "";
        const sub = `${atraso}${detalhe} · ${dia.texto}`;
        const valor = discreto ? VALOR_DISCRETO : formatMoney(v.valor, moeda);
        return (
          <View key={`${v.tipo}-${v.titulo}-${v.dia}-${i}`}>
            {i > 0 && <FioDeLinha />}
            <Toque
              resposta="fundo"
              accessibilityRole="button"
              accessibilityLabel={`${v.titulo}, ${sub}, ${discreto ? "valor oculto" : valor}`}
              onPress={() => aoAbrir(v.tipo)}
              style={{
                minHeight: altura.linhaLista,
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.bloco,
              }}
            >
              <View
                style={{
                  width: icones.quadrado,
                  height: icones.quadrado,
                  borderRadius: raio.pequeno,
                  backgroundColor: tema.superficie2,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icone size={icones.medio} color={tema.textoSuave} />
              </View>
              <View style={{ flex: 1 }}>
                <Texto
                  literal
                  numberOfLines={1}
                  style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}
                >
                  {v.titulo}
                </Texto>
                <Texto
                  literal
                  style={{ color: tema.textoSuave, fontSize: letra.rotulo, marginTop: espaco.fino }}
                >
                  {v.atrasado && (
                    <Texto style={{ color: tema.amarelo, fontWeight: peso.medio }}>Em atraso</Texto>
                  )}
                  {v.atrasado ? " · " : ""}
                  {detalhe} {"· "}
                  <Texto
                    literal
                    style={dia.perto ? { color: tema.amarelo, fontWeight: peso.leve } : undefined}
                  >
                    {dia.texto}
                  </Texto>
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
          </View>
        );
      })}
    </SecaoInicio>
  );
}
