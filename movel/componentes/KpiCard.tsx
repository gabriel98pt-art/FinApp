import { View } from "react-native";
import type { TomKpi } from "@partilhado/utils/planeamento/kpis";
import { alvo, espaco, letra, useTema, type Tema, peso } from "../tema";
import { numeros } from "./base";
import { useLetraGrande } from "./useLetraGrande";
import { useValorVivo } from "./useValorVivo";
import Toque from "./Toque";
import Texto from "./Texto";

export type { TomKpi };

export interface PropsKpi {
  rotulo: string;
  /** Identidade do KPI para a escolha do número em destaque, só precisa quando o `rotulo`
   *  muda de texto conforme o estado do ecrã. */
  chave?: string;
  valor: string;
  /** Linha pequena por baixo do rótulo (o detalhe do valor). */
  sub?: string;
  tom?: TomKpi;
  /** Modo discreto: o valor não se vê; o rótulo continua legível. */
  discreto?: boolean;
  /** O valor não é dinheiro (uma percentagem, «—», «Definir»): o modo discreto não o esconde. */
  semEuros?: boolean;
  /** Torna o KPI um botão, com o mesmo desenho. */
  aoClicar?: () => void;
}

/** A cor do VALOR de um KPI (`COR_DO_TOM` da web, que usa variáveis CSS). */
export function corDoTom(tema: Tema, tom: TomKpi): string {
  return {
    neutro: tema.texto,
    acento: tema.destaqueTexto,
    verde: tema.verde,
    vermelho: tema.vermelho,
    amarelo: tema.amarelo,
    // O tom do TVDE ainda existe no tipo partilhado (a web usa-o); a nativa já não o produz.
    tvde: tema.texto,
  }[tom];
}

/** O que se mostra no lugar de um valor no modo discreto. */
export const VALOR_DISCRETO = "••••";

/** Um KPI na forma pequena (porte de `src/components/KpiCard.tsx`): uma linha com o rótulo e o
 *  detalhe à esquerda e o valor à direita, sob um fio fino. O rótulo quebra se precisar; o
 *  valor nunca. */
export default function KpiCard({
  rotulo,
  valor,
  sub,
  tom = "neutro",
  discreto: discretoPedido = false,
  semEuros = false,
  aoClicar,
}: PropsKpi) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const discreto = discretoPedido && !semEuros;
  const mostrado = discreto ? VALOR_DISCRETO : valor;
  const exibido = useValorVivo(mostrado, discreto);
  const conteudo = (
    <>
      <View style={letraGrande ? { gap: espaco.fino } : { flex: 1, gap: espaco.fino }}>
        <Texto
          // Letra muito grande: uma só linha que encolhe até 60%, em vez de partir uma palavra
          // comprida a meio («Abastecimento / s»).
          numberOfLines={letraGrande ? 1 : undefined}
          adjustsFontSizeToFit={letraGrande}
          minimumFontScale={0.6}
          style={{ color: tema.texto, fontSize: letra.corpo }}
        >
          {rotulo}
        </Texto>
        {sub ? (
          <Texto literal style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
            {discreto ? VALOR_DISCRETO : sub}
          </Texto>
        ) : null}
      </View>
      <Texto
        literal
        numberOfLines={1}
        // Letra enorme (AX5) e um valor de 6 dígitos não cabem numa linha: encolhe em vez de «…».
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={{
          color: corDoTom(tema, tom),
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          ...numeros,
        }}
      >
        {exibido}
      </Texto>
    </>
  );
  const estilo = {
    minHeight: alvo,
    // Com letra muito grande o valor fica por baixo do rótulo, que assim não parte a meio.
    flexDirection: letraGrande ? "column" : "row",
    alignItems: letraGrande ? "flex-start" : "center",
    justifyContent: "space-between",
    gap: espaco.bloco,
    paddingVertical: espaco.medio,
    borderTopWidth: 1,
    borderTopColor: tema.separador,
  } as const;

  // O valor lê-se com o rótulo; no modo discreto o leitor de ecrã também não o diz.
  const nome = `${rotulo}: ${discreto ? "valor oculto" : valor}`;
  return aoClicar ? (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={nome}
      onPress={aoClicar}
      style={estilo}
    >
      {conteudo}
    </Toque>
  ) : (
    <View accessible accessibilityLabel={nome} style={estilo}>
      {conteudo}
    </View>
  );
}
