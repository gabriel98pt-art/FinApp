import { useMemo } from "react";
import { Text, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { YearMonth } from "@partilhado/types";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import {
  celulasDoResumo,
  leituraDaCelula,
  partesDoRodape,
  totaisDoResumo,
  type CelulaResumo,
} from "@partilhado/utils/planeamento/textosPlaneamento";
import { useCartoes } from "../contagem";
import { comOpacidade, estiloVidro, numeros } from "../../componentes/base";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import { espaco, letra, raio, useTema, type Tema, peso } from "../../tema";
import { formatadoresDaAnalise } from "../analise/formatadores";
import Texto from "../../componentes/Texto";

/** O fundo e a cor do valor de uma célula, pelo tom (porte de `ResumoAnual.module.css`). */
function coresDaCelula(tema: Tema, tom: CelulaResumo["tom"]) {
  if (tom === "positiva") return { fundo: comOpacidade(tema.verde, 0.14), valor: tema.verde };
  if (tom === "negativa") return { fundo: tema.suaveVermelho, valor: tema.vermelho };
  return { fundo: tema.superficie2, valor: tema.textoSuave };
}

/** O resumo mensal em grelha (porte de `components/ResumoAnual.tsx`): receitas menos despesas de
 *  cada um dos `meses` recentes, com o total dos que já aconteceram em baixo. Os meses depois de
 *  hoje (só com `ate` no futuro) mostram um ponto e ficam fora dos totais. Só leitura. */
export default function ResumoAnual({
  meses,
  titulo,
  ate,
}: {
  meses: number;
  titulo?: string;
  /** Onde a janela termina; sem isto, no mês de hoje (como a aba Metas). */
  ate?: YearMonth;
}) {
  const tema = useTema();
  const moeda = useCfgStore((s) => s.cfg.currency);
  const discreto = useCfgStore((s) => s.cfg.modoDiscreto);
  const receitas = useReceitasStore((s) => s.itens);
  const despesas = useDespesasStore((s) => s.itens);
  const fixas = useDespesasFixasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  const parcelas = useParcelasStore((s) => s.itens);
  const cartoes = useCartoes();

  const celulas = useMemo(
    () =>
      celulasDoResumo(
        { receitas, despesas, fixas, veiculo, parcelas, cartoes },
        meses,
        ate,
        mesAtual(),
        hojeIso(),
      ),
    [receitas, despesas, fixas, veiculo, parcelas, cartoes, meses, ate],
  );
  const { exato, lidoExato } = formatadoresDaAnalise(moeda, discreto);
  const totais = totaisDoResumo(celulas);
  const visiveis = partesDoRodape(totais, exato);
  const lidas = partesDoRodape(totais, lidoExato);
  const corDoRodape = { verde: tema.verde, vermelho: tema.vermelho };

  return (
    <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
      {titulo ? (
        <Texto
          accessibilityRole="header"
          style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.forte }}
        >
          {titulo}
        </Texto>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.rotulo }}>
        {celulas.map((c) => {
          const cores = coresDaCelula(tema, c.tom);
          return (
            <View
              key={c.ym}
              testID="celula-resumo"
              accessible
              accessibilityLabel={leituraDaCelula(c, discreto)}
              style={{
                // Quatro por linha num telemóvel (a web usa colunas de pelo menos 76 px).
                flexBasis: "22%",
                flexGrow: 1,
                backgroundColor: cores.fundo,
                borderRadius: raio.pequeno,
                paddingVertical: espaco.medio,
                paddingHorizontal: espaco.pequeno,
                alignItems: "center",
                gap: espaco.fino,
                opacity: c.tom === "futura" ? 0.45 : 1,
              }}
            >
              <Texto
                style={{ color: tema.textoSuave, fontSize: letra.micro, fontWeight: peso.medio }}
              >
                {c.rotulo}
              </Texto>
              <Text
                numberOfLines={1}
                style={{
                  color: cores.valor,
                  fontSize: letra.rotulo,
                  fontWeight: peso.forte,
                  ...numeros,
                }}
              >
                {discreto && c.temValor ? VALOR_DISCRETO : c.texto}
              </Text>
            </View>
          );
        })}
      </View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          columnGap: espaco.bloco,
          rowGap: espaco.rotulo,
        }}
      >
        {visiveis.map((p, i) => (
          <Texto
            key={p.rotulo}
            accessibilityLabel={`${p.rotulo} ${lidas[i].valor}`}
            style={{ color: tema.textoSuave, fontSize: letra.rotulo }}
          >
            {`${p.rotulo} `}
            <Text style={{ color: corDoRodape[p.tom], fontWeight: peso.medio, ...numeros }}>
              {p.valor}
            </Text>
          </Texto>
        ))}
      </View>
    </View>
  );
}
