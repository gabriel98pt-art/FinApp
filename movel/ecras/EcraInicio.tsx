// Início (P3; editar e apagar os movimentos na P4b): porte de `pages/Inicio.tsx`. O resumo do mês, o que falta pagar, as
// maiores categorias e os últimos movimentos, todos calculados pelas funções partilhadas de
// `src/utils` (nada de cálculo aqui). No fim, «Perguntar ao Copiloto» abre a folha do Copiloto local
// (P7e); a conversa vive aqui, por isso sobrevive a fechar a folha e morre ao sair da conta.
import { useMemo, useState } from "react";
import { useDadosFatura } from "@partilhado/hooks/useDadosFatura";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { agendadasParaConfirmar } from "../agendadas/agendadas";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import { aPagarEsteMes } from "@partilhado/utils/cartoes-e-parcelas/compromissos";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { despesaPorCategoriaRegistradaMes } from "@partilhado/utils/lancamentos/despesaPorCategoria";
import { resultadoDoMes } from "@partilhado/utils/lancamentos/resumoMensal";
import { transacoesDoMes } from "@partilhado/utils/lancamentos/transacoes";
import { statusOrcamentoMes } from "@partilhado/utils/planeamento/orcamento";
import { Wallet } from "lucide-react-native";
import AvisoDados from "../componentes/AvisoDados";
import EstadoVazio from "../componentes/EstadoVazio";
import Pagina from "../componentes/Pagina";
import { irParaTipo } from "../componentes/SinoNotificacoes";
import { irPara } from "../navegacao/irPara";
import { abrirAgendada, confirmarDoSino, descartarDoSino } from "../registo/acoesAgendadas";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import FolhaCopiloto from "./FolhaCopiloto";
import { useConversaCopiloto } from "./useConversaCopiloto";
import AcoesPendentes from "./inicio/AcoesPendentes";
import APagarEsteMes from "./inicio/APagarEsteMes";
import OndeFoiODinheiro from "./inicio/OndeFoiODinheiro";
import PerguntarAoCopiloto from "./inicio/PerguntarAoCopiloto";
import ResultadoDoMes from "./inicio/ResultadoDoMes";
import UltimosMovimentos, { QUANTOS_MOVIMENTOS } from "./inicio/UltimosMovimentos";

