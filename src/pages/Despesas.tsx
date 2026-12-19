import { useMemo, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { Plus, Repeat, RotateCw, Square, SquareCheck, TrendingDown } from "lucide-react";
import Pagina, { EstadoVazio, Kpis } from "../components/Pagina";
import AbaTransicao from "../components/AbaTransicao";
import BottomSheet from "../components/BottomSheet";
import FaturasDoMes from "../components/FaturasDoMes";
import KpiCard from "../components/KpiCard";
import ErroSincronizacao from "../components/ErroSincronizacao";
import CampoValorDestaque from "../components/CampoValorDestaque";
import ItemComMenu from "../components/ItemComMenu";
import ListaLancamentos from "../components/ListaLancamentos";
import Seletor from "../components/Seletor";
import SeletorCategoria from "../components/SeletorCategoria";
import SeletorOrdem from "../components/SeletorOrdem";
import SeletorSemana from "../components/SeletorSemana";
import { compararPorOrdem, ordemPorData, type Ordem } from "../utils/lancamentos/ordem";
import {
  indiceDaSemana,
  naSemana,
  rotuloDaSemana,
  semanasDoMes,
} from "../utils/datas-e-semanas/semanas";
import {
  alternarPagoDespesaFixa,
  atualizarDespesa,
  atualizarDespesaFixa,
  criarDespesaFixa,
  removerDespesa,
} from "../services/lancamentosService";
import { useAbasTeclado } from "../hooks/useAbasTeclado";
import { useCaixa } from "../hooks/useCaixa";
import { useConfirmar } from "../hooks/useConfirmar";
import { useRadiogroupTeclado } from "../hooks/useRadiogroupTeclado";
import { useUidSessao } from "../hooks/useUidSessao";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useCfgStore } from "../stores/cfgStore";
import { useMesVisivelStore } from "../stores/mesVisivelStore";
import { useDespesasFixasStore, useDespesasStore } from "../stores/lancamentosStore";
import { mostrarToast } from "../stores/toastStore";
import { useUiStore } from "../stores/uiStore";
import {
  despesasNosTotais,
  diaDoMes,
  doMes,
  hojeIso,
  mediaDeMeses,
  mesAtual,
  mesesRecentes,
  nomeDoMes,
  rotuloMes,
  rotuloVariacao,
  somarMeses,
  total,
  variacaoMensal,
} from "../utils/lancamentos/calculos";
import { fixaAtivaNoMes, fixaEfetivamentePaga } from "../utils/cartoes-e-parcelas/fatura";
import { LIMIAR_PERTO_ORCAMENTO, statusOrcamentoMes } from "../utils/planeamento/orcamento";
import { liquidoDaDespesa } from "../utils/lancamentos/reembolsos";
import {
  despesaRegistradaMes,
  previstoDoMes,
  primeiroMesComDespesa,
  saidasDoMes,
} from "../utils/lancamentos/resumoMensal";
import {
  despesaPorCategoriaRegistradaMes,
  maiorCategoriaRelevante,
} from "../utils/lancamentos/despesaPorCategoria";
import { marcarDebitoFalhado } from "../services/contagemService";
import { formatMoney, semQuebra } from "../utils/dinheiro/money";
import { nomeAtualDoMetodo } from "../utils/cartoes-e-parcelas/instituicoes";
import type { Cents, DespesaFixa, Id } from "../types";
import { idAba, idPainelAba } from "../utils/interface/abas";
import styles from "./Despesas.module.css";
import Botao from "../components/Botao";

type Aba = "correntes" | "fixas";

/** Fonte única da ordem das abas: a lista desenhada e a ordem que as setas do
 *  teclado percorrem têm de ser a mesma, senão a seta salta para o lado
 *  errado. */
const ABAS = [
  ["correntes", "Correntes"],
  ["fixas", "Fixas"],
] as const satisfies readonly (readonly [Aba, string])[];

function agir(acao: () => Promise<unknown>, ok: string) {
  return acao()
    .then(() => mostrarToast(ok))
    .catch(() => mostrarToast("Não foi possível concluir. Tente de novo."));
}

