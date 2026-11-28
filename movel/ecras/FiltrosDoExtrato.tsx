// Os quatro contadores do topo da revisão («N revisar · N duplicatas · N novos · N prontos»), que
// também filtram a lista (porte de `ImportacaoFiltros`). Cada um liga e desliga; escolher o que já
// está escolhido volta a mostrar tudo. Desativado quando é 0. Um filtro abre o grupo que mostra.
import { View } from "react-native";
import { SEGMENTOS, type StatusLinha } from "@partilhado/pages/importar/agrupamento";
import type { FiltroImportacao } from "@partilhado/pages/importar/rotulos";
import { numeros } from "../componentes/base";
import { alvo, espaco, letra, raio, useTema, type Tema, peso } from "../tema";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

/** A cor do ponto de cada estado: a mesma ideia da web (atenção, duplicata, novo, pronto). */
const corDoPonto = (tema: Tema): Record<StatusLinha, string> => ({
  atencao: tema.amarelo,
  duplicata: tema.destaque,
  novo: tema.textoSuave,
  pronto: tema.verde,
});

export default function FiltrosDoExtrato({
  contagem,
  filtro,
  aoMudar,
}: {
  contagem: Record<StatusLinha, number>;
  filtro: FiltroImportacao;
  aoMudar: (filtro: FiltroImportacao) => void;
}) {
  const tema = useTema();
  const cores = corDoPonto(tema);
  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={adaptarAoIdioma("Filtrar linhas por estado")}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        columnGap: espaco.medio,
        rowGap: espaco.pequeno,
      }}
    >
      {SEGMENTOS.map((g) => {
        const n = contagem[g.id];
        const ativo = filtro === g.id;
        const texto = `${n} ${g.rotulo(n)}`;
        return (
          <Toque
            resposta="encolher"
            key={g.id}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo, disabled: n === 0 && !ativo }}
            disabled={n === 0 && !ativo}
            onPress={() => aoMudar(ativo ? "todas" : g.id)}
            style={{
              minHeight: alvo,
              flexDirection: "row",
              alignItems: "center",
              gap: espaco.rotulo,
              paddingHorizontal: espaco.bloco,
              borderRadius: raio.capsula,
              backgroundColor: ativo ? tema.botao : tema.superficie2,
              opacity: n === 0 && !ativo ? 0.5 : 1,
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: cores[g.id] }} />
            <Texto
              style={{
                color: ativo ? tema.sobreBotao : tema.texto,
                fontSize: letra.corpo,
                fontWeight: peso.medio,
                ...numeros,
              }}
            >
              {texto}
            </Texto>
          </Toque>
        );
      })}
    </View>
  );
}
