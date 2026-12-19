// Paridade web e nativa (P3): com os MESMOS dados fixos (`src/testes/contaExemplo.ts`, «hoje» é
// 15/07/2026), os números que a app nativa desenha têm de ser os que a web calcula. A web faz as
// contas dentro das páginas; aqui reescrevem-se à mão, como nas páginas, a partir das funções de
// base (`calculos`, `resumoMensal`, `fatura`, `vencimentos`...), SEM passar pela função
// `kpisDeLista` que os ecrãs nativos usam («Próximos vencimentos» sai de `compromissos`, como na web). Se os dois lados discordarem, o teste falha.
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  cfgExemplo,
  despesasExemplo,
  eventosExemplo,
  fixasExemplo,
  HOJE_EXEMPLO,
  MES_EXEMPLO,
  parcelasExemplo,
  receitasExemplo,
  transferenciasExemplo,
  veiculoExemplo,
} from "@partilhado/testes/contaExemplo";
import {
  calcularFatura,
  fixaEfetivamentePaga,
  montarDadosFatura,
} from "@partilhado/utils/cartoes-e-parcelas/fatura";
import {
  foraDaFatura,
  naJanela,
  totalAVencer,
  vencimentosDeFaturas,
  vencimentosDeFixas,
  vencimentosDeParcelas,
} from "@partilhado/utils/cartoes-e-parcelas/vencimentos";
import { formatMoney, semQuebra } from "@partilhado/utils/dinheiro/money";
import {
  agruparPorChave,
  doMes,
  mediaDeMeses,
  mediaMensal,
  mesesRecentes,
  receitasNosTotais,
  rotuloVariacao,
  somarDias,
  somarMeses,
  totalDoMes,
  variacaoMensal,
} from "@partilhado/utils/lancamentos/calculos";
import {
  despesaPorCategoriaRegistradaMes,
  maiorCategoriaRelevante,
} from "@partilhado/utils/lancamentos/despesaPorCategoria";
import {
  despesaRegistradaMes,
  primeiroMesComDespesa,
} from "@partilhado/utils/lancamentos/resumoMensal";
import { aPagarEsteMes } from "@partilhado/utils/cartoes-e-parcelas/compromissos";
import { cartoesDaConta } from "@partilhado/utils/lancamentos/contagemCartoes";
import {
  LIMIAR_PERTO_ORCAMENTO,
  statusOrcamentoMes,
} from "@partilhado/utils/planeamento/orcamento";
import EcraDespesas from "./EcraDespesas";
import EcraInicio from "./EcraInicio";
import EcraPlaneamento from "./EcraPlaneamento";
import EcraReceitas from "./EcraReceitas";

const eur = (c: number) => formatMoney(c, "EUR");
const mes = MES_EXEMPLO;