export default function EcraInicio({ recuo = 0 }: { recuo?: number }) {
  const cfg = useCfgStore((s) => s.cfg);
  const receitas = useReceitasStore((s) => s.itens);
  const despesas = useDespesasStore((s) => s.itens);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  const agendadas = useAgendadasStore((s) => s.itens);
  const dadosFatura = useDadosFatura();
  // Início só soma: se um domínio não sincronizou, o total pode estar incompleto e um «€ 0,00» lê-se
  // como «não tem nada». Cada domínio avisa aqui, acima dos números.
  const erroDados = [
    useReceitasStore((s) => s.erro),
    useDespesasStore((s) => s.erro),
    useDespesasFixasStore((s) => s.erro),
    useParcelasStore((s) => s.erro),
    useVeiculoStore((s) => s.erro),
  ].some(Boolean);

  // O mês exibido vem do seletor do cabeçalho; `mesReal` é o de hoje e NÃO segue a navegação: é
  // ele que decide se uma fixa ou parcela do mês corrente só conta depois de paga.
  const [copilotoAberto, setCopilotoAberto] = useState(false);
  const conversa = useConversaCopiloto();

  const mes = useMesVisivelStore((s) => s.mes);
  const mesReal = mesAtual();
  const hoje = hojeIso();

  const resumo = useMemo(
    () => resultadoDoMes(receitas, despesas, despesasFixas, veiculo, mes, mesReal, hoje, parcelas),
    [receitas, despesas, despesasFixas, veiculo, mes, mesReal, hoje, parcelas],
  );
  const status = useMemo(
    () => statusOrcamentoMes(despesas, parcelas, cfg.orcamentos, mes, mesReal, hoje),
    [despesas, parcelas, cfg.orcamentos, mes, mesReal, hoje],
  );
  const aPagar = useMemo(
    () => aPagarEsteMes(dadosFatura, cfg, mesReal, hoje),
    [dadosFatura, cfg, mesReal, hoje],
  );
  const pendentes = useMemo(() => agendadasParaConfirmar(agendadas, hoje), [agendadas, hoje]);
  const fatias = useMemo(
    () =>
      despesaPorCategoriaRegistradaMes(
        despesas,
        despesasFixas,
        veiculo,
        mes,
        mesReal,
        hoje,
        parcelas,
      ),
    [despesas, despesasFixas, veiculo, mes, mesReal, hoje, parcelas],
  );
  const movimentos = useMemo(
    () =>
      transacoesDoMes(
        { receitas, despesasCorrentes: despesas, despesasFixas, parcelas, transferencias, veiculo },
        mes,
        mesReal,
        hoje,
        (id) => nomeAtualDoMetodo(cfg, id),
      ).slice(0, QUANTOS_MOVIMENTOS),
    [receitas, despesas, despesasFixas, parcelas, transferencias, veiculo, mes, mesReal, hoje, cfg],
  );

  return (
    <Pagina titulo="Início" tituloVisivel={false} style={{ paddingBottom: recuo }}>
      {erroDados && <AvisoDados mensagem="Alguns dados não sincronizaram" />}
      {/* Mês vazio: o estado vazio fica no lugar do resultado (um ou outro, nunca o cartão a zeros). */}
      {resumo.receitas === 0 && resumo.despesas === 0 && !erroDados ? (
        <EstadoVazio
          Icone={Wallet}
          mensagem="Ainda não registou nada neste mês"
          sub="Toque em + para registar"
        />
      ) : (
        <ResultadoDoMes
          receitas={resumo.receitas}
          despesas={resumo.despesas}
          moeda={cfg.currency}
          discreto={cfg.modoDiscreto}
          mes={mes}
          hoje={hoje}
          aoAbrirReceitas={() => irPara("receitas")}
          aoAbrirDespesas={() => irPara("despesas")}
        />
      )}
      <AcoesPendentes
        itens={pendentes}
        moeda={cfg.currency}
        hoje={hoje}
        discreto={cfg.modoDiscreto}
        aoConfirmar={async (a) => {
          const erro = await confirmarDoSino(a);
          if (erro !== null) abrirAgendada(a, "confirmar", erro);
        }}
        aoDescartar={(a) => descartarDoSino(a)}
        aoEditar={(a) => abrirAgendada(a, "confirmar")}
      />
      <APagarEsteMes
        vencimentos={aPagar.vencimentos}
        total={aPagar.total}
        moeda={cfg.currency}
        hoje={hoje}
        discreto={cfg.modoDiscreto}
        // Como a web: Ver todos leva ao Calendário.
        aoVerTodos={() => irPara("planeamento", { aba: "calendario", pedido: String(Date.now()) })}
        aoAbrir={(tipo) => irParaTipo(tipo, irPara)}
      />
      {/* O aviso do orçamento vive dentro de Categorias: o primeiro que se vê é o resultado. */}
      <OndeFoiODinheiro
        fatias={fatias}
        status={status}
        aoAbrirOrcamento={() => irPara("planeamento")}
        moeda={cfg.currency}
        mes={mes}
        discreto={cfg.modoDiscreto}
      />
      <UltimosMovimentos
        movimentos={movimentos}
        moeda={cfg.currency}
        discreto={cfg.modoDiscreto}
        aoVerTodos={() => irPara("cartoes")}
        aoEditar={editarLancamento}
        aoExcluir={(tipo, id) => void excluirLancamento(tipo, id)}
      />
      <PerguntarAoCopiloto aoAbrir={() => setCopilotoAberto(true)} />
      <FolhaCopiloto
        aberta={copilotoAberto}
        aoFechar={() => setCopilotoAberto(false)}
        conversa={conversa}
        erroDados={erroDados}
      />
    </Pagina>
  );
}
