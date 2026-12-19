// @vitest-environment jsdom

// O formulário de registo rápido, do ponto de vista do reembolso.
//
// O que se protege aqui é a tradução entre o que a pessoa escreve e o que fica
// guardado: ela escreve 75 (positivo, como o dinheiro que recebeu de volta) e
// o app tem de gravar -75 com origem "reemb". Se essa negação se perder, o
// reembolso passa a SOMAR à despesa em vez de a reduzir — o jantar de 100 €
// vira 175 € e ninguém percebe porquê.

import { describe, expect, test, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DespesaCorrente, Receita } from "../types";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import { lista, veiculoVazio } from "../testes/dobras";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));

const criarDespesa = vi.fn(async () => "novo");
const atualizarDespesa = vi.fn(async () => {});
const criarReceita = vi.fn(async () => "novo");

vi.mock("../services/lancamentosService", () => ({
  criarDespesa: (...a: unknown[]) => criarDespesa(...(a as [])),
  atualizarDespesa: (...a: unknown[]) => atualizarDespesa(...(a as [])),
  criarReceita: (...a: unknown[]) => criarReceita(...(a as [])),
  atualizarReceita: vi.fn(async () => {}),
  removerDespesa: vi.fn(async () => {}),
  removerReceita: vi.fn(async () => {}),
}));
const criarCarga = vi.fn(async () => {});
vi.mock("../services/veiculoService", () => ({
  criarCarga: (...a: unknown[]) => criarCarga(...(a as [])),
  criarDespesaVeiculo: vi.fn(async () => {}),
}));
vi.mock("../services/parcelasService", () => ({ criarParcela: vi.fn(async () => {}) }));

let despesas = lista<DespesaCorrente>();
let receitas = lista<Receita>();
let estadoUi = {
  registroAberto: true,
  registroTipo: "despesa" as const,
  editandoId: null as string | null,
  abrirRegistro: vi.fn(),
  fecharRegistro: vi.fn(),
  abrirMenuRegistro: vi.fn(),
};

vi.mock("../stores/uiStore", () => ({
  useUiStore: Object.assign((s?: (e: unknown) => unknown) => (s ? s(estadoUi) : estadoUi), {
    getState: () => estadoUi,
  }),
}));
vi.mock("../stores/lancamentosStore", () => ({
  useDespesasFixasStore: (s: (e: unknown) => unknown) =>
    s({ itens: [], carregado: true, erro: false }),
  useTransferenciasStore: (s: (e: unknown) => unknown) =>
    s({ itens: [], carregado: true, erro: false }),
  useDespesasStore: (s: (e: unknown) => unknown) => s(despesas),
  useReceitasStore: (s: (e: unknown) => unknown) => s(receitas),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) => s(veiculoVazio()),
}));
let cfg = CONFIG_PADRAO;
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg, carregado: true, erro: false }),
}));
vi.mock("../stores/toastStore", () => ({ mostrarToast: vi.fn() }));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const RegistroRapido = (await import("./RegistroRapido")).default;

/** Preenche o mínimo e ESPERA que o valor tenha assentado no campo.
 *
 *  A espera não é cerimónia: o `CampoMoeda` é controlado e reconstrói o texto
 *  a cada tecla. Sem confirmar que a última chegou, o clique em Salvar podia
 *  cair com o valor ainda a null, a validação barrava o submit e o teste
 *  falhava com "undefined is not iterable" — a apontar para o mock em vez de
 *  para a causa. Falhava uma vez em cada três, e só na suite completa, que é
 *  o pior tipo de teste que há. */
async function preencher(centavos: string) {
  await userEvent.type(screen.getByLabelText(/Descrição|Nome/i), "Jantar de equipa");
  const campoValor = screen.getByLabelText(/Quanto|Valor/i);
  await userEvent.clear(campoValor);
  await userEvent.type(campoValor, centavos);

  // O CampoMoeda mostra só o número ("75,00"), sem símbolo — o símbolo vive no
  // rótulo ao lado.
  const esperado = (Number(centavos) / 100).toFixed(2).replace(".", ",");
  await waitFor(() => expect(campoValor).toHaveValue(esperado));
}

/** Submete e espera a gravação — que é assíncrona dentro do `salvar`. */
async function submeter() {
  await userEvent.click(screen.getByRole("button", { name: /Guardar|Registar/i }));
  await waitFor(() => expect(criarDespesa).toHaveBeenCalledTimes(1));
}

beforeEach(() => {
  despesas = lista<DespesaCorrente>();
  receitas = lista<Receita>();
  estadoUi = { ...estadoUi, editandoId: null, registroTipo: "despesa" };
  cfg = CONFIG_PADRAO;
  criarDespesa.mockClear();
  atualizarDespesa.mockClear();
  criarCarga.mockClear();
  criarReceita.mockClear();
});

