// @vitest-environment jsdom

// Smoke de Despesas + o teclado das abas.
//
// O teclado foi validado ao vivo no browser (dev-preview, Despesas/Veículo/
// TVDE: setas, volta nas pontas, Home/End, e o Tab a sair da lista inteira).
// Estes testes existem para isso não voltar a partir-se em silêncio — é
// comportamento que ninguém vê a não ser que navegue por teclado.

import { describe, expect, test, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import type { DespesaCorrente, DespesaFixa } from "../types";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import { KPIS_POR_PAGINA } from "../constants/kpis";
import { mesAtual } from "../utils/lancamentos/calculos";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
const removerDespesa = vi.fn(async () => {});
const alternarPagoDespesaFixa = vi.fn(async () => {});
const atualizarDespesaFixa = vi.fn(async () => {});
const atualizarDespesa = vi.fn(async () => {});
vi.mock("../services/lancamentosService", () => ({
  alternarPagoDespesaFixa: (...a: unknown[]) => alternarPagoDespesaFixa(...(a as [])),
  atualizarDespesa: (...a: unknown[]) => atualizarDespesa(...(a as [])),
  atualizarDespesaFixa: (...a: unknown[]) => atualizarDespesaFixa(...(a as [])),
  criarDespesaFixa: vi.fn(async () => {}),
  removerDespesa: (...a: unknown[]) => removerDespesa(...(a as [])),
}));

const lista = <T,>(itens: T[] = []) => ({ itens, carregado: true, erro: false });

let despesas = lista<DespesaCorrente>();
let fixas = lista<DespesaFixa>();

vi.mock("../stores/lancamentosStore", () => ({
  useReceitasStore: (s: (e: unknown) => unknown) => s({ itens: [], carregado: true, erro: false }),
  useTransferenciasStore: (s: (e: unknown) => unknown) =>
    s({ itens: [], carregado: true, erro: false }),
  useDespesasStore: (s: (e: unknown) => unknown) => s(despesas),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(fixas),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] }, ...lista() }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) =>
    s({ cfg: CONFIG_PADRAO, carregado: true, erro: false }),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: "2026-08" }),
}));
vi.mock("../stores/uiStore", () => ({
  useUiStore: (s: (e: unknown) => unknown) => s({ abrirRegistro: vi.fn() }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const Despesas = (await import("./Despesas")).default;

// Despesas usa `useLocation` (item 4.6, aba pedida por Transações) — precisa
// de um Router em volta, mesmo nos testes que não navegam.
function renderDespesas() {
  return render(
    <MemoryRouter>
      <Despesas />
    </MemoryRouter>,
  );
}

const fixa = (extra: Partial<DespesaFixa> = {}): DespesaFixa => ({
  id: "f1",
  descricao: "Netflix",
  valor: 1590,
  categoria: "Assinaturas",
  pagoPorMes: {},
  ...extra,
});

beforeEach(() => {
  despesas = lista<DespesaCorrente>();
  fixas = lista<DespesaFixa>();
});

describe("Despesas", () => {
  test("monta e abre na aba Correntes", () => {
    renderDespesas();
    expect(screen.getByRole("heading", { name: "Despesas" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Correntes" })).toHaveAttribute("aria-selected", "true");
  });

  test("Correntes é uma secção sem cartão: título Movimentos com a ordem à direita", () => {
    renderDespesas();
    const secao = screen.getByRole("region", { name: "Movimentos" });
    expect(within(secao).getByRole("heading", { name: "Movimentos" })).toBeInTheDocument();
    expect(
      within(secao).getByRole("button", { name: "Ordenar por — atual: Mais recentes" }),
    ).toBeInTheDocument();
  });

  test("sem despesas: estado vazio da aba Correntes", () => {
    renderDespesas();
    expect(screen.getByText(/Nenhuma despesa em agosto 2026/)).toBeInTheDocument();
  });

  test("aba Fixas sem nada mostra o vazio próprio, não o das correntes", async () => {
    renderDespesas();
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));

    expect(screen.getByText("Nenhuma despesa fixa ainda")).toBeInTheDocument();
  });

  test("fixa fora do mês diz que existe noutro mês, não que não existe", async () => {
    // A distinção que o passe de polimento introduziu: nunca ter criado
    // nenhuma é diferente de ter criadas que só não vigoram neste mês.
    fixas = lista([fixa({ inicio: "2026-11" })]);
    renderDespesas();
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));

    expect(screen.getByText(/Nenhuma despesa fixa em agosto 2026/)).toBeInTheDocument();
    expect(screen.getByText(/começam ou terminam em outros meses/)).toBeInTheDocument();
  });

  test("o selo da fixa diz de quem é e em que estado está", async () => {
    fixas = lista([fixa()]);
    renderDespesas();
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));

    // Sem nome próprio, uma lista de fixas dava vários botões "Pendente"
    // indistinguíveis — e sem aria-pressed nada dizia que alternam.
    const selo = screen.getByRole("button", { name: "Netflix — pendente" });
    expect(selo).toHaveAttribute("aria-pressed", "false");
  });
});

// Achado do Gabriel (02/09/2026): a linha da fixa ia direto pra edição, ao
// contrário de toda outra lista do app (Transações, Parcelas, Veículo), que
// abre um menu com Editar/Excluir. Fixas era a única exceção.
describe("menu de ações da linha de fixas (02/09/2026)", () => {
  test("tocar na linha abre o menu com Editar e Apagar, não a edição direto", async () => {
    fixas = lista([fixa()]);
    renderDespesas();
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));

    await userEvent.click(screen.getByText("Netflix"));

    expect(await screen.findByRole("button", { name: "Editar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeInTheDocument();
    // A edição não abre sozinha — só depois de escolher "Editar" no menu.
    expect(screen.queryByRole("heading", { name: "Editar despesa fixa" })).not.toBeInTheDocument();
  });

  test('"Editar" no menu abre a folha de edição', async () => {
    fixas = lista([fixa()]);
    renderDespesas();
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));

    await userEvent.click(screen.getByText("Netflix"));
    await userEvent.click(await screen.findByRole("button", { name: "Editar" }));

    expect(screen.getByRole("heading", { name: "Editar despesa fixa" })).toBeInTheDocument();
  });

  test("o selo Pago/Pendente continua a alternar direto, sem passar pelo menu", async () => {
    fixas = lista([fixa()]);
    renderDespesas();
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));

    await userEvent.click(screen.getByRole("button", { name: "Netflix — pendente" }));

    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    expect(alternarPagoDespesaFixa).toHaveBeenCalledWith("u1", fixa(), "2026-08", true, []);
  });

  // Achado do Gabriel (03/09/2026): apagar uma fixa apagava o registo
  // inteiro, levando junto o histórico de meses já pagos. "Excluir" passa a
  // só encerrar a fixa a partir de hoje (`fim`), sem tocar em `pagoPorMes`.
  test('"Apagar" encerra a fixa a partir de hoje em vez de apagar o registo', async () => {
    fixas = lista([fixa({ pagoPorMes: { "2026-07": true, "2026-08": true } })]);
    renderDespesas();
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));

    await userEvent.click(screen.getByText("Netflix"));
    await userEvent.click(await screen.findByRole("button", { name: "Apagar" }));

    await waitFor(() =>
      expect(atualizarDespesaFixa).toHaveBeenCalledWith("u1", {
        ...fixa({ pagoPorMes: { "2026-07": true, "2026-08": true } }),
        fim: mesAtual(),
      }),
    );
  });
});

