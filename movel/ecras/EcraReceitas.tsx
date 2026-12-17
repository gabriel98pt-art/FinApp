// Receitas (P3, editar e apagar na P4b): porte de `pages/Receitas.tsx`. Os quadros vêm de
// `kpisDeReceitas` (a mesma conta da web) e a lista é a de `ListaLancamentos`: tocar numa linha abre
// Editar e Apagar (`registo/acoesLancamento`). Registar é pelo «+» da barra.
import { useState } from "react";
import { TrendingUp } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { kpisDeReceitas } from "@partilhado/utils/lancamentos/kpisDeLista";
import { compararPorOrdem, ordemPorData, type Ordem } from "@partilhado/utils/lancamentos/ordem";
import ListaLancamentos from "../componentes/ListaLancamentos";
import Pagina from "../componentes/Pagina";
import { Kpis } from "../componentes/QuadroResumo";
import SeletorOrdem from "../componentes/SeletorOrdem";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { espaco } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import { kpiContraMesAnterior, kpiMedia } from "./textosKpi";
import { View } from "react-native";

export default function EcraReceitas({ recuo = 0 }: { recuo?: number }) {
  const moeda = useCfgStore((s) => s.cfg.currency);
  const itens = useReceitasStore((s) => s.itens);
  const carregado = useReceitasStore((s) => s.carregado);
  const erro = useReceitasStore((s) => s.erro);
  const mes = useMesVisivelStore((s) => s.mes);

  // Não persiste: sair do ecrã volta a «Mais recentes».
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const k = kpisDeReceitas(itens, mes);

  return (
    <Pagina titulo="Receitas" style={{ paddingBottom: recuo }}>
      <Kpis
        recolher
        pagina="receitas"
        carregando={!carregado}
        kpis={[
          {
            rotulo: "Total do mês",
            valor: formatMoney(k.totalMes, moeda),
            tom: "verde",
          },
          {
            rotulo: "Maior fonte",
            valor: k.maiorFonte ? formatMoney(k.maiorFonte.valor, moeda) : "Nenhuma",
            sub: k.maiorFonte
              ? `${k.maiorFonte.nome} · ${k.maiorFonte.pct}%`
              : "sem receitas no mês",
          },
          // Do lado da receita, subir é bom.
          kpiContraMesAnterior({ ...k, moeda, subir: "bom" }),
          kpiMedia(k.media, moeda),
        ]}
      />

      <View style={{ gap: espaco.medio }}>
        <CabecalhoSecao titulo="Movimentos">
          <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
        </CabecalhoSecao>
        <ListaLancamentos
          // Trocar de mês ou de ordem remonta a lista e volta à primeira página.
          key={`${mes}-${ordem}`}
          itens={[...k.doPeriodo].sort(compararPorOrdem(ordem)).map((r) => ({
            id: r.id,
            descricao: r.descricao,
            valor: r.valor,
            data: r.data,
            etiqueta: r.nota ? `${r.fonte} · ${r.nota}` : r.fonte,
            categoria: r.fonte,
          }))}
          carregado={carregado}
          erro={erro}
          agruparPorDia={ordemPorData(ordem)}
          edicaoDireta
          aoEditar={(id) => editarLancamento("receita", id)}
          aoExcluir={(id) => void excluirLancamento("receita", id)}
          tom="verde"
          moeda={moeda}
          rotuloTotal="Total"
          total={k.totalPeriodo}
          // O quadro de cima já diz o total do mês: o rodapé repetiria a mesma soma.
          comRodape={false}
          vazio={`Nenhuma receita em ${rotuloMes(mes)}`}
          vazioSub="Toque em + para registar."
          vazioIcone={TrendingUp}
        />
      </View>
    </Pagina>
  );
}
