// A lista da revisão, em três grupos recolhíveis (Atenção, Duplicatas, Prontos), 15 linhas de cada
// vez com «Ver mais» (porte de `ListaLinhasImportacao`). Atenção começa aberto; os outros dois,
// fechados. Com um filtro do topo escolhido, os grupos que ele mostra abrem sozinhos: filtrar e
// ainda ter de abrir o grupo seria um passo a mais. As linhas só mudam de grupo quando a pessoa
// acaba de mexer nelas (`statusDe` pode vir «congelado»; ver `EcraImportar`).
import { useState } from "react";
import { View } from "react-native";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import {
  GRUPOS,
  grupoDoStatus,
  plural,
  type GrupoLinha,
  type StatusLinha,
} from "@partilhado/pages/importar/agrupamento";
import type { FiltroImportacao } from "@partilhado/pages/importar/rotulos";
import type { Currency, LinhaAnalisada } from "@partilhado/types";
import { estiloVidro } from "../componentes/base";
import Botao from "../componentes/Botao";
import { ITENS_POR_PAGINA, itensVisiveis } from "../componentes/ListaLancamentos";
import { alvo, espaco, letra, useTema, peso, icones } from "../tema";
import LinhaDoExtrato from "./LinhaDoExtrato";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";

export default function ListaDoExtrato({
  linhas,
  filtro,
  statusDe,
  moeda,
  temContas,
  discreto,
  somenteLeitura,
  aoMarcar,
  aoAbrir,
}: {
  linhas: LinhaAnalisada[];
  filtro: FiltroImportacao;
  statusDe: (l: LinhaAnalisada) => StatusLinha;
  moeda: Currency;
  temContas: boolean;
  discreto: boolean;
  somenteLeitura: boolean;
  aoMarcar: (id: number, marcar: boolean) => void;
  aoAbrir: (id: number) => void;
}) {
  const tema = useTema();
  const [abertos, setAbertos] = useState<Record<GrupoLinha, boolean>>(
    () =>
      Object.fromEntries(GRUPOS.map((g) => [g.id, g.abertoPorPadrao])) as Record<
        GrupoLinha,
        boolean
      >,
  );
  const [paginas, setPaginas] = useState<Record<GrupoLinha, number>>({
    atencao: 1,
    duplicatas: 1,
    prontos: 1,
  });

  const visiveis = linhas.filter((l) => filtro === "todas" || statusDe(l) === filtro);
  const grupos = GRUPOS.map((g) => ({
    ...g,
    linhas: visiveis.filter((l) => grupoDoStatus(statusDe(l)) === g.id),
  })).filter((g) => g.linhas.length > 0);

  if (grupos.length === 0) {
    return (
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
        Nenhuma linha neste filtro
      </Texto>
    );
  }

  return (
    <View style={{ gap: espaco.bloco }}>
      {grupos.map((g) => {
        const aberto = filtro !== "todas" || abertos[g.id];
        const mostradas = itensVisiveis(g.linhas, paginas[g.id]);
        const Seta = aberto ? ChevronDown : ChevronRight;
        return (
          <View key={g.id} style={{ gap: espaco.medio }}>
            <Toque
              resposta="fundo"
              accessibilityRole="button"
              accessibilityLabel={`${g.rotulo}, ${plural(g.linhas.length, "linha", "linhas")}`}
              accessibilityState={{ expanded: aberto }}
              onPress={() => setAbertos((a) => ({ ...a, [g.id]: !aberto }))}
              style={{
                minHeight: alvo,
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.medio,
              }}
            >
              <Seta size={icones.pequeno} color={tema.textoSuave} />
              <Texto style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}>
                {g.rotulo}
              </Texto>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                {plural(g.linhas.length, "linha", "linhas")}
              </Texto>
            </Toque>
            {aberto ? (
              <>
                <View
                  style={[
                    estiloVidro(tema),
                    { paddingHorizontal: espaco.margem, paddingVertical: espaco.fino },
                  ]}
                >
                  {mostradas.map((l, i) => (
                    <LinhaDoExtrato
                      key={l.id}
                      l={l}
                      moeda={moeda}
                      temContas={temContas}
                      status={statusDe(l)}
                      primeira={i === 0}
                      discreto={discreto}
                      somenteLeitura={somenteLeitura}
                      aoMarcar={aoMarcar}
                      aoAbrir={aoAbrir}
                    />
                  ))}
                </View>
                {g.linhas.length > mostradas.length && (
                  <Botao
                    variante="neutro"
                    tamanho="normal"
                    style={{ alignSelf: "center" }}
                    aoTocar={() => setPaginas((p) => ({ ...p, [g.id]: p[g.id] + 1 }))}
                    accessibilityLabel={`Ver mais, mais ${Math.min(ITENS_POR_PAGINA, g.linhas.length - mostradas.length)} linhas`}
                  >
                    Ver mais
                  </Botao>
                )}
              </>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