// Pedido do Gabriel (29/09/2026): pagar uma parcela pontualmente com um
// cartão diferente do de sempre. Único campo que se abre para edição num
// lançamento de parcela — valor/data/descrição continuam travados.
describe("editar lançamento de parcela — trocar só o cartão", () => {
  const pagamentoParcela = (extra: Partial<DespesaCorrente> = {}): DespesaCorrente =>
    ({
      id: "p1",
      descricao: "Sofá",
      valor: 5000,
      data: "2026-08-03",
      categoria: "Casa",
      origem: "parc",
      parcelaId: "par1",
      parcelaMes: "2026-08",
      nota: "3ª de 10",
      contaCartao: "cartao-antigo",
      ...extra,
    }) as DespesaCorrente;

  beforeEach(() => atualizarDespesa.mockClear());

  test('"Editar" abre a caixa de trocar cartão, não o aviso antigo nem a folha de Despesas', async () => {
    despesas = lista([pagamentoParcela()]);
    renderDespesas();

    await userEvent.click(screen.getByText("Sofá"));
    await userEvent.click(await screen.findByRole("button", { name: "Editar" }));

    const caixa = screen.getByRole("dialog", { name: "Cartão deste pagamento" });
    expect(within(caixa).getByText(/3ª de 10/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Editar lançamento" })).not.toBeInTheDocument();
  });

  test("guardar sem mexer preserva o resto do lançamento intacto", async () => {
    despesas = lista([pagamentoParcela()]);
    renderDespesas();

    await userEvent.click(screen.getByText("Sofá"));
    await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(atualizarDespesa).toHaveBeenCalledWith("u1", pagamentoParcela()));
  });

  test("trocar pra Sem cartão grava contaCartao vazio, sem tocar em parcelaId/parcelaMes", async () => {
    despesas = lista([pagamentoParcela()]);
    renderDespesas();

    await userEvent.click(screen.getByText("Sofá"));
    await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
    await userEvent.click(screen.getByRole("button", { name: /^Cartão/ }));
    await userEvent.click(screen.getByRole("button", { name: "Sem cartão" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() =>
      expect(atualizarDespesa).toHaveBeenCalledWith("u1", {
        ...pagamentoParcela(),
        contaCartao: undefined,
      }),
    );
  });
});

describe("teclado das abas", () => {
  /** Foca o separador activo, que é o único na ordem do Tab. */
  const focarAtivo = () => screen.getByRole("tab", { selected: true }).focus();

  test("só o separador activo está na ordem do Tab", () => {
    renderDespesas();

    expect(screen.getByRole("tab", { name: "Correntes" })).toHaveAttribute("tabindex", "0");
    // O resto sai da ordem do Tab: é isso que faz o Tab entrar e sair do grupo
    // de uma vez, em vez de obrigar a passar por cima de cada separador.
    expect(screen.getByRole("tab", { name: "Fixas" })).toHaveAttribute("tabindex", "-1");
  });

  test("seta para a direita avança e leva o foco consigo", async () => {
    renderDespesas();
    focarAtivo();
    await userEvent.keyboard("{ArrowRight}");

    const fixasTab = screen.getByRole("tab", { name: "Fixas" });
    expect(fixasTab).toHaveAttribute("aria-selected", "true");
    // O foco tem de ir junto, senão a seta seguinte parte de onde a pessoa já
    // não está.
    expect(fixasTab).toHaveFocus();
  });

  test("seta para a esquerda recua", async () => {
    renderDespesas();
    focarAtivo();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");

    expect(screen.getByRole("tab", { name: "Correntes" })).toHaveAttribute("aria-selected", "true");
  });

  test("dá a volta nas duas pontas", async () => {
    renderDespesas();
    focarAtivo();

    // Da última para a primeira.
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Correntes" })).toHaveAttribute("aria-selected", "true");

    // E da primeira para a última.
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Fixas" })).toHaveAttribute("aria-selected", "true");
  });

  test("cima e baixo funcionam como esquerda e direita", async () => {
    // Quem usa leitor de ecrã em modo de aplicação tenta as duas.
    renderDespesas();
    focarAtivo();

    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("tab", { name: "Fixas" })).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("tab", { name: "Correntes" })).toHaveAttribute("aria-selected", "true");
  });

  test("Home e End saltam para as pontas", async () => {
    renderDespesas();
    focarAtivo();

    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Fixas" })).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Correntes" })).toHaveAttribute("aria-selected", "true");
  });

  test("teclas que não são nossas passam adiante", async () => {
    // Travar tudo seria pior do que não fazer nada: a página tem de continuar
    // a responder ao resto do teclado com o foco num separador.
    renderDespesas();
    focarAtivo();
    await userEvent.keyboard("{PageDown}");

    expect(screen.getByRole("tab", { name: "Correntes" })).toHaveAttribute("aria-selected", "true");
  });

  test("o separador aponta para o painel, e o painel de volta para ele", () => {
    renderDespesas();

    const aba = screen.getByRole("tab", { name: "Correntes" });
    const painel = screen.getByRole("tabpanel");
    // O par que faltava ao padrão ARIA: sem ele, um leitor de ecrã anuncia
    // "separador" sem ter região nenhuma associada para onde saltar.
    expect(aba).toHaveAttribute("aria-controls", painel.id);
    expect(painel).toHaveAttribute("aria-labelledby", aba.id);
  });
});

