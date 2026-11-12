// Veículo (P8a, SÓ LEITURA): porte de `pages/Veiculo.tsx` para o mês do cabeçalho. Quatro quadros
// (Gasto do mês, Abastecimentos, Despesas, Km no mês), as 5 abas (Resumo, Abastecimentos,
// Despesas, Fixas, Km) e, nos Abastecimentos, Mês ou Semana. Não há nenhum botão que escreva (nem o
// «+», nem marcar paga, nem locais, nem mover): registar um abastecimento ou uma despesa continua a
// ser pelo «+» da barra de abas (P4f). Os números e os textos vêm de `textosVeiculo` (lógica pura,
// provada contra a web em `testes/casosVeiculo.ts`); aqui só se desenha. Com `cfg.showVeiculo`
// desligado vai para o Início, como a web (`RotaVeiculo`).
import { useState } from "react";
import { Redirect } from "expo-router";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { indiceDaSemana, semanasDoMes } from "@partilhado/utils/datas-e-semanas/semanas";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import {
  ABAS_VEICULO,
  kpisDoVeiculo,
  linhasDoVeiculo,
  vazioParaLeitura,
  type AbaVeiculo,
  type VisaoCargas,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import AvisoDados from "../componentes/AvisoDados";
import Pagina from "../componentes/Pagina";
import { Kpis } from "../componentes/QuadroResumo";
import Segmentado from "../componentes/Segmentado";
import SecaoAbastecimentos from "./veiculo/SecaoAbastecimentos";
import SecaoDespesasVeiculo from "./veiculo/SecaoDespesasVeiculo";
import SecaoFixasVeiculo from "./veiculo/SecaoFixasVeiculo";
import SecaoKm from "./veiculo/SecaoKm";
import SecaoResumo from "./veiculo/SecaoResumo";
import { formatadoresDoVeiculo } from "./veiculo/formatadores";

const OPCOES = ABAS_VEICULO.map(([valor, rotulo]) => ({ valor, rotulo }));

export default function EcraVeiculo(props: {
  recuo?: number;
  /** A aba em que abrir («Ver em Veículo» do extrato: Abastecimentos ou Despesas). */
  abaInicial?: AbaVeiculo;
  /** Muda a cada pedido novo: com o ecrã já montado, repete a mesma aba mesmo que a pessoa a tenha
   *  trocado entretanto. */
  pedidoDeAba?: string;
}) {
  const showVeiculo = useCfgStore((s) => s.cfg.showVeiculo);
  const cfgCarregada = useCfgStore((s) => s.carregado);
  // Enquanto a configuração carrega não redireciona (a de omissão tem o Veículo ligado).
  if (cfgCarregada && !showVeiculo) return <Redirect href="/" />;
  return <ConteudoVeiculo {...props} />;
}

function ConteudoVeiculo({
  recuo = 0,
  abaInicial,
  pedidoDeAba,
}: {
  recuo?: number;
  abaInicial?: AbaVeiculo;
  pedidoDeAba?: string;
}) {
  const cfg = useCfgStore((s) => s.cfg);
  const dados = useVeiculoStore((s) => s.dados);
  const carregado = useVeiculoStore((s) => s.carregado);
  const erro = useVeiculoStore((s) => s.erro);
  const mes = useMesVisivelStore((s) => s.mes);
  const mesReal = mesAtual();
  const hoje = hojeIso();

  const [aba, setAba] = useState<AbaVeiculo>(abaInicial ?? "resumo");
  // Um pedido novo de aba (ecrã já montado) muda a aba na hora, sem efeito ("ajustar durante o render").
  const [pedidoVisto, setPedidoVisto] = useState(pedidoDeAba);
  if (pedidoDeAba !== pedidoVisto) {
    setPedidoVisto(pedidoDeAba);
    if (abaInicial) setAba(abaInicial);
  }

  // Mês ou Semana nos Abastecimentos: já nasce na semana de hoje e trocar de mês reposiciona-a.
  const [visao, setVisao] = useState<VisaoCargas>("mes");
  const semanas = semanasDoMes(mes, cfg.diaInicioSemana);
  const idxPadrao = indiceDaSemana(semanas, hoje);
  const [semanaIdx, setSemanaIdx] = useState(idxPadrao);
  const [mesDaSemana, setMesDaSemana] = useState(mes);
  if (mesDaSemana !== mes) {
    setMesDaSemana(mes);
    setSemanaIdx(idxPadrao);
  }
  const semana = semanas[Math.min(semanaIdx, semanas.length - 1)];

  const moeda = cfg.currency;
  // O modo discreto dos quadros é do próprio `Kpis` (lê a configuração): aqui o dinheiro vai por inteiro.
  const kpis = kpisDoVeiculo({
    dados,
    mes,
    mesReal,
    hoje,
    formatar: (c) => formatMoney(c, moeda),
    // O segundo quadro acompanha a lista só na aba Abastecimentos com a vista Semana.
    semana: aba === "cargas" && visao === "semana" ? semana : undefined,
  });
  const { linhas, vazio } = linhasDoVeiculo({
    aba,
    dados,
    mes,
    mesReal,
    hoje,
    visao,
    semana,
    formatadores: formatadoresDoVeiculo(moeda, cfg.modoDiscreto),
  });
  // A nativa só lê: sem as frases da web que mandam usar as abas ou «o botão acima».
  const secao = { linhas, vazio: vazioParaLeitura(vazio), carregado };

  return (
    <Pagina titulo="Veículo" style={{ paddingBottom: recuo }}>
      <Kpis pagina="veiculo" kpis={kpis} />
      {/* Cinco abas não cabem na largura com «Abastecimentos» inteiro: a fila rola, como na web. */}
      <Segmentado rolavel rotulo="Veículo" opcoes={OPCOES} valor={aba} aoMudar={setAba} />
      {/* As cinco abas vêm da mesma store: o aviso é um só, acima delas. */}
      {erro && <AvisoDados />}
      {aba === "resumo" && <SecaoResumo {...secao} />}
      {aba === "cargas" && (
        <SecaoAbastecimentos
          {...secao}
          tipoVeiculo={cfg.tipoVeiculo}
          visao={visao}
          aoMudarVisao={setVisao}
          semanas={semanas}
          semanaIdx={Math.min(semanaIdx, semanas.length - 1)}
          aoMudarSemana={setSemanaIdx}
          locais={cfg.locaisCarregamento}
        />
      )}
      {aba === "despesas" && <SecaoDespesasVeiculo {...secao} />}
      {aba === "fixas" && <SecaoFixasVeiculo {...secao} />}
      {aba === "km" && <SecaoKm {...secao} />}
    </Pagina>
  );
}