beforeAll(() => {
  // Só o relógio: o resto dos temporizadores continua real.
  jest.useFakeTimers({
    now: new Date(2026, 6, 15, 12),
    doNotFake: [
      "setTimeout",
      "setInterval",
      "setImmediate",
      "clearTimeout",
      "clearInterval",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  });
});
afterAll(() => jest.useRealTimers());

beforeEach(() => {
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
  useReceitasStore.setState({ itens: receitasExemplo, carregado: true, erro: false });
  useDespesasStore.setState({ itens: despesasExemplo, carregado: true, erro: false });
  useDespesasFixasStore.setState({ itens: fixasExemplo, carregado: true, erro: false });
  useParcelasStore.setState({ itens: parcelasExemplo, carregado: true, erro: false });
  useTransferenciasStore.setState({ itens: transferenciasExemplo, carregado: true, erro: false });
  useVeiculoStore.setState({ dados: veiculoExemplo, carregado: true, erro: false });
  useEventosStore.setState({ itens: eventosExemplo, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes });
});

// ---- A web, escrita à mão como nas páginas ----
const cartoes = cartoesDaConta(cfgExemplo, transferenciasExemplo, receitasExemplo);
const dadosFatura = montarDadosFatura({
  despesas: despesasExemplo,
  despesasFixas: fixasExemplo,
  transferencias: transferenciasExemplo,
  parcelas: parcelasExemplo,
  veiculo: veiculoExemplo,
  receitas: receitasExemplo,
});

/** `components/APagarEsteMes.tsx` e `pages/Calendario.tsx`. */
function vencimentosDaWeb(ym: string) {
  const restante = cfgExemplo.contasCartoes
    .filter((c) => cfgExemplo.tipoCartao[c] === "credit")
    .map((c) => ({
      cartao: c,
      nome: c,
      restante: calcularFatura(c, ym, dadosFatura, cfgExemplo).restante,
    }));
  const proprios = foraDaFatura(
    [...fixasExemplo, ...veiculoExemplo.despesasFixas],
    parcelasExemplo,
    cfgExemplo.tipoCartao,
  );
  return [
    ...vencimentosDeFixas(proprios.fixas, ym, mes, HOJE_EXEMPLO),
    ...vencimentosDeParcelas(
      proprios.parcelas,
      ym,
      cfgExemplo.diaVencimentoFatura,
      mes,
      HOJE_EXEMPLO,
    ),
    ...vencimentosDeFaturas(restante, ym, cfgExemplo.diaVencimentoFatura),
  ];
}

describe("paridade: Início", () => {
  it("resultado do mês, a pagar, categorias, últimos movimentos e aviso", async () => {
    await render(<EcraInicio />);

    // 1-3. Receitas, despesas e resultado (fluxo de caixa: `resultadoDoMes` da web).
    const receitas = totalDoMes(receitasNosTotais(receitasExemplo), mes);
    const despesas = despesaRegistradaMes(
      despesasExemplo,
      fixasExemplo,
      veiculoExemplo,
      mes,
      mes,
      HOJE_EXEMPLO,
      parcelasExemplo,
      undefined,
      cartoes,
    );
    const saldo = receitas - despesas;
    expect(receitas).toBe(245000);
    expect(screen.getByLabelText(`Receitas: ${eur(receitas)}`)).toBeTruthy();
    expect(screen.getByLabelText(`Pago: ${eur(despesas)}`)).toBeTruthy();
    expect(
      screen.getByLabelText(
        `${saldo < 0 ? "−" : ""}€ ${formatMoney(Math.abs(saldo), "EUR").replace("€ ", "")}`,
      ),
    ).toBeTruthy();

    // 4-5. A pagar este mês: total e número de pagamentos (ordenados por dia).
    // `components/APagarEsteMes.tsx`: em atraso, este mês e os próximos dias do seguinte.
    const { vencimentos: pendentes, total } = aPagarEsteMes(
      dadosFatura,
      cfgExemplo,
      mes,
      HOJE_EXEMPLO,
    );
    // Visa 25 jun 12 + Telemóvel 300 + Ginásio 35 + Visa 25 jul 12 + Renda de 5 ago 600.
    expect(total).toBe(95900);
    const frase = `${eur(total)} em ${pendentes.length} ${pendentes.length === 1 ? "pagamento" : "pagamentos"}`;
    expect(
      screen.getByText(new RegExp(`^${frase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`)),
    ).toBeTruthy();

    // 6-7. Categorias: a maior e a sua percentagem, e a segunda.
    const fatias = despesaPorCategoriaRegistradaMes(
      despesasExemplo,
      fixasExemplo,
      veiculoExemplo,
      mes,
      mes,
      HOJE_EXEMPLO,
      parcelasExemplo,
      undefined,
      cartoes,
    ).sort((a, b) => b.valor - a.valor);
    for (const f of fatias.slice(0, 2)) {
      expect(screen.getByLabelText(`${f.categoria}, ${f.pct}%, ${eur(f.valor)}`)).toBeTruthy();
    }

    // 8. O aviso do orçamento, com as palavras de `components/AvisoOrcamento.tsx`.
    const status = statusOrcamentoMes(
      despesasExemplo,
      parcelasExemplo,
      cfgExemplo.orcamentos,
      mes,
      mes,
      HOJE_EXEMPLO,
      { despesasFixas: fixasExemplo, veiculo: veiculoExemplo, cartoes },
    );
    const estouradas = status.filter((s) => s.estourado);
    const pertos = status.filter((s) => !s.estourado && s.pct >= LIMIAR_PERTO_ORCAMENTO);
    const n = estouradas.length + pertos.length;
    expect(n).toBe(2);
    // Com a conta fixa do cartão no previsto, o Lazer passa de «perto» a «acima» do limite.
    expect(estouradas).toHaveLength(2);
    expect(pertos).toHaveLength(0);
    const nomes = [...estouradas, ...pertos].map((s) => s.categoria).join(", ");
    // Dentro do cartão Categorias, não solto no topo do Início.
    expect(
      within(screen.getByLabelText("Categorias")).getByText(`${n} categorias acima do limite`),
    ).toBeTruthy();
    expect(screen.getByLabelText(`${n} categorias acima do limite: ${nomes}`)).toBeTruthy();
  });
});

describe("paridade: Receitas", () => {
  it("os quatro quadros (sem rodapé na lista)", async () => {
    await render(<EcraReceitas />);
    const contadas = receitasNosTotais(receitasExemplo);
    const totalMes = totalDoMes(contadas, mes);
    const anterior = somarMeses(mes, -1);
    const totalAnterior = totalDoMes(contadas, anterior);
    const variacao = variacaoMensal(totalMes, totalAnterior);
    const media = mediaMensal(contadas, mesesRecentes(3, anterior));
    const maior = agruparPorChave(doMes(contadas, mes), (r) => r.fonte)[0];

    // 9. Total do mês (o destaque), 10. maior fonte, 11. vs mês anterior, 12. média, 13. era.
    expect(screen.getByLabelText(eur(totalMes))).toBeTruthy();
    // As outras linhas do quadro estão no verso de «Ver detalhes».
    await fireEvent.press(screen.getByLabelText("Ver detalhes"));
    expect(screen.getByLabelText(`Maior fonte: ${eur(maior.valor)}`)).toBeTruthy();
    expect(screen.getByText(`${maior.nome} · ${maior.pct}%`)).toBeTruthy();
    expect(screen.getByLabelText(`vs junho: ${rotuloVariacao(variacao!)}`)).toBeTruthy();
    expect(screen.getByText(semQuebra(`era ${eur(totalAnterior)}`))).toBeTruthy();
    expect(screen.getByLabelText(`Média (3 meses): ${eur(media!.media)}`)).toBeTruthy();
    expect(media!.meses).toBe(2);

    // 14. Rodapé da lista: no mês não aparece (o quadro já diz a mesma soma).
    expect(screen.queryByText("Total")).toBeNull();
  });
});

describe("Receitas e Despesas já não têm a vista por semana", () => {
  it.each([
    ["Receitas", () => <EcraReceitas />],
    ["Despesas", () => <EcraDespesas abaInicial="despesas" />],
  ] as const)("%s mostra sempre o total do mês, sem «Semana»", async (_nome, montar) => {
    await render(montar());
    expect(screen.queryByLabelText("Semana")).toBeNull();
    expect(screen.queryByLabelText("Período")).toBeNull();
    expect(screen.queryByText("Semana")).toBeNull();
    expect(screen.getByText(_nome === "Despesas" ? "Pago" : "Total do mês")).toBeTruthy();
  });
});

describe("paridade: Despesas", () => {
  it("os quatro quadros, o rodapé e as fixas", async () => {
    await render(<EcraDespesas abaInicial="despesas" />);
    // O Extrato usa a mesma conta do Início (dinheiro que saiu, pela data).
    const doMesM = (m: string) =>
      despesaRegistradaMes(
        despesasExemplo,
        fixasExemplo,
        veiculoExemplo,
        m as typeof mes,
        mes,
        HOJE_EXEMPLO,
        parcelasExemplo,
        undefined,
        cartoes,
      );
    const totalMes = doMesM(mes);
    const anterior = somarMeses(mes, -1);
    const variacao = variacaoMensal(totalMes, doMesM(anterior));
    const media = mediaDeMeses(
      mesesRecentes(3, anterior),
      primeiroMesComDespesa(despesasExemplo, fixasExemplo, parcelasExemplo, veiculoExemplo),
      doMesM,
    );
    const maior = maiorCategoriaRelevante(
      despesaPorCategoriaRegistradaMes(
        despesasExemplo,
        fixasExemplo,
        veiculoExemplo,
        mes,
        mes,
        HOJE_EXEMPLO,
        parcelasExemplo,
        undefined,
        cartoes,
      ),
    )!;

    // 15. Total do mês (o destaque), 16. maior categoria, 17. vs, 18. média.
    expect(screen.getByLabelText(eur(totalMes))).toBeTruthy();
    // As outras linhas do quadro estão no verso de «Ver detalhes».
    await fireEvent.press(screen.getByLabelText("Ver detalhes"));
    expect(screen.getByLabelText(`Maior categoria: ${eur(maior.valor)}`)).toBeTruthy();
    expect(screen.getByLabelText(`vs junho: ${rotuloVariacao(variacao!)}`)).toBeTruthy();
    expect(screen.getByLabelText(`Média (3 meses): ${eur(media!.media)}`)).toBeTruthy();

    // 19. Rodapé: tudo o que foi pago, o mesmo número do quadro.
    expect(screen.getByText(eur(totalMes))).toBeTruthy();
    expect(screen.getByText("Total pago")).toBeTruthy();
  });

  it("20. as fixas: quais estão pagas e quais por pagar", async () => {
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Fixas"));
    for (const f of fixasExemplo) {
      const paga = fixaEfetivamentePaga(f, mes, mes, HOJE_EXEMPLO);
      // A fixa no cartão de crédito ainda sem marca espera pela fatura.
      const credito = cfgExemplo.tipoCartao[f.contaCartao ?? ""] === "credit";
      const estado = paga ? "Pago" : credito ? "Na fatura" : "A pagar";
      const linha = screen.getByLabelText(new RegExp(`^${f.descricao},.*${estado.toLowerCase()}$`));
      expect(within(linha).getByText(estado)).toBeTruthy();
    }
  });
});

describe("paridade: Calendário", () => {
  it("os dois quadros, os dias marcados e os próximos 7 dias", async () => {
    await render(<EcraPlaneamento />);
    // Desde a P7b o Planeamento abre no Orçamento, como a web.
    await fireEvent.press(screen.getByRole("tab", { name: "Calendário" }));
    const doMesVenc = vencimentosDaWeb(mes);
    const eventosJulho = eventosExemplo.filter((e) => e.data.startsWith(mes));
    const comValor = eventosJulho.filter((e) => e.valor !== undefined);
    const aPagar = totalAVencer(doMesVenc) + comValor.reduce((s, e) => s + (e.valor ?? 0), 0);
    const limite = somarDias(HOJE_EXEMPLO, 7);
    const naSemana = naJanela(vencimentosDaWeb(mes), HOJE_EXEMPLO, limite);
    const eventos7 = eventosExemplo.filter((e) => e.data >= HOJE_EXEMPLO && e.data <= limite);
    const aPagar7 = totalAVencer(naSemana) + eventos7.reduce((s, e) => s + (e.valor ?? 0), 0);

    // 21. A pagar no mês, 22. quantos compromissos, 23. vence em 7 dias, 24. quantos.
    expect(screen.getByLabelText(eur(aPagar))).toBeTruthy();
    const qtd = doMesVenc.length + comValor.length;
    expect(screen.getByText(`${qtd} compromisso${qtd > 1 ? "s" : ""} em aberto`)).toBeTruthy();
    const qtd7 = naSemana.length + eventos7.filter((e) => e.valor !== undefined).length;
    expect(aPagar7).toBeGreaterThan(0);
    expect(screen.getByLabelText(`Vence até 22/07: ${eur(aPagar7)}`)).toBeTruthy();
    expect(screen.getByText(`${qtd7} compromisso${qtd7 > 1 ? "s" : ""}`)).toBeTruthy();

    // 25. Dias com evento: 17 e 20 de julho; 26. um dia com vencimento de fixa (dia 20: ginásio).
    expect(screen.getByLabelText(/^Dia 17, com evento$/)).toBeTruthy();
    expect(screen.getByLabelText(/^Dia 20, .*1 vencimento.*com evento$/)).toBeTruthy();

    // 27. Hoje está assinalado.
    expect(screen.getByLabelText(/^Dia 15, hoje/)).toBeTruthy();
  });
});
