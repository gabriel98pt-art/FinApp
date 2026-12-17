// A folha «Número em destaque» (P9b), porte de `pages/definicoes/FolhaKpiDestaque.tsx`: por página,
// qual KPI o quadro de resumo mostra grande. Cada página é um radiogrupo de pílulas (alvo de 44);
// a escolha de quem nunca escolheu é a de `chaveEmDestaque` (a antiga `kpisMobile` ou o 1.º).
// A CHAVE guardada é o `rotulo` de `KPIS_POR_PAGINA`; o texto da pílula é `textos[chave]` ou a chave.
import { View } from "react-native";
import { KPIS_POR_PAGINA, type KpisDaPagina } from "@partilhado/constants/kpis";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { chaveEmDestaque } from "@partilhado/utils/planeamento/kpis";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import { alvo, espaco, letra, raio, useTema, peso } from "../../tema";
import { escolherDestaque } from "../../registo/registarPersonalizacao";
import { useAlteracao } from "./useAlteracao";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";

/** Uma página: o nome e as pílulas. Um pedido de cada vez POR PÁGINA (as pílulas dela desligam). */
function GrupoDestaque({ pagina }: { pagina: KpisDaPagina }) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const gravar = useAlteracao();
  const atual = chaveEmDestaque(pagina.id, pagina.rotulos, cfg);
  return (
    <View style={{ gap: espaco.medio }}>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo, fontWeight: peso.forte }}>
        {pagina.titulo}
      </Texto>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={pagina.titulo}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}
      >
        {pagina.rotulos.map((chave) => {
          const ativo = atual === chave;
          const texto = pagina.textos?.[chave] ?? chave;
          return (
            <Toque
              resposta="encolher"
              key={chave}
              accessibilityRole="radio"
              accessibilityLabel={texto}
              accessibilityState={{ checked: ativo, disabled: gravar.emCurso }}
              disabled={gravar.emCurso}
              onPress={() => void gravar.alterar((uid) => escolherDestaque(uid, pagina.id, chave))}
              style={{
                minHeight: alvo,
                paddingHorizontal: espaco.margem,
                justifyContent: "center",
                borderRadius: raio.capsula,
                backgroundColor: ativo ? tema.destaque : tema.superficie2,
                opacity: gravar.emCurso ? 0.6 : 1,
              }}
            >
              <Texto
                style={{
                  color: ativo ? tema.sobreDestaque : tema.textoSuave,
                  fontSize: letra.rotulo,
                  fontWeight: peso.forte,
                }}
              >
                {texto}
              </Texto>
            </Toque>
          );
        })}
      </View>
    </View>
  );
}

export default function FolhaKpiDestaque({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Número em destaque"
      tamanho="grande"
    >
      <View style={{ gap: espaco.secao, paddingBottom: espaco.margem }}>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
          Cada página mostra todos os seus números num quadro só: escolha qual deles aparece grande.
        </Texto>
        {KPIS_POR_PAGINA.map((pagina) => (
          <GrupoDestaque key={pagina.id} pagina={pagina} />
        ))}
      </View>
    </EcraSobreposto>
  );
}