describe("segmentado Despesa / Reembolso", () => {
  test("aparece do lado da despesa, e começa em Despesa", () => {
    render(<RegistroRapido />);

    const grupo = screen.getByRole("radiogroup", { name: "Natureza" });
    expect(grupo).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Gasto", checked: true })).toBeInTheDocument();
  });

  test("o seletor de despesa de origem só aparece com Reembolso escolhido", async () => {
    render(<RegistroRapido />);

    expect(
      screen.queryByRole("button", { name: /Reembolso de qual despesa/ }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Reembolso" }));
    expect(screen.getByRole("button", { name: /Reembolso de qual despesa/ })).toBeInTheDocument();
  });

  test("escolher Reembolso desmarca E esconde Parcelada", async () => {
    // Um reembolso não se parcela. Não basta desmarcar: com o interruptor
    // ainda à mão, marcá-lo depois fazia o submit cair no ramo da parcela —
    // que ignora a `origem` e o sinal — e o reembolso desaparecia sem aviso.
    render(<RegistroRapido />);

    await userEvent.click(screen.getByRole("checkbox", { name: /Parcelada/ }));
    expect(screen.getByRole("checkbox", { name: /Parcelada/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await userEvent.click(screen.getByRole("radio", { name: "Reembolso" }));
    expect(screen.queryByRole("checkbox", { name: /Parcelada/ })).not.toBeInTheDocument();

    // E volta quando se escolhe Gasto outra vez, desmarcada.
    await userEvent.click(screen.getByRole("radio", { name: "Gasto" }));
    expect(screen.getByRole("checkbox", { name: /Parcelada/ })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  test("não aparece do lado da receita", () => {
    // Uma receita já é dinheiro a entrar; um "reembolso de receita" não
    // significa nada neste modelo.
    estadoUi = { ...estadoUi, registroTipo: "receita" as never };
    render(<RegistroRapido />);

    expect(screen.queryByRole("radiogroup", { name: "Natureza" })).not.toBeInTheDocument();
  });
});

describe("gravação do reembolso", () => {
  test("o valor escrito em positivo é gravado NEGATIVO, com origem reemb", async () => {
    render(<RegistroRapido />);

    await userEvent.click(screen.getByRole("radio", { name: "Reembolso" }));
    await preencher("7500");
    await submeter();

    const [, dados] = criarDespesa.mock.calls[0] as unknown as [string, DespesaCorrente];
    // 75,00 escritos → -7500 guardados. É esta negação que faz a categoria
    // netar sozinha no donut, no orçamento e nos KPIs.
    expect(dados.valor).toBe(-7500);
    expect(dados.origem).toBe("reemb");
  });

  test("uma despesa normal continua positiva e sem origem", async () => {
    render(<RegistroRapido />);

    await preencher("4250");
    await submeter();

    const [, dados] = criarDespesa.mock.calls[0] as unknown as [string, DespesaCorrente];
    expect(dados.valor).toBe(4250);
    expect(dados.origem).toBeUndefined();
  });

  test("sem escolher despesa de origem, grava na mesma (o vínculo é opcional)", async () => {
    render(<RegistroRapido />);

    await userEvent.click(screen.getByRole("radio", { name: "Reembolso" }));
    await preencher("7500");
    await submeter();

    const [, dados] = criarDespesa.mock.calls[0] as unknown as [string, DespesaCorrente];
    expect(dados.reembolsoDeId).toBeUndefined();
    expect(dados.valor).toBe(-7500);
  });
});

// Bug corrigido (19/10): editar uma receita, trocar para o lado Despesa (o
// seletor "Receita ou despesa" da edição) e escolher Reembolso nessa mesma
// troca gravava uma despesa comum — valor positivo, sem origem "reemb" — a
// escolha de Reembolso era descartada em silêncio porque esse ramo do
// submit (criar do outro lado + apagar o original) não passava pelo mesmo
// tratamento que o ramo normal já dá ao reembolso.
describe("trocar de Receita para Despesa na edição, com Reembolso escolhido", () => {
  test("grava a despesa NEGATIVA, com origem reemb", async () => {
    receitas = lista<Receita>([
      {
        id: "r1",
        descricao: "Venda de equipamento",
        valor: 10000,
        data: "2026-10-05",
        fonte: "Outros",
      },
    ]);
    estadoUi = { ...estadoUi, editandoId: "r1", registroTipo: "receita" as never };
    render(<RegistroRapido />);

    await userEvent.click(screen.getByRole("radio", { name: "Despesa" }));
    await userEvent.click(screen.getByRole("radio", { name: "Reembolso" }));
    await submeter();

    const [, dados] = criarDespesa.mock.calls[0] as unknown as [string, DespesaCorrente];
    expect(dados.valor).toBe(-10000);
    expect(dados.origem).toBe("reemb");
  });
});

// Item 4 do lote de UX/nav (30/08): Nome + Nota (dois campos lado a lado)
// viraram um só, "Descrição" — e o Valor ganhou "Quanto?" como rótulo, em
// vez de "Valor (€)".
describe("campo único Descrição, sem Nota separada (item 4)", () => {
  test("não existe mais campo de Nota", () => {
    render(<RegistroRapido />);
    expect(screen.queryByLabelText(/Nota/i)).not.toBeInTheDocument();
  });

  test("o rótulo do Valor agora é 'Quanto?'", () => {
    render(<RegistroRapido />);
    expect(screen.getByLabelText(/Quanto\?/i)).toBeInTheDocument();
  });

  test("o que se escreve em Descrição grava em descricao — nota nunca é enviada", async () => {
    render(<RegistroRapido />);
    await preencher("4250");
    await submeter();

    const [, dados] = criarDespesa.mock.calls[0] as unknown as [string, DespesaCorrente];
    expect(dados.descricao).toBe("Jantar de equipa");
    expect(dados.nota).toBeUndefined();
  });
});

// Item B1: o sub-formulário de carga mostra kWh, litros, ou os dois (com
// escolha) conforme o tipo de veículo configurado — não é mais sempre kWh.
describe("abastecimento — campos conforme o tipo de veículo (item B1)", () => {
  beforeEach(() => {
    estadoUi = { ...estadoUi, registroTipo: "carga" as never };
  });

  test("elétrico (default): só kWh, sem toggle de dimensão", () => {
    render(<RegistroRapido />);

    expect(screen.getByLabelText("kWh")).toBeInTheDocument();
    expect(screen.queryByLabelText("Litros")).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Elétrico ou combustível" })).toBeNull();
  });

  test("combustão: só litros, sem toggle de dimensão", () => {
    cfg = { ...CONFIG_PADRAO, tipoVeiculo: "combustao" };
    render(<RegistroRapido />);

    expect(screen.getByLabelText("Litros")).toBeInTheDocument();
    expect(screen.queryByLabelText("kWh")).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Elétrico ou combustível" })).toBeNull();
  });

  test("híbrido: toggle aparece, começa em Elétrico, e troca o campo ao clicar", async () => {
    cfg = { ...CONFIG_PADRAO, tipoVeiculo: "hibrido" };
    render(<RegistroRapido />);

    expect(screen.getByLabelText("kWh")).toBeInTheDocument();
    const toggle = screen.getByRole("radiogroup", { name: "Elétrico ou combustível" });
    expect(toggle).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Combustível" }));

    expect(screen.getByLabelText("Litros")).toBeInTheDocument();
    expect(screen.queryByLabelText("kWh")).not.toBeInTheDocument();
    // Sessão é conceito só do carregamento elétrico — some ao trocar.
    expect(screen.queryByLabelText("Sessão (opcional)")).not.toBeInTheDocument();
  });

  test("elétrico/combustão puro não tem campo Sessão fora do elétrico", () => {
    cfg = { ...CONFIG_PADRAO, tipoVeiculo: "combustao" };
    render(<RegistroRapido />);
    expect(screen.queryByLabelText("Sessão (opcional)")).not.toBeInTheDocument();
  });
});

// Achado do Gabriel (05/09/2026): carregou o carro de graça (posto público,
// no trabalho) e não conseguia salvar — a validação de "Quanto?" exigia
// maior que zero pra qualquer tipo, carga incluída. Só a carga aceita zero
// agora: um carregador grátis é um abastecimento de verdade, só sem custo.
describe("carga com custo zero — carregador grátis (05/09/2026)", () => {
  beforeEach(() => {
    estadoUi = { ...estadoUi, registroTipo: "carga" as never };
    cfg = { ...CONFIG_PADRAO, locaisCarregamento: ["Trabalho"], tipoVeiculo: "eletrico" };
  });

  test("custo total 0 salva a carga, não pede confirmação de erro", async () => {
    render(<RegistroRapido />);

    await userEvent.click(screen.getByRole("radio", { name: "Trabalho" }));
    await userEvent.type(screen.getByLabelText("kWh"), "40");
    // "Quanto?" no modo custo total, por omissão.
    await userEvent.type(screen.getByLabelText(/Quanto/i), "0");
    await userEvent.click(screen.getByRole("button", { name: /Guardar|Registar/i }));

    await waitFor(() => expect(criarCarga).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    const [, dados] = criarCarga.mock.calls[0] as unknown as [
      unknown,
      { custo: number; kwh: number },
    ];
    expect(dados.custo).toBe(0);
    expect(dados.kwh).toBe(40);
  });
});

describe("erro de validação — achado da auditoria de Acessibilidade", () => {
  test("valor zero associa o campo de valor ao erro via aria-describedby", async () => {
    render(<RegistroRapido />);

    // "0,00" passa a validação HTML5 required (não está vazio) mas falha a
    // checagem de JS (valor <= 0) — é o único jeito de chegar no erro sem o
    // navegador bloquear o submit antes.
    await preencher("0");
    await userEvent.click(screen.getByRole("button", { name: /Guardar|Registar/i }));

    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Valor inválido");
    expect(criarDespesa).not.toHaveBeenCalled();

    const idErro = alerta.id;
    expect(idErro).toBeTruthy();
    expect(screen.getByLabelText(/Quanto/i)).toHaveAttribute("aria-describedby", idErro);
  });
});

describe("nº de parcelas — atalhos e o seletor 'Outro número'", () => {
  // Com "Parcelada" marcada apareciam os atalhos 3x/6x/9x/12x E, logo abaixo,
  // um seletor "Outro número de parcelas" já a mostrar "3x". Os dois pareciam
  // dois controlos a mandar no mesmo número ao mesmo tempo.
  test("com um atalho aceso, o seletor não mostra número nenhum", async () => {
    render(<RegistroRapido />);
    await userEvent.click(screen.getByRole("checkbox", { name: /Parcelada/ }));

    expect(screen.getByRole("button", { name: "3x", pressed: true })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Outro número de parcelas.*Escolher/ }),
    ).toBeInTheDocument();
  });

  test("o seletor só oferece números que os atalhos não cobrem", async () => {
    render(<RegistroRapido />);
    await userEvent.click(screen.getByRole("checkbox", { name: /Parcelada/ }));
    await userEvent.click(screen.getByRole("button", { name: /Outro número de parcelas/ }));

    const folha = screen.getByRole("dialog", { name: "Outro número de parcelas" });
    const opcoes = within(folha)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(opcoes).toContain("2x");
    expect(opcoes).toContain("5x");
    expect(opcoes).not.toContain("3x");
    expect(opcoes).not.toContain("12x");
  });
});

// O seletor de tipo (Despesa/Receita/Veículo) saiu do Registro Rápido —
// ajuste A do lote de 30/08. Quem decide o tipo agora é o menu do "+"
// (MenuRegistroRapido), e é lá que a cobertura de "módulo Veículo
// desligado" mora (ver MenuRegistroRapido.test.tsx).

describe("botão voltar e título por tipo (ajuste A, 30/08)", () => {
  test("criando: mostra Voltar, que fecha e reabre o menu do +", async () => {
    estadoUi = { ...estadoUi, editandoId: null, registroTipo: "despesa" };
    render(<RegistroRapido />);

    const voltar = screen.getByRole("button", { name: "Voltar" });
    await userEvent.click(voltar);

    expect(estadoUi.fecharRegistro).toHaveBeenCalled();
    expect(estadoUi.abrirMenuRegistro).toHaveBeenCalled();
  });

  test("editando: sem Voltar — não veio do menu do +", () => {
    despesas = lista<DespesaCorrente>([
      { id: "d1", descricao: "Mercado", valor: 4200, data: "2026-08-10", categoria: "Alimentação" },
    ]);
    estadoUi = { ...estadoUi, editandoId: "d1", registroTipo: "despesa" };
    render(<RegistroRapido />);

    expect(screen.queryByRole("button", { name: "Voltar" })).not.toBeInTheDocument();
  });

  test("título muda com o tipo: Nova despesa / Nova receita / Veículo", () => {
    estadoUi = { ...estadoUi, editandoId: null, registroTipo: "despesa" };
    const { rerender } = render(<RegistroRapido />);
    expect(screen.getByRole("heading", { name: "Nova despesa" })).toBeInTheDocument();

    estadoUi = { ...estadoUi, registroTipo: "receita" as never };
    rerender(<RegistroRapido />);
    expect(screen.getByRole("heading", { name: "Nova receita" })).toBeInTheDocument();

    estadoUi = { ...estadoUi, registroTipo: "carga" as never };
    rerender(<RegistroRapido />);
    expect(screen.getByRole("heading", { name: "Veículo" })).toBeInTheDocument();
  });
});