// ---------------------------------------------------------------------------
// Reembolso: a despesa negativa que reduz a categoria.
// ---------------------------------------------------------------------------

const gasto = (extra: Partial<DespesaCorrente> = {}): DespesaCorrente =>
  ({
    id: "d1",
    descricao: "Jantar de equipa",
    valor: 10000,
    data: "2026-08-03",
    categoria: "Restaurante",
    ...extra,
  }) as DespesaCorrente;

const devolvido = (extra: Partial<DespesaCorrente> = {}): DespesaCorrente =>
  gasto({
    id: "r1",
    descricao: "Reembolso jantar",
    valor: -7500,
    data: "2026-08-05",
    origem: "reemb",
    reembolsoDeId: "d1",
    ...extra,
  });

describe("Despesas com reembolso", () => {
  test("o reembolso aparece com + e em valor absoluto, não '− -75,00'", async () => {
    // A lista de despesas é tom="vermelho" e punha "−" em tudo. Com o valor já
    // negativo, saía o sinal duas vezes e o número ficava ilegível.
    despesas = lista([gasto(), devolvido()]);
    renderDespesas();

    const linha = screen.getByText("Reembolso jantar").closest("button")!;
    expect(linha.textContent).toContain("+");
    expect(linha.textContent).not.toContain("-75");
    expect(linha.textContent).not.toContain("−75");
  });

  test("a despesa comum mostra só o valor, sem sinal — só o dinheiro que volta leva +", () => {
    despesas = lista([gasto()]);
    renderDespesas();

    const linha = screen.getByText("Jantar de equipa").closest("button")!;
    expect(linha.textContent).toContain("€ 100,00");
    expect(linha.textContent).not.toContain("−");
    expect(linha.textContent).not.toContain("+");
  });

  test("a linha da despesa original mostra a conta do líquido", async () => {
    despesas = lista([gasto(), devolvido()]);
    renderDespesas();

    // "100,00 − 75,00 reembolsado = 25,00 líquido"
    expect(screen.getByText(/reembolsado/)).toBeInTheDocument();
    expect(screen.getByText(/líquido/)).toBeInTheDocument();
  });

  test("despesa sem reembolso não ganha linha nenhuma a mais", () => {
    despesas = lista([gasto()]);
    renderDespesas();
    expect(screen.queryByText(/reembolsado/)).not.toBeInTheDocument();
  });

  // Item 2 do lote de UX/nav (30/08): a linha inteira abre o menu único de
  // ações — Excluir vira uma opção dele, ao lado de Editar.
  test("Apagar no menu de ações da linha pede confirmação e apaga a despesa", async () => {
    despesas = lista([gasto()]);
    renderDespesas();

    await userEvent.click(screen.getByText("Jantar de equipa"));
    const eliminar = await screen.findByRole("button", { name: "Apagar" });
    await userEvent.click(eliminar);

    await waitFor(() => expect(removerDespesa).toHaveBeenCalledWith("u1", "d1"));
  });

  test("o total do mês já vem líquido", () => {
    // 100,00 − 75,00 = 25,00. Sem netar, o rodapé contradizia o donut.
    despesas = lista([gasto(), devolvido()]);
    renderDespesas();

    const rodape = screen.getByText("Soma das despesas do dia a dia · agosto 2026").closest("div")!;
    expect(rodape.textContent).toContain("25,00");
  });
});

