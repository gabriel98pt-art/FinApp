// Veículo (P8a e P8c): porte de `pages/Veiculo.tsx` para o mês do cabeçalho. Quatro quadros (Gasto do
// mês, Abastecimentos, Despesas, Km no mês), as 5 abas (Resumo, Abastecimentos, Despesas, Fixas, Km)
// e, nos Abastecimentos, Mês ou Semana. Desde a P8c GRAVA: o «+» de Abastecimentos e Despesas abre o
// registo rápido (pelo `uiStore`, como a web) e o de Km a folha de km; cada abastecimento, despesa e
// km abre Editar e Apagar; e o selo de uma fixa marca e desmarca como paga. Desde a P8d também se
// cria, edita e encerra («Apagar») uma despesa fixa, e se registam, renomeiam e apagam os locais de
// abastecimento. Ainda NÃO escreve (pergunta 30): «mover para despesas» na lista. Os números e os textos vêm de
// `textosVeiculo` (lógica pura, provada contra a web em `testes/casosVeiculo.ts`); a escrita, de
// `registo/registarVeiculo.ts`. Com `cfg.showVeiculo` desligado vai para o Início, como a web
// (`RotaVeiculo`).
import { useRef, useState } from "react";
import { Redirect } from "expo-router";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Id } from "@partilhado/types";
import { indiceDaSemana, semanasDoMes } from "@partilhado/utils/datas-e-semanas/semanas";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import {
  ABAS_VEICULO,
  kpisDoVeiculo,
  linhasDoVeiculo,
  type LinhaVeiculo,
  type AbaVeiculo,
  type VisaoCargas,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import AvisoDados from "../componentes/AvisoDados";
import Pagina from "../componentes/Pagina";
import { Kpis } from "../componentes/QuadroResumo";
import Segmentado from "../componentes/Segmentado";
import FolhaRenomear from "../componentes/FolhaRenomear";
import {
  alternarPagoComAviso,
  excluirCarga,
  excluirDespesaVeiculo,
  excluirFixa,
  excluirKm,
  excluirLocal,
  registarLocalComAviso,
} from "../registo/acoesVeiculo";
import { renomearLocalVeiculo } from "../registo/registarVeiculo";
import FolhaAbastecimento from "./veiculo/FolhaAbastecimento";
import FolhaDespesaVeiculo from "./veiculo/FolhaDespesaVeiculo";
import FolhaFixaVeiculo from "./veiculo/FolhaFixaVeiculo";
import FolhaKm from "./veiculo/FolhaKm";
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
  const { linhas: linhasDaConta, vazio } = linhasDoVeiculo({
    aba,
    dados,
    mes,
    mesReal,
    hoje,
    visao,
    semana,
    formatadores: formatadoresDoVeiculo(moeda, cfg.modoDiscreto),
  });
  // Uma carga sem kWh (vinda do extrato, kWh 0) diz o que falta em vez de «0,00 kWh» e preço 0;
  // completa-se no Editar da linha. Texto só da nativa (a web está congelada).
  const semKwh = new Set(dados.cargas.filter((c) => c.kwh === 0).map((c) => c.id));
  const faltaKwh = (t: string) => t.replace(/· 0,00 kWh( · [^·]+\/kWh)?/, "· Falta kWh");
  const linhas = linhasDaConta.map((l) =>
    l.tipo === "carga" && semKwh.has(l.id)
      ? { ...l, detalhe: faltaKwh(l.detalhe), detalheLido: faltaKwh(l.detalheLido) }
      : l,
  );

  // A folha aberta: editar um abastecimento, uma despesa, uma fixa ou um km, ou registar um km ou
  // uma fixa (`id` nulo). Uma folha de cada vez; o menu da linha já saiu quando a ação corre.
  const [folha, setFolha] = useState<{
    tipo: "carga" | "despesa" | "fixa" | "km";
    id: Id | null;
  } | null>(null);
  const fecharFolha = () => setFolha(null);
  // O local a renomear (a folha de renomear é irmã das outras: abre quando o menu da pílula sai).
  const [renomeando, setRenomeando] = useState<string | null>(null);
  // Marcar ou desmarcar uma fixa: um pedido de cada vez (dois espelhos contariam duas vezes). A ref
  // fecha a porta já no primeiro toque; o estado desliga o selo.
  const alternando = useRef(false);
  const [alternarEmCurso, setAlternarEmCurso] = useState(false);
  const acoes = {
    aoEditar: (l: LinhaVeiculo) => {
      setFolha({ tipo: l.tipo, id: l.id });
    },
    aoApagar: (l: LinhaVeiculo) => {
      if (l.tipo === "carga") void excluirCarga(l.id);
      else if (l.tipo === "despesa") void excluirDespesaVeiculo(l.id);
      else if (l.tipo === "fixa") void excluirFixa(l.id);
      else void excluirKm(l.id);
    },
    aoAlternarPago: (l: LinhaVeiculo) => {
      if (alternando.current) return;
      alternando.current = true;
      setAlternarEmCurso(true);
      void alternarPagoComAviso(l.id, mes).finally(() => {
        alternando.current = false;
        setAlternarEmCurso(false);
      });
    },
    // Com a lista por carregar ou com erro pode estar incompleta: não se marca nem se desmarca.
    podeAlternar: carregado && !erro,
    alternarEmCurso,
  };
  const secao = { linhas, vazio, carregado, acoes };
  const novoRegisto = (tipo: "carga" | "despesaVeiculo") =>
    useUiStore.getState().abrirRegistro(tipo);

  return (
    <Pagina titulo="Veículo" style={{ paddingBottom: recuo }}>
      <Kpis pagina="veiculo" kpis={kpis} recolher />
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
          aoRenomearLocal={setRenomeando}
          aoApagarLocal={(nome) => void excluirLocal(nome)}
          aoRegistarLocal={registarLocalComAviso}
          aoNovo={() => novoRegisto("carga")}
        />
      )}
      {aba === "despesas" && (
        <SecaoDespesasVeiculo {...secao} aoNovo={() => novoRegisto("despesaVeiculo")} />
      )}
      {aba === "fixas" && (
        <SecaoFixasVeiculo {...secao} aoNovo={() => setFolha({ tipo: "fixa", id: null })} />
      )}
      {aba === "km" && <SecaoKm {...secao} aoNovo={() => setFolha({ tipo: "km", id: null })} />}
      <FolhaAbastecimento
        aberta={folha?.tipo === "carga"}
        editandoId={folha?.tipo === "carga" ? folha.id : null}
        aoFechar={fecharFolha}
        aoPedirApagar={(id) => void excluirCarga(id)}
      />
      <FolhaDespesaVeiculo
        aberta={folha?.tipo === "despesa"}
        editandoId={folha?.tipo === "despesa" ? folha.id : null}
        aoFechar={fecharFolha}
        aoPedirApagar={(id) => void excluirDespesaVeiculo(id)}
      />
      <FolhaFixaVeiculo
        aberta={folha?.tipo === "fixa"}
        editandoId={folha?.tipo === "fixa" ? folha.id : null}
        aoFechar={fecharFolha}
        aoPedirApagar={(id) => void excluirFixa(id)}
      />
      <FolhaKm
        aberta={folha?.tipo === "km"}
        editandoId={folha?.tipo === "km" ? folha.id : null}
        aoFechar={fecharFolha}
        aoPedirApagar={(id) => void excluirKm(id)}
      />
      <FolhaRenomear
        aberta={renomeando !== null}
        nomeAtual={renomeando}
        aviso="Os abastecimentos já registados passam a mostrar o nome novo."
        aoFechar={() => setRenomeando(null)}
        aoConfirmar={renomearLocalVeiculo}
      />
    </Pagina>
  );
}