export default function Despesas() {
  const uid = useUidSessao();
  const confirmar = useConfirmar();
  const moeda = useCfgStore((s) => s.cfg.currency);
  const cfg = useCfgStore((s) => s.cfg);
  const itens = useDespesasStore((s) => s.itens);
  const carregado = useDespesasStore((s) => s.carregado);
  const erroDespesas = useDespesasStore((s) => s.erro);
  const erroFixas = useDespesasFixasStore((s) => s.erro);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const abrirRegistro = useUiStore((s) => s.abrirRegistro);
  const caixa = useCaixa();
  const { parcelas = [], veiculo, cartoes } = caixa;
  const { ref: radiogroupRef, onKeyDown: aoTeclarRadio } = useRadiogroupTeclado<HTMLDivElement>();

  // Caixa "Cartão deste pagamento" — a única edição permitida num lançamento
  // de parcela (ver `editar` abaixo).
  const [cartaoParcelaId, setCartaoParcelaId] = useState<Id | null>(null);
  const [cartaoParcelaValor, setCartaoParcelaValor] = useState("");

  // Chegar de Transações "Abrir em Despesas → Fixas" (item 4.6) já abre na
  // aba certa — a rota manda o destino pelo state da navegação, porque a aba
  // é estado local desta página.
  const location = useLocation();
  const abaPedida = (location.state as { aba?: string } | null)?.aba;
  const abaInicial = ABAS.some(([id]) => id === abaPedida) ? (abaPedida as Aba) : "correntes";
  const [aba, setAba] = useState<Aba>(abaInicial);
  const { propsLista, propsAba } = useAbasTeclado({
    abas: ABAS.map(([id]) => id),
    atual: aba,
    aoMudar: setAba,
  });
  // Ordem da lista de correntes (item 14) — não persiste entre visitas.
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  // Visão Mês / Semana da lista de correntes (item 10).
  const [visao, setVisao] = useState<"mes" | "semana">("mes");

  // Mês exibido é compartilhado entre as telas (stores/mesVisivelStore.ts) e
  // entre as abas desta — Despesas e Fixas andam sempre no mesmo mês.
  const mes = useMesVisivelStore((s) => s.mes);
  const mesReal = mesAtual();
  const hoje = hojeIso();
  // Já nasce na semana de hoje, igual ao mês — sem isto, a primeira vez que
  // se troca para "Semana" abria sempre na primeira do mês em vez da atual.
  const [semanaIdx, setSemanaIdx] = useState(() =>
    indiceDaSemana(semanasDoMes(mes, cfg.diaInicioSemana), hojeIso()),
  );
  // KPIs excluem pagamentos de fatura (a compra já contou — seção 4.1); a LISTA
  // mostra tudo, com a nota indicando a origem.
  //
  // «Pago» é o dinheiro que saiu no mês (fixas, parcelas, veículo e faturas pela
  // data do pagamento) — fonte única em utils/resumoMensal.ts
  // useMemo (achado da auditoria de Performance): `despesaRealizadaMes` varre
  // 4 domínios inteiros e é chamada 5x por render (aqui, em `totalMesAnterior`
  // e 3x dentro de `media`, um por mês) — sem isto, qualquer campo local
  // (ordem, semana, aba) ou onValue do RTDB em qualquer domínio recalculava
  // tudo de novo.
  const totalDoMesComVeiculo = useMemo(
    () =>
      despesaRegistradaMes(
        itens,
        despesasFixas,
        veiculo,
        mes,
        mesReal,
        hoje,
        parcelas,
        undefined,
        cartoes,
      ),
    [itens, despesasFixas, parcelas, veiculo, mes, mesReal, hoje, cartoes],
  );
  const aPagarDoMes = previstoDoMes(caixa, mes, mesReal, hoje);
  // Card "Maior categoria": a maior fatia do mês fora veículo e aluguel — as
  // duas lideram quase sempre e não dizem nada de novo (ver o util).
  const maiorCategoria = maiorCategoriaRelevante(
    despesaPorCategoriaRegistradaMes(
      itens,
      despesasFixas,
      veiculo,
      mes,
      mesReal,
      hoje,
      parcelas,
      undefined,
      cartoes,
    ),
  );
  // Teto da maior categoria (seção 4.8), se houver um configurado — mesma
  // base de cálculo do orçamento (correntes + parcelas, sem fixas/veículo:
  // ver orcamento.ts), por isso só o estado (perto/estourou) entra no cartão,
  // nunca a % — o valor já mostrado no cartão é o total mais amplo do resumo
  // por categoria, os dois números não são a mesma coisa.
  const statusMaiorCategoria = maiorCategoria
    ? statusOrcamentoMes(itens, parcelas, cfg.orcamentos, mes, mesReal, hoje, caixa).find(
        (s) => s.categoria === maiorCategoria.categoria,
      )
    : undefined;
  const pertoMaiorCategoria =
    !!statusMaiorCategoria &&
    !statusMaiorCategoria.estourado &&
    statusMaiorCategoria.pct >= LIMIAR_PERTO_ORCAMENTO;
  // "vs mês passado": o mesmo total do mês, um mês atrás — pelas mesmas quatro
  // parcelas (correntes + fixas + parcelas + veículo), senão comparava-se coisa
  // com coisa diferente. Fica sempre mensal, mesmo com "Semana" escolhida, pela
  // razão de "Maior categoria": uma semana contra outra é amostra pequena
  // demais e o número saltava sem querer dizer nada.
  const mesAnterior = somarMeses(mes, -1);
  const totalMesAnterior = useMemo(
    () =>
      despesaRegistradaMes(
        itens,
        despesasFixas,
        veiculo,
        mesAnterior,
        mesReal,
        hoje,
        parcelas,
        undefined,
        cartoes,
      ),
    [itens, despesasFixas, parcelas, veiculo, mesAnterior, mesReal, hoje, cartoes],
  );
  const variacao = variacaoMensal(totalDoMesComVeiculo, totalMesAnterior);

  // "Média (3 meses)": os três meses ANTERIORES ao exibido, sem o incluir —
  // mesmo cartão e mesma razão do irmão em Receitas. O mês em curso está quase
  // sempre pela metade, e incluí-lo fazia a referência afundar todo dia 1 e
  // subir ao longo do mês; o cartão existe justamente para dar um número
  // estável contra o qual ler o mês de agora. Substitui uma contagem de
  // lançamentos que só repetia, em número, a lista logo abaixo.
  //
  // Cada mês entra pelo MESMO total do cartão "Total do mês" — as quatro
  // parcelas de `despesaRealizadaMes` —, senão comparava-se um número com
  // outro de base diferente, que é o defeito que ff91a39 corrigiu nesta tela.
  // Fica sempre mensal, mesmo com "Semana" escolhida: três semanas são amostra
  // pequena demais, igual ao que já vale para "Maior categoria" e "vs mês
  // passado".
  const media = useMemo(
    () =>
      mediaDeMeses(
        mesesRecentes(3, mesAnterior),
        primeiroMesComDespesa(itens, despesasFixas, parcelas, veiculo),
        (m) =>
          despesaRegistradaMes(
            itens,
            despesasFixas,
            veiculo,
            m,
            mesReal,
            hoje,
            parcelas,
            undefined,
            cartoes,
          ),
      ),
    [itens, despesasFixas, parcelas, veiculo, mesAnterior, mesReal, hoje, cartoes],
  );

  // Semanas do mês exibido; trocar de mês reposiciona na semana de hoje (ou
  // na ponta mais perto dela, quando hoje está fora do mês — ver `indiceDaSemana`).
  const semanas = semanasDoMes(mes, cfg.diaInicioSemana);
  const idxPadrao = indiceDaSemana(semanas, hoje);
  const [mesDaSemana, setMesDaSemana] = useState(mes);
  if (mesDaSemana !== mes) {
    setMesDaSemana(mes);
    setSemanaIdx(idxPadrao);
  }
  const semanaAtual = semanas[Math.min(semanaIdx, semanas.length - 1)];
  const fixasVisiveis = despesasFixas.filter((f) => fixaAtivaNoMes(f, mes));
  const doPeriodo =
    visao === "semana" && semanaAtual ? naSemana(itens, semanaAtual) : doMes(itens, mes);

  // Com "Semana" escolhida, o primeiro KPI passa a falar da semana — o mesmo
  // total que o rodapé da lista já mostrava lá em baixo. Só na aba Correntes:
  // é lá que vive o alternador Mês/Semana, e os KPIs agora ficam fora das
  // abas. Os outros três continuam sempre mensais — uma semana é amostra
  // pequena demais para as perguntas que eles fazem.
  const porSemana = aba === "correntes" && visao === "semana" && semanaAtual !== undefined;
  const contadasDoPeriodo = despesasNosTotais(doPeriodo);
  const contamNosTotais = new Set(contadasDoPeriodo.map((d) => d.id));
  const totalKpi = porSemana
    ? total(naSemana(saidasDoMes(caixa, mes, mesReal, hoje), semanaAtual))
    : totalDoMesComVeiculo;

  function editar(id: string) {
    const item = itens.find((d) => d.id === id);
    if (item?.origem === "fat") {
      mostrarToast("Pagamento de fatura: gerencie no ecrã Cartões.");
      return;
    }
    // Valor, data e descrição de um pagamento de parcela ficam travados (têm
    // de bater com o cronograma da parcela), mas o cartão é só de onde saiu o
    // dinheiro NAQUELE mês — não tem risco de desalinhar nada, então é o único
    // campo que se abre aqui, em vez de mandar tudo pra tela Parcelas.
    if (item?.origem === "parc") {
      setCartaoParcelaId(id);
      setCartaoParcelaValor(item.contaCartao ?? "");
      return;
    }
    abrirRegistro("despesa", id);
  }

  const despesaCartaoParcela = itens.find((d) => d.id === cartaoParcelaId);

  async function salvarCartaoParcela(e: FormEvent) {
    e.preventDefault();
    if (!uid || !despesaCartaoParcela) return;
    await agir(
      () =>
        atualizarDespesa(uid, {
          ...despesaCartaoParcela,
          contaCartao: cartaoParcelaValor || undefined,
        }),
      "Cartão atualizado",
    );
    setCartaoParcelaId(null);
  }

  // Item 2 do lote de UX/nav: Excluir vira ação do menu único, ao lado de
  // Editar — mesma guarda de "fat"/"parc" que `editar` já tinha, porque
  // apagar direto aqui um espelho de fatura/parcela desalinharia o domínio
  // que o gerou de verdade.
  async function excluirDespesa(id: string) {
    const item = itens.find((d) => d.id === id);
    if (item?.origem === "fat") {
      mostrarToast("Pagamento de fatura: gerencie no ecrã Cartões.");
      return;
    }
    if (item?.origem === "parc") {
      mostrarToast("Lançamento de parcela: gerencie no ecrã Parcelas.");
      return;
    }
    if (!item) return;
    if (!(await confirmar(`Apagar ${item.descricao}?`))) return;
    await agir(() => removerDespesa(uid, id), "Despesa apagada");
  }

  // ---- caixa de despesa fixa (criar/editar na mesma folha — itens 2 e 7) ----
  const [dfAberta, setDfAberta] = useState(false);
  const [dfEditandoId, setDfEditandoId] = useState<Id | null>(null);
  // Campo de texto livre único (01/09/2026) — ver o comentário no formulário.
  const [dfDescricao, setDfDescricao] = useState("");
  const [dfValor, setDfValor] = useState<Cents | null>(null);
  const [dfCategoria, setDfCategoria] = useState("");
  const [dfContaCartao, setDfContaCartao] = useState("");
  const [dfDia, setDfDia] = useState("");
  const [dfInicio, setDfInicio] = useState("");
  const [dfFim, setDfFim] = useState("");
  const [dfAutoDebit, setDfAutoDebit] = useState(false);

  function abrirNovaFixa() {
    setDfEditandoId(null);
    setDfDescricao("");
    setDfValor(null);
    setDfCategoria(cfg.categoriasDespesa[0] ?? "");
    setDfContaCartao("");
    setDfDia("");
    setDfInicio("");
    setDfFim("");
    setDfAutoDebit(false);
    setDfAberta(true);
  }

  function abrirEdicaoFixa(f: DespesaFixa) {
    setDfEditandoId(f.id);
    // Fixa antiga com nome E nota: junta os dois no campo único, em vez de
    // deixar a nota presa num campo que já não existe. Ao guardar, o registo
    // migra sozinho para o formato de um campo só.
    setDfDescricao([f.descricao, f.nota].filter(Boolean).join(" — "));
    setDfValor(f.valor);
    setDfCategoria(f.categoria);
    setDfContaCartao(f.contaCartao ?? "");
    setDfDia(f.diaVencimento ? String(f.diaVencimento) : "");
    setDfInicio(f.inicio ?? "");
    setDfFim(f.fim ?? "");
    setDfAutoDebit(!!f.autoDebit);
    setDfAberta(true);
  }

  async function salvarFixa(e: FormEvent) {
    e.preventDefault();
    const valor = dfValor;
    if (valor === null || valor <= 0) return mostrarToast("Valor inválido.");
    if (!dfDescricao.trim()) return mostrarToast("Descrição obrigatória.");
    const dia = dfDia.trim() === "" ? undefined : Number(dfDia);
    if (dia !== undefined && (!Number.isInteger(dia) || dia < 1 || dia > 31))
      return mostrarToast("Dia do vencimento deve ser entre 1 e 31.");
    const dados = {
      descricao: dfDescricao.trim(),
      // O campo único grava só em `descricao`. `undefined` tira a `nota` do
      // registo antigo (grava-se com `set`, que descarta indefinidos) — o
      // texto dela já veio junto no campo acima.
      nota: undefined,
      valor,
      categoria: dfCategoria || cfg.categoriasDespesa[0] || "Outros",
      contaCartao: dfContaCartao || undefined,
      diaVencimento: dia,
      inicio: dfInicio || undefined,
      fim: dfFim || undefined,
      // Só anotação: nenhum total olha para isto (ver o tipo `DespesaFixa`).
      // `undefined` quando desligado porque `atualizar` grava com `set` — a
      // chave sai do registo em vez de ficar um `false` pendurado.
      autoDebit: dfAutoDebit || undefined,
    };
    if (dfEditandoId) {
      const atual = despesasFixas.find((f) => f.id === dfEditandoId);
      if (!atual) return;
      await agir(
        () => atualizarDespesaFixa(uid, { ...atual, ...dados }),
        "Despesa fixa atualizada",
      );
    } else {
      await agir(() => criarDespesaFixa(uid, { ...dados, pagoPorMes: {} }), "Despesa fixa criada");
    }
    setDfAberta(false);
  }

  // "Excluir" não apaga o registo: só encerra a fixa a partir de agora
  // (`fim = mesAtual()`), reaproveitando o mesmo `fim` que `fixaAtivaNoMes`
  // já respeita em todo o app (Metas, Orçamento, Início, Calendário...).
  // Um apagar de verdade levava junto `pagoPorMes` e os meses já pagos —
  // Gabriel queria cancelar dali pra frente sem perder o que já saiu da
  // conta nos meses passados.
  async function encerrarFixa(f: DespesaFixa) {
    await agir(
      () => atualizarDespesaFixa(uid, { ...f, fim: mesAtual() }),
      "Despesa fixa encerrada: o histórico de meses pagos continua ali",
    );
  }

  async function excluirFixa() {
    const atual = despesasFixas.find((f) => f.id === dfEditandoId);
    if (!atual) return;
    if (!(await confirmar(`Apagar ${atual.descricao}?`))) return;
    setDfAberta(false);
    await encerrarFixa(atual);
  }

  // Excluir direto do menu da linha (02/09/2026) — não depende da folha de
  // edição estar aberta, ao contrário de `excluirFixa` acima (essa continua
  // a servir o botão "Excluir" de DENTRO da folha).
  async function excluirFixaDaLista(f: DespesaFixa) {
    if (!(await confirmar(`Apagar ${f.descricao}?`))) return;
    await encerrarFixa(f);
  }

  const largo = useMediaQuery("(min-width: 1024px)");
  const linhaVisao = (
    <div className={styles.linhaVisao}>
      <div
        className={styles.alternadorVisao}
        role="radiogroup"
        aria-label="Período"
        ref={radiogroupRef}
        onKeyDown={aoTeclarRadio}
      >
        {(
          [
            ["mes", "Mês"],
            ["semana", "Semana"],
          ] as const
        ).map(([id, nome]) => (
          <button
            key={id}
            role="radio"
            aria-checked={visao === id}
            className={`${styles.visaoBotao} ${visao === id ? styles.visaoAtiva : ""}`}
            onClick={() => setVisao(id)}
          >
            {nome}
          </button>
        ))}
      </div>
      {visao === "semana" && (
        <SeletorSemana semanas={semanas} indice={semanaIdx} aoMudar={setSemanaIdx} />
      )}
    </div>
  );

  return (
    <Pagina
      titulo="Despesas"
      painel={
        <>
          {/* Fora das abas: os três já contam fixas, parcelas e veículo (ver o
          cálculo de `totalDoMesComVeiculo`), portanto valem tanto numa aba
          como na outra — e desapareciam ao passar para "Fixas". Mesma ordem
          de Veiculo e Tvde: KPIs primeiro, abas depois. */}
          <Kpis pagina="despesas">
            {/* O sub não é enfeite: este cartão soma quatro coisas (correntes +
            fixas + parcelas + veículo) e o rodapé da lista lá em baixo soma
            só as correntes visíveis. Eram dois números diferentes com a mesma
            palavra "Total" na mesma tela — quem olhava só via a contradição.
            Aqui diz-se o que entra; lá em baixo diz-se que é só daquela lista. */}
            <KpiCard
              rotulo={porSemana ? "Pago na semana" : "Pago"}
              chave="Total do mês"
              valor={formatMoney(totalKpi, moeda)}
              sub={
                porSemana && semanaAtual
                  ? rotuloDaSemana(semanaAtual)
                  : `A pagar: ${formatMoney(aPagarDoMes, moeda)}`
              }
              tom="vermelho"
            />
            {/* O valor manda, o nome é o detalhe: numa fila de quatro cartões que
            mostram todos dinheiro, o único que mostrava uma palavra obrigava a
            parar e reler para saber o que estava a ver. */}
            <KpiCard
              rotulo="Maior categoria"
              valor={maiorCategoria ? formatMoney(maiorCategoria.valor, moeda) : "—"}
              sub={
                maiorCategoria
                  ? `${maiorCategoria.categoria}${
                      statusMaiorCategoria?.estourado
                        ? " — estourou o teto"
                        : pertoMaiorCategoria
                          ? " — perto do teto"
                          : ""
                    }`
                  : undefined
              }
              tom={
                statusMaiorCategoria?.estourado
                  ? "vermelho"
                  : pertoMaiorCategoria
                    ? "amarelo"
                    : "neutro"
              }
            />
            {/* Aqui subir é mau: o verde/vermelho é o contrário do mesmo cartão em
            Receitas. */}
            <KpiCard
              rotulo={`vs ${nomeDoMes(mesAnterior)}`}
              // O rótulo muda com o mês; a escolha de destaque casa pela chave.
              chave="vs mês passado"
              valor={
                variacao === null
                  ? totalDoMesComVeiculo > 0
                    ? "Novo"
                    : "—"
                  : rotuloVariacao(variacao)
              }
              sub={semQuebra(`era ${formatMoney(totalMesAnterior, moeda)}`)}
              tom={
                variacao === null || variacao === 0 ? "neutro" : variacao > 0 ? "vermelho" : "verde"
              }
            />
            {/* Mesmo cartão, mesmas palavras e mesmo tom do de Receitas: os dois
            respondem à mesma pergunta em lados opostos da conta. */}
            <KpiCard
              rotulo="Média (3 meses)"
              valor={media ? formatMoney(media.media, moeda) : "—"}
              sub={
                media
                  ? media.meses < 3
                    ? `só ${media.meses} ${media.meses === 1 ? "mês" : "meses"} de dados`
                    : undefined
                  : "sem meses anteriores"
              }
              // Era "laranja" (cor exclusiva do TVDE) — "neutro" porque é um
              // dado contextual, não um sinal de bom/mau (achado da auditoria).
              tom="neutro"
            />
          </Kpis>
        </>
      }
      controles={
        <>
          <div className={styles.abas} role="tablist" {...propsLista}>
            {ABAS.map(([id, nome]) => (
              <button
                key={id}
                role="tab"
                id={idAba(id)}
                aria-selected={aba === id}
                aria-controls={idPainelAba(id)}
                {...propsAba(id)}
                className={`${styles.abaBotao} ${aba === id ? styles.abaAtiva : ""}`}
                onClick={() => setAba(id)}
              >
                {nome}
              </button>
            ))}
          </div>
          {largo && aba === "correntes" && linhaVisao}
        </>
      }
    >
      <AbaTransicao aba={aba}>
        {aba === "correntes" && (
          <section className={styles.secao} aria-label="Movimentos">
            <div className={styles.cabecalhoSecao}>
              <h3 className={styles.tituloSecao}>Movimentos</h3>
              <div className={styles.acoesSecao}>
                <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
                {
                  <Botao
                    variante="secundario"
                    tamanho="pequeno"
                    soIcone
                    aria-label="Registar despesa"
                    onClick={() => abrirRegistro("despesa")}
                  >
                    <Plus size={18} aria-hidden />
                  </Botao>
                }
              </div>
            </div>

            {!largo && linhaVisao}

            <FaturasDoMes mes={mes} pagas />

            <ListaLancamentos
              /* key: trocar de mês ou de ordem remonta a lista e volta pra página 1 */
              key={`${mes}-${ordem}-${visao}-${semanaIdx}`}
              agruparPorDia={ordemPorData(ordem)}
              itens={[...doPeriodo].sort(compararPorOrdem(ordem)).map((d) => {
                // A conta do líquido é feita contra o mês INTEIRO (`itens`) e
                // não contra `doPeriodo`: na visão por semana, o reembolso
                // costuma cair noutra semana que não a do jantar, e limitá-lo
                // ao período mostrava a despesa como se ninguém a tivesse
                // devolvido.
                const liq = liquidoDaDespesa(d, itens);
                return {
                  id: d.id,
                  descricao: d.descricao,
                  valor: d.valor,
                  data: d.data,
                  etiqueta: d.nota ? `${d.categoria} · ${d.nota}` : d.categoria,
                  categoria: d.categoria,
                  foraDoTotal: !contamNosTotais.has(d.id),
                  sub: liq.temReembolso
                    ? `${formatMoney(liq.bruto, moeda)} − ${formatMoney(liq.reembolsado, moeda)} reembolsado = ${formatMoney(liq.liquido, moeda)} líquido`
                    : undefined,
                };
              })}
              carregado={carregado}
              erro={erroDespesas}
              tom="vermelho"
              moeda={moeda}
              /* "Soma das despesas do dia a dia", e não "Total <mês>": este rodapé conta só
                 as despesas CORRENTES do período — o que está mesmo à vista
                 nesta aba — enquanto o KPI "Total do mês" lá em cima conta
                 também fixas, parcelas e veículo. Chamar os dois de "Total"
                 fazia a mesma tela mostrar € 85,30 e € 542,97 lado a lado sem
                 dizer que somam coisas diferentes. (A soma é sempre de TODAS
                 as linhas do período, não só da página aberta do paginador.) */
              rotuloTotal={
                visao === "semana" && semanaAtual
                  ? `Soma das despesas do dia a dia · ${rotuloDaSemana(semanaAtual)}`
                  : `Soma das despesas do dia a dia · ${rotuloMes(mes)}`
              }
              /* A lista mostra pagamento de fatura e espelho de parcela, mas o
                 rodapé soma só o que conta nos totais — igual aos KPIs acima. */
              total={total(despesasNosTotais(doPeriodo))}
              vazio={
                visao === "semana" && semanaAtual
                  ? `Nenhuma despesa em ${rotuloDaSemana(semanaAtual)}`
                  : `Nenhuma despesa em ${rotuloMes(mes)}`
              }
              vazioSub="Toque em + para registar."
              vazioIcone={TrendingDown}
              aoAdicionar={() => abrirRegistro("despesa")}
              aoEditar={editar}
              aoExcluir={(id) => void excluirDespesa(id)}
            />
          </section>
        )}

        {aba === "fixas" && (
          <section className={styles.secao} aria-labelledby="despesas-fixas">
            <div className={styles.cabecalhoSecao}>
              <h3 id="despesas-fixas" className={styles.tituloSecao}>
                Despesas fixas
              </h3>
              <Botao
                variante="secundario"
                tamanho="pequeno"
                soIcone
                onClick={abrirNovaFixa}
                aria-label="Registar despesa fixa"
              >
                <Plus size={18} aria-hidden />
              </Botao>
            </div>

            <div className={styles.lista}>
              {erroFixas && fixasVisiveis.length > 0 && <ErroSincronizacao compacto />}
              {erroFixas && fixasVisiveis.length === 0 ? (
                <ErroSincronizacao />
              ) : fixasVisiveis.length === 0 ? (
                // Era um <p> solto, estilizado à parte, enquanto todas as outras
                // listas reais sem dados do app usam o EstadoVazio (ícone num
                // círculo + mensagem + sub). A distinção entre "nunca criaste
                // nenhuma" e "nenhuma vigora neste mês" mantém-se, e é ela que
                // decide o sub: uma leva a criar, a outra a mudar de mês.
                <EstadoVazio
                  Icone={Repeat}
                  mensagem={
                    despesasFixas.length === 0
                      ? "Nenhuma despesa fixa ainda"
                      : `Nenhuma despesa fixa em ${rotuloMes(mes)}`
                  }
                  sub={
                    despesasFixas.length === 0
                      ? "Toque em + para registar."
                      : "As já criadas começam ou terminam em outros meses."
                  }
                />
              ) : (
                fixasVisiveis.map((f) => {
                  // Débito automático segue a mesma regra do Resumo, do
                  // extrato de Transações e do sino: paga sozinha a partir do
                  // dia de vencimento, sem precisar tocar em nada — por isso
                  // o selo, aqui, também some como ação (ver `!f.autoDebit`
                  // abaixo), igual ao "Pagar" some numa parcela autoDebit.
                  // No cartão de crédito paga-se com a fatura: só a marca à mão a dá como paga.
                  const naFatura = cfg.tipoCartao[f.contaCartao ?? ""] === "credit";
                  const paga = naFatura
                    ? Boolean(f.pagoPorMes?.[mes])
                    : fixaEfetivamentePaga(f, mes, mesAtual(), hojeIso());
                  // No cartão de crédito não há débito na conta: paga-se com a fatura.
                  const debitaConta =
                    !!f.autoDebit && cfg.tipoCartao[f.contaCartao ?? ""] !== "credit";
                  const automatica = debitaConta && paga && !f.pagoPorMes?.[mes];
                  const falhou = !paga && !!f.debitoFalhado?.[mes];
                  const atrasada =
                    falhou && (mes < mesReal || diaDoMes(mes, f.diaVencimento ?? 31) < hoje);
                  const detalhe = (
                    <>
                      {f.categoria}
                      {f.nota ? ` · ${f.nota}` : ""}
                      {f.contaCartao ? ` · ${nomeAtualDoMetodo(cfg, f.contaCartao)}` : ""}
                      {f.diaVencimento ? ` · dia ${f.diaVencimento}` : ""}
                      {/* Um ↻ colado ao "dia N", em vez das duas palavras por
                          extenso que partiam a linha (01/09/2026). O RotateCw e
                          não o Repeat de cima: o Repeat marca "isto repete-se
                          todo mês", que é o que TODA fixa faz — aqui o que se
                          diz é outra coisa, que esta se paga sozinha. */}
                      {f.autoDebit && (
                        <span
                          className={styles.marcaAutoDebit}
                          role="img"
                          aria-label="débito direto"
                          title="Débito direto"
                        >
                          <RotateCw size={12} aria-hidden />
                        </span>
                      )}
                      {automatica ? " · automático" : ""}
                      {atrasada ? " · Em atraso" : ""}
                    </>
                  );
                  return (
                    <ItemComMenu
                      key={f.id}
                      nome={f.descricao}
                      detalhe={detalhe}
                      valor={formatMoney(f.valor, moeda)}
                      aoEditar={() => abrirEdicaoFixa(f)}
                      aoExcluir={() => void excluirFixaDaLista(f)}
                      extra={
                        automatica ? (
                          <>
                            <span
                              className={`${styles.badgeToggle} ${styles.badgeAuto} ${styles.badgePago}`}
                            >
                              Pago
                            </span>
                            <button
                              className={`${styles.badgeToggle} ${styles.badgePendente}`}
                              aria-label={`${f.descricao} — não foi debitado`}
                              onClick={() =>
                                void (async () => {
                                  if (
                                    !(await confirmar(
                                      `O débito automático de ${f.descricao} não saiu da conta?`,
                                      { verbo: "Não foi debitado" },
                                    ))
                                  )
                                    return;
                                  await agir(
                                    () => marcarDebitoFalhado(uid, { tipo: "fixa", id: f.id, mes }),
                                    "Ficou em atraso",
                                  );
                                })()
                              }
                            >
                              Não foi debitado
                            </button>
                          </>
                        ) : f.autoDebit && !falhou && !f.pagoPorMes?.[mes] ? (
                          <span
                            className={`${styles.badgeToggle} ${styles.badgeAuto} ${paga ? styles.badgePago : styles.badgePendente}`}
                          >
                            {paga ? "Pago" : naFatura ? "Na fatura" : "A pagar"}
                          </span>
                        ) : (
                          <button
                            className={`${styles.badgeToggle} ${paga ? styles.badgePago : styles.badgePendente}`}
                            // Sem nome próprio, uma lista de oito fixas dava oito
                            // botões chamados "Pago"/"Pendente" e nada dizia a
                            // qual despesa cada um pertencia — o nome da fixa está
                            // no botão ao lado, que é outro elemento. O
                            // aria-pressed dá o estado; o rótulo diz de quem é.
                            aria-pressed={paga}
                            aria-label={`${f.descricao} — ${paga ? "pago" : "pendente"}`}
                            onClick={() =>
                              void agir(
                                () => alternarPagoDespesaFixa(uid, f, mes, !paga, itens),
                                paga ? "Marcado como pendente" : "Pago",
                              )
                            }
                          >
                            {paga ? "Pago" : "A pagar"}
                          </button>
                        )
                      }
                    />
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* Caixa única de despesa fixa: cria e edita (itens 2, 7, 11, 16, 17, 19) */}
      </AbaTransicao>
      <BottomSheet
        aberta={dfAberta}
        aoFechar={() => setDfAberta(false)}
        titulo={dfEditandoId ? "Editar despesa fixa" : "Nova despesa fixa"}
      >
        <form className={styles.formFolha} onSubmit={salvarFixa}>
          {/* Valor em destaque e em primeiro, como no Registo Rápido: o
              "quanto por mês" é o que define uma fixa. Saiu da linha dupla que
              partilhava com o dia do vencimento — o campo grande não cabe em
              meia largura, e o dia é uma pergunta bem menor. */}
          <CampoValorDestaque
            rotulo="Quanto por mês?"
            valor={dfValor}
            aoMudar={setDfValor}
            required
          />
          {/* Um só campo de texto livre (01/09/2026): eram "Nome" e "Descrição
              (opcional)" seguidos, dois campos para a mesma coisa. */}
          <label className={styles.campo}>
            Descrição
            <input
              value={dfDescricao}
              onChange={(e) => setDfDescricao(e.target.value)}
              required
              maxLength={120}
            />
          </label>
          <label className={styles.campo}>
            Dia do vencimento
            <input
              inputMode="numeric"
              placeholder="1-31"
              value={dfDia}
              onChange={(e) => setDfDia(e.target.value)}
            />
          </label>
          <SeletorCategoria
            valor={dfCategoria}
            opcoes={cfg.categoriasDespesa}
            aoMudar={setDfCategoria}
          />
          <Seletor
            rotulo="Conta/cartão (opcional — se for crédito, entra na fatura)"
            valor={dfContaCartao}
            opcoes={cfg.contasCartoes}
            aoMudar={setDfContaCartao}
            rotuloOpcao={(c) => {
              const nome = nomeAtualDoMetodo(cfg, c);
              // O aviso "· crédito" é sobre ENTRAR NA FATURA, não sobre qual
              // método da instituição é — não duplicar quando o nome já vem
              // com "· Crédito" por ter mais de um método (Fase C2).
              if (cfg.tipoCartao[c] !== "credit" || nome.endsWith("Crédito")) return nome;
              return `${nome} · crédito`;
            }}
            rotuloVazio="Sem conta"
          />
          <div className={styles.linhaDupla}>
            <label className={styles.campo}>
              Início (opcional)
              <input type="month" value={dfInicio} onChange={(e) => setDfInicio(e.target.value)} />
            </label>
            <label className={styles.campo}>
              Fim (opcional)
              <input type="month" value={dfFim} onChange={(e) => setDfFim(e.target.value)} />
            </label>
          </div>
          {/* Mesmo botão-marcação do parcelamento no Registo Rápido. Aqui é só
              uma anotação: a fixa já entra na fatura por ser de cartão de
              crédito, ligar ou desligar isto não move nenhum total. */}
          <button
            type="button"
            role="checkbox"
            aria-checked={dfAutoDebit}
            className={`${styles.marcacao} ${dfAutoDebit ? styles.marcacaoAtiva : ""}`}
            onClick={() => setDfAutoDebit(!dfAutoDebit)}
          >
            {dfAutoDebit ? <SquareCheck size={18} aria-hidden /> : <Square size={18} aria-hidden />}
            Débito direto
          </button>
          <Botao type="submit" variante="primario" tamanho="grande">
            {dfEditandoId ? "Guardar alterações" : "Criar fixa"}
          </Botao>
          {dfEditandoId && (
            <Botao
              variante="perigo"
              tamanho="pequeno"
              type="button"
              onClick={() => void excluirFixa()}
            >
              Apagar despesa fixa
            </Botao>
          )}
        </form>
      </BottomSheet>

      {/* Único campo editável de um pagamento de parcela: o cartão. Valor,
          data e descrição continuam travados (ver `editar` acima) — mudar
          isso aqui não desalinha o cronograma da parcela, só diz de onde
          saiu o dinheiro naquele mês específico. */}
      <BottomSheet
        aberta={cartaoParcelaId !== null}
        aoFechar={() => setCartaoParcelaId(null)}
        titulo="Cartão deste pagamento"
      >
        {despesaCartaoParcela && (
          <form className={styles.formFolha} onSubmit={salvarCartaoParcela}>
            <p className={styles.detalheCartaoParcela}>
              {despesaCartaoParcela.descricao}
              {despesaCartaoParcela.nota ? ` · ${despesaCartaoParcela.nota}` : ""} ·{" "}
              {formatMoney(despesaCartaoParcela.valor, moeda)}
            </p>
            <Seletor
              rotulo="Cartão"
              valor={cartaoParcelaValor}
              opcoes={cfg.contasCartoes}
              aoMudar={setCartaoParcelaValor}
              rotuloOpcao={(c) => nomeAtualDoMetodo(cfg, c)}
              rotuloVazio="Sem cartão"
            />
            <Botao type="submit" variante="primario" tamanho="grande">
              Guardar
            </Botao>
          </form>
        )}
      </BottomSheet>
    </Pagina>
  );
}