describe("KPIs de Despesas", () => {
  const despesa = (extra: Partial<DespesaCorrente> = {}): DespesaCorrente =>
    ({
      id: "d1",
      descricao: "Mercado",
      valor: 50000,
      data: "2026-08-05",
      categoria: "Alimentação",
      ...extra,
    }) as DespesaCorrente;

  test("os quatro cartões, com os rótulos que Definições espera", () => {
    // Mesma amarra de Receitas: a escolha de "KPIs no mobile" casa por texto, e
    // divergir daqui não rebenta nada — só faz a página cair calada nos dois
    // primeiros cartões.
    despesas = lista([despesa()]);
    renderDespesas();

    const pagina = KPIS_POR_PAGINA.find((p) => p.id === "despesas")!;
    const esperados = pagina.rotulos;
    expect(esperados).toHaveLength(4);
    // "vs mês passado" mostra o nome do mês ("vs julho"); a chave é que casa.
    const visivel = (r: string) =>
      r === "vs mês passado" ? "vs julho" : (pagina.textos?.[r] ?? r);
    for (const rotulo of esperados) {
      expect(screen.getByText(visivel(rotulo))).toBeInTheDocument();
    }
  });

  test("Maior categoria mostra o dinheiro em cima e o nome por baixo", () => {
    // Alimentação = 500 + 400 = 900; nenhuma linha sozinha vale isso, então o
    // que se encontra é mesmo o cartão.
    despesas = lista([
      despesa({ id: "d1", valor: 50000 }),
      despesa({ id: "d2", valor: 40000 }),
      despesa({ id: "d3", valor: 35000, categoria: "Transporte" }),
    ]);
    renderDespesas();

    expect(screen.getByText("€ 900,00")).toBeInTheDocument();
  });

  test("vs mês passado: a variação contra o mês anterior", () => {
    despesas = lista([
      despesa({ id: "d0", valor: 100000, data: "2026-07-05" }),
      despesa({ id: "d1", valor: 125000 }),
    ]);
    renderDespesas();

    expect(screen.getByText("+25%")).toBeInTheDocument();
    expect(screen.getByText("era € 1.000,00")).toBeInTheDocument();
  });

  test("primeiro mês de uso: 'Novo' em vez de uma percentagem impossível", () => {
    despesas = lista([despesa({ valor: 125000 })]);
    renderDespesas();

    expect(screen.getByText("Novo")).toBeInTheDocument();
  });

  test("Média (3 meses): a referência estável contra a qual ler o mês de agora", () => {
    // Substituiu "Lançamentos (mês)", que só contava as linhas da lista logo
    // abaixo — o número já estava à vista e não dizia nada de novo.
    despesas = lista([
      despesa({ id: "d5", valor: 10000, data: "2026-05-10" }),
      despesa({ id: "d6", valor: 20000, data: "2026-06-10" }),
      despesa({ id: "d7", valor: 30000, data: "2026-07-10" }),
      despesa({ id: "d8", valor: 99900, data: "2026-08-10" }),
    ]);
    renderDespesas();

    // (100 + 200 + 300) / 3 = 200. O mês exibido fica de fora de propósito: a
    // meio do mês ele arrastaria para baixo a própria referência.
    expect(screen.getByText("€ 200,00")).toBeInTheDocument();
    // Com os 3 meses completos não há detalhe nenhum.
    expect(screen.queryByText(/meses de dados/)).not.toBeInTheDocument();
  });

  test("Média (3 meses): só conta os meses que já existiam", () => {
    // Quem começou em julho não gasta "um terço" — dividir por três fixo fazia
    // o cartão mentir para baixo justamente em quem tem pouco tempo de app.
    despesas = lista([despesa({ id: "d7", valor: 30000, data: "2026-07-10" })]);
    renderDespesas();

    expect(screen.getByText("só 1 mês de dados")).toBeInTheDocument();
  });

  test("Média (3 meses): sem passado nenhum, o cartão diz que não sabe", () => {
    despesas = lista([despesa({ valor: 50000 })]);
    renderDespesas();

    expect(screen.getByText("sem meses anteriores")).toBeInTheDocument();
  });
});
