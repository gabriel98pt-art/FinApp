// Receitas (P3, editar e apagar na P4b): porte de `pages/Receitas.tsx`. Os quadros vêm de
// `kpisDeReceitas` (a mesma conta da web) e a lista é a de `ListaLancamentos`: tocar numa linha abre
// Editar e Apagar (`registo/acoesLancamento`). Registar é pelo «+» da barra.
import { useState } from "react";
import { TrendingUp } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import {
  indiceDaSemana,
  rotuloDaSemana,
  semanasDoMes,
} from "@partilhado/utils/datas-e-semanas/semanas";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { kpisDeReceitas } from "@partilhado/utils/lancamentos/kpisDeLista";
import { compararPorOrdem, ordemPorData, type Ordem } from "@partilhado/utils/lancamentos/ordem";
import ListaLancamentos from "../componentes/ListaLancamentos";
import Pagina from "../componentes/Pagina";
import { Kpis } from "../componentes/QuadroResumo";
import SeletorOrdem from "../componentes/SeletorOrdem";
import { AlternadorVisao, SeletorSemana, type Visao } from "../componentes/SeletorVisao";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { espaco } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import { kpiContraMesAnterior, kpiMedia } from "./textosKpi";
import { View } from "react-native";

export default function EcraReceitas({ recuo = 0 }: { recuo?: number }) {
  const moeda = useCfgStore((s) => s.cfg.currency);
  const diaInicioSemana = useCfgStore((s) => s.cfg.diaInicioSemana);
  const itens = useReceitasStore((s) => s.itens);
  const carregado = useReceitasStore((s) => s.carregado);
  const erro = useReceitasStore((s) => s.erro);
  const mes = useMesVisivelStore((s) => s.mes);

  // Nenhum dos dois persiste: sair do ecrã volta a «Mais recentes» e a «Mês».
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [visao, setVisao] = useState<Visao>("mes");

  const hoje = hojeIso();
  // Trocar de mês reposiciona na semana de hoje (ou na ponta mais perto dela).
  const semanas = semanasDoMes(mes, diaInicioSemana);
  const idxPadrao = indiceDaSemana(semanas, hoje);
  const [semanaIdx, setSemanaIdx] = useState(idxPadrao);
  const [mesDaSemana, setMesDaSemana] = useState(mes);
  if (mesDaSemana !== mes) {
    setMesDaSemana(mes);
    setSemanaIdx(idxPadrao);
  }
  const semana = semanas[Math.min(semanaIdx, semanas.length - 1)];
  const porSemana = visao === "semana" && semana !== undefined;
  const k = kpisDeReceitas(itens, mes, porSemana ? semana : undefined);

  return (
    <Pagina titulo="Receitas" style={{ paddingBottom: recuo }}>
      <Kpis
        recolher
        pagina="receitas"
        carregando={!carregado}
        kpis={[
          {
            rotulo: porSemana ? "Total da semana" : "Total do mês",
            chave: "Total do mês",
            valor: formatMoney(porSemana ? k.totalPeriodo : k.totalMes, moeda),
            sub: porSemana && semana ? rotuloDaSemana(semana) : undefined,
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

      <View style={{ gap: espaco.bloco }}>
        <CabecalhoSecao titulo="Movimentos">
          <AlternadorVisao valor={visao} aoMudar={setVisao} />
          <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
        </CabecalhoSecao>
        {visao === "semana" && (
          <SeletorSemana semanas={semanas} indice={semanaIdx} aoMudar={setSemanaIdx} />
        )}
        <ListaLancamentos
          // Trocar de mês, de ordem ou de semana remonta a lista e volta à primeira página.
          key={`${mes}-${ordem}-${visao}-${semanaIdx}`}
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
          aoEditar={(id) => editarLancamento("receita", id)}
          aoExcluir={(id) => void excluirLancamento("receita", id)}
          tom="verde"
          moeda={moeda}
          rotuloTotal="Total"
          total={k.totalPeriodo}
          // No mês o quadro de cima já diz o total; na semana o rodapé soma só a semana mostrada.
          comRodape={porSemana}
          vazio={
            porSemana && semana
              ? `Nenhuma receita em ${rotuloDaSemana(semana)}`
              : `Nenhuma receita em ${rotuloMes(mes)}`
          }
          vazioSub="Toque em + para registar."
          vazioIcone={TrendingUp}
        />
      </View>
    </Pagina>
  );
}
