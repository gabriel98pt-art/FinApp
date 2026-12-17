// Confirmar a importação na NATIVA (P6c): o ecrã verdadeiro, do «Importar N» até à gravação. Os casos
// de `testes/casosImportacaoEscrita.ts` (escritos à mão) correm aqui como a pessoa os faria: a
// «Conta de todas», a folha das duplicatas, a confirmação. `gravarPatch` tem de ser chamado UMA vez
// e com o pacote do caso, byte a byte (`JSON.stringify`); a web chega ao mesmo estado final (ver
// `pages/importar/ImportacaoEscritaParidade.test.tsx`). Só na nativa: o pagamento de fatura
// bloqueado, o existente ligado a uma parcela e as 2000 linhas. Mais o comportamento do ecrã:
// filtros, grupos, a folha da linha, o rascunho selado e as falhas de gravação.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { registrarErro } from "@partilhado/services/erroService";
import { gravarPatch, lerFila, lerQuarentena } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_ESCRITA,
  CASO_EXISTENTE_LIGADO,
  LINHA_PAGAMENTO_FATURA,
  CONTA_D,
  cfgImportacao,
  contaDeImportacao,
  duplicataDe,
  idN,
  linhaDe,
  linhasEnormes,
  type CasoEscrita,
} from "@partilhado/testes/casosImportacaoEscrita";
import { MSG_RECUSADO } from "@partilhado/utils/dados/erroDados";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { lerFicheiroEscolhido } from "../importacao/lerFicheiro";
import { usePendentesImportacao } from "../importacao/pendentesImportacao";
import { getDocumentAsync } from "expo-document-picker";
import { fixarRelogio } from "./dadosDeTeste";
import { opcaoDeConta } from "../prova/opcaoDeConta";
import { esquecerFolhas, instantaneos } from "./folhaDeTeste";
import EcraImportar from "./EcraImportar";

// O seletor de ficheiros e o leitor de PDF não existem no jest (aqui só interessa a confirmação).
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({ File: class {} }));
// A leitura do ficheiro tem testes próprios (`lerFicheiro.test.ts`): aqui só o que ela devolve.
jest.mock("../importacao/lerFicheiro", () => ({ lerFicheiroEscolhido: jest.fn() }));
jest.mock("../pdf/useLeitorPdf", () => ({
  useLeitorPdf: () => ({ vista: null, ler: jest.fn(), cancelar: jest.fn() }),
}));

// ---- O banco e a caixa de saída são simulados: o que interessa é o que chega a `gravarPatch` ----
let mockN = 0;
jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  ref: () => ({}),
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que são pedidos.
  push: () => ({ key: `ID_${++mockN}` }),
}));
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  lerFila: jest.fn(() => []),
  lerQuarentena: jest.fn(() => []),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));
// A folha nativa não existe no jest (ver `folhaDeTeste.tsx`, que regista as que estão abertas ao
// mesmo tempo).
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/EcraSobreposto", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/PainelFlutuante", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

/** Um caso em que a pessoa já deixou tudo completo (conta escolhida em cada linha): 2 lançamentos. */
const CASO_COMPLETO = CASOS_ESCRITA[1];

const patch = gravarPatch as jest.Mock;
const confirmar = confirmarAcao as jest.Mock;

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });

/** A conta do caso nas stores e o rascunho com as linhas como a pessoa as deixou. */
function prepararConta(c: Pick<CasoEscrita, "cfg" | "linhas">) {
  const conta = contaDeImportacao();
  useCfgStore.setState({ cfg: cfgImportacao(c.cfg), carregado: true, erro: false });
  useReceitasStore.setState(lista(conta.receitas));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista(conta.fixas));
  useTransferenciasStore.setState(lista(conta.transferencias));
  useParcelasStore.setState(lista([]));
  useVeiculoStore.setState({
    dados: { cargas: conta.cargas, despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
  useImportacaoStore.getState().resetar();
  useImportacaoStore.getState().setLinhas(c.linhas);
}

beforeEach(() => {
  jest.clearAllMocks();
  (lerFila as jest.Mock).mockReturnValue([]);
  (lerQuarentena as jest.Mock).mockReturnValue([]);
  mockN = 0;
  esquecerFolhas();
  useHistoricoStore.getState().parar();
  patch.mockReset();
  patch.mockResolvedValue(undefined);
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  usePendentesImportacao.setState({ porConta: {} });
});

const botao = (nome: string | RegExp) => screen.getByRole("button", { name: nome });

/** Do «Importar N» ao fim, como a pessoa. */
async function percorrer(c: CasoEscrita) {
  prepararConta(c);
  await render(<EcraImportar />);
  if (c.contaEmMassa) {
    await fireEvent.press(botao("Conta de todas as linhas, Conta de todas…"));
    await fireEvent.press(botao(opcaoDeConta(c.contaEmMassa)));
  }
  await fireEvent.press(botao(`Importar ${c.total}`));
  if (c.comFolhaDuplicatas) {
    const dups = await screen.findByLabelText("Folha Isto já parece existir");
    for (const [i, posicao] of (c.apagarNaFolha ?? []).entries()) {
      const botoes = within(dups).getAllByRole("button", {
        name: /^(Apagar o existente…|Desmarcar o mês pago…)$/,
      });
      await fireEvent.press(botoes[posicao - i]);
      await fireEvent.press(within(dups).getByRole("button", { name: /^Sim, / }));
    }
    await fireEvent.press(within(dups).getByRole("button", { name: "Importar mesmo assim" }));
  }
  const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
  await fireEvent.press(within(confirmacao).getByRole("button", { name: `Importar ${c.total}` }));
  await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
}

describe("EcraImportar (nativa): a confirmação grava o pacote do caso escrito à mão", () => {
  for (const c of CASOS_ESCRITA) {
    it(c.nome, async () => {
      await percorrer(c);
      // UM pedido, com o pacote byte a byte.
      expect(patch).toHaveBeenCalledTimes(1);
      expect(patch.mock.calls[0][0]).toBe("A");
      expect(JSON.stringify(patch.mock.calls[0][1])).toBe(JSON.stringify(c.pacote));
      // O rascunho ficou selado com os ids pedidos, pela ordem, e marcado como importado.
      expect(useImportacaoStore.getState().idsDaConfirmacao).toEqual(
        Array.from({ length: c.total }, (_, i) => idN(i + 1)),
      );
      expect(useImportacaoStore.getState().totalImportado).toBe(c.total);
      expect(
        await screen.findByText(
          c.total === 1 ? "1 lançamento importado" : `${c.total} lançamentos importados`,
        ),
      ).toBeTruthy();
      // Duas folhas nativas nunca ao mesmo tempo (a das duplicatas sai antes de a confirmação abrir).
      expect(
        instantaneos.some(
          (a) => a.includes("Isto já parece existir") && a.includes("Rever antes de importar"),
        ),
      ).toBe(false);
    });
  }
});

describe("EcraImportar (nativa): só na nativa", () => {
  it("um pagamento de fatura completo já não trava; um sem cartão trava, e desmarcá-lo liberta o botão", async () => {
    prepararConta({
      linhas: [
        linhaDe({ id: 1, descricao: "Pão Exemplo", valor: -150, contaEscolhida: "Conta D" }),
        { ...LINHA_PAGAMENTO_FATURA, fatCartaoEscolhido: "" },
      ],
    });
    await render(<EcraImportar />);
    expect(screen.getByText("Atenção · Falta cartão")).toBeTruthy();
    expect(
      screen.getByText("2 marcados para importar · 0 de fora · 1 linha por completar"),
    ).toBeTruthy();
    const importar = botao("Importar 2");
    expect(importar.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(importar);
    expect(patch).not.toHaveBeenCalled();

    // Na folha da linha os campos da fatura estão à vista, sem a frase de que não se importa.
    await fireEvent.press(screen.getByLabelText(/^PAGAMENTO CARTAO EXEMPLO,/));
    const editar = await screen.findByLabelText("Folha Editar linha");
    expect(within(editar).queryByText(/ainda não se importam/)).toBeNull();
    expect(within(editar).getByLabelText("Conta que pagou, Conta D · conta")).toBeTruthy();
    await fireEvent.press(within(editar).getByRole("button", { name: "Fechar Editar linha" }));

    // Desmarcar a linha liberta o botão (e fica de fora).
    await fireEvent.press(
      screen.getByRole("checkbox", { name: "Importar PAGAMENTO CARTAO EXEMPLO" }),
    );
    await waitFor(() => expect(botao("Importar 1").props.accessibilityState.disabled).toBe(false));
    expect(screen.getByText("1 marcado para importar · 1 de fora")).toBeTruthy();
  });

  it("um existente ligado a uma parcela só se apaga com a confirmação explícita dentro da folha", async () => {
    const { linhas, pacoteSemApagar } = CASO_EXISTENTE_LIGADO;
    // Sem confirmar: toca em «Apagar o existente…», lê o aviso e cancela.
    prepararConta({ linhas: [...linhas] });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 1"));
    const dups = await screen.findByLabelText("Folha Isto já parece existir");
    await fireEvent.press(within(dups).getByRole("button", { name: "Apagar o existente…" }));
    expect(
      within(dups).getByText(
        "Este registo está ligado a uma parcela, fatura ou despesa fixa. Apagá-lo pode deixar essa parcela, fatura ou despesa marcada como paga. Apagar mesmo assim?",
      ),
    ).toBeTruthy();
    await fireEvent.press(within(dups).getByRole("button", { name: "Cancelar" }));
    await fireEvent.press(within(dups).getByRole("button", { name: "Importar mesmo assim" }));
    await fireEvent.press(
      within(await screen.findByLabelText("Folha Rever antes de importar")).getByRole("button", {
        name: "Importar 1",
      }),
    );
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(patch.mock.calls[0][1])).toBe(JSON.stringify(pacoteSemApagar));
  });

  it("…e com a confirmação o pacote leva o null do existente", async () => {
    const { linhas, pacoteComApagar } = CASO_EXISTENTE_LIGADO;
    prepararConta({ linhas: [...linhas] });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 1"));
    const dups = await screen.findByLabelText("Folha Isto já parece existir");
    await fireEvent.press(within(dups).getByRole("button", { name: "Apagar o existente…" }));
    await fireEvent.press(within(dups).getByRole("button", { name: "Apagar mesmo assim" }));
    expect(within(dups).getByText("O lançamento já registado vai ser apagado.")).toBeTruthy();
    await fireEvent.press(within(dups).getByRole("button", { name: "Importar mesmo assim" }));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    expect(within(confirmacao).getByText("1 lançamento existente será apagado.")).toBeTruthy();
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 1" }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(patch.mock.calls[0][1])).toBe(JSON.stringify(pacoteComApagar));
  });

  it("2000 linhas: um só pacote com as 2000 chaves", async () => {
    prepararConta({ linhas: linhasEnormes(2000) });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 2000"));
    await fireEvent.press(
      within(await screen.findByLabelText("Folha Rever antes de importar")).getByRole("button", {
        name: "Importar 2000",
      }),
    );
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(Object.keys(patch.mock.calls[0][1])).toHaveLength(2000);
    expect(useImportacaoStore.getState().idsDaConfirmacao).toHaveLength(2000);
  });

  it("a mesma transferência apanhada pelos dois lados conta como UM lançamento apagado", async () => {
    const c = CASOS_ESCRITA.find((x) => x.nome.startsWith("apagar uma transferência"))!;
    prepararConta(c);
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 2"));
    const dups = await screen.findByLabelText("Folha Isto já parece existir");
    for (let i = 0; i < 2; i++) {
      await fireEvent.press(
        within(dups).getAllByRole("button", { name: "Apagar o existente…" })[0],
      );
      await fireEvent.press(within(dups).getByRole("button", { name: /^Sim, / }));
    }
    await fireEvent.press(within(dups).getByRole("button", { name: "Importar mesmo assim" }));
    expect(
      within(await screen.findByLabelText("Folha Rever antes de importar")).getByText(
        "1 lançamento existente será apagado.",
      ),
    ).toBeTruthy();
  });
});

describe("EcraImportar (nativa): se a gravação falha", () => {
  it("o pacote inválido (lança logo) tira o selo, avisa e regista", async () => {
    patch.mockImplementation(() => {
      throw new Error("Dados inválidos: não foi possível guardar.");
    });
    const c = CASO_COMPLETO;
    prepararConta(c);
    await render(<EcraImportar />);
    await fireEvent.press(botao(`Importar ${c.total}`));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("button", { name: `Importar ${c.total}` }));
    expect(
      await within(confirmacao).findByText("Dados inválidos: não foi possível guardar."),
    ).toBeTruthy();
    expect(useImportacaoStore.getState().idsDaConfirmacao).toBeNull();
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    expect(registrarErro).toHaveBeenCalledTimes(1);
  });

  it("um caminho que seria antepassado de outro é recusado sem gravar nem selar", async () => {
    // Apagar «tX1» e «tX1/x» no mesmo pacote: o RTDB rejeitaria o `update` inteiro.
    const existente = (id: string) => ({
      id,
      data: "2026-07-10",
      valor: -10000,
      descricao: "Reforço cartão",
      origem: "transferencia" as const,
    });
    const linhas = ["tX1", "tX1/x"].map((id, i) =>
      duplicataDe(existente(id), {
        id: i,
        descricao: `Reforço ${i}`,
        valor: -10000,
        categoriaEscolhida: "Alimentação",
        contaEscolhida: CONTA_D,
      }),
    );
    prepararConta({ linhas });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 2"));
    const dups = await screen.findByLabelText("Folha Isto já parece existir");
    for (let i = 0; i < 2; i++) {
      await fireEvent.press(
        within(dups).getAllByRole("button", { name: "Apagar o existente…" })[0],
      );
      await fireEvent.press(within(dups).getByRole("button", { name: /^Sim, / }));
    }
    await fireEvent.press(within(dups).getByRole("button", { name: "Importar mesmo assim" }));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 2" }));
    expect(
      await within(confirmacao).findByText(
        "Não foi possível montar a importação: dois registos apontam para o mesmo sítio.",
      ),
    ).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
    expect(useImportacaoStore.getState().idsDaConfirmacao).toBeNull();
  });

  /** Do «Importar N» ao botão da confirmação, com o pedido a falhar como o teste mandar. */
  async function importarComFalha() {
    const c = CASO_COMPLETO;
    prepararConta(c);
    await render(<EcraImportar />);
    await fireEvent.press(botao(`Importar ${c.total}`));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("button", { name: `Importar ${c.total}` }));
    return { c, confirmacao };
  }

  it("o servidor recusa dentro do limite: avisa o caminho da Caixa de saída e o rascunho fica selado", async () => {
    patch.mockRejectedValue(Object.assign(new Error("TOO_BIG"), { code: "toobig" }));
    useHistoricoStore.getState().iniciar("A");
    const { c, confirmacao } = await importarComFalha();
    expect(await within(confirmacao).findByText(MSG_RECUSADO)).toBeTruthy();
    expect(MSG_RECUSADO).toContain("Caixa de saída");
    // O pacote inteiro foi pedido uma vez; o rascunho continua selado e por importar.
    expect(patch).toHaveBeenCalledTimes(1);
    expect(useImportacaoStore.getState().idsDaConfirmacao).toHaveLength(c.total);
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    expect(registrarErro).toHaveBeenCalledTimes(1);
    // Repetir reenvia o MESMO pacote (os mesmos ids), sem pedir ids novos.
    const idsAntes = useImportacaoStore.getState().idsDaConfirmacao;
    const pedidos = mockN;
    await fireEvent.press(within(confirmacao).getByRole("button", { name: `Importar ${c.total}` }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(2));
    expect(JSON.stringify(patch.mock.calls[1][1])).toBe(JSON.stringify(patch.mock.calls[0][1]));
    expect(useImportacaoStore.getState().idsDaConfirmacao).toEqual(idsAntes);
    expect(mockN).toBe(pedidos);
    // Um só ponto de desfazer para a importação, por muitas vezes que se repita o «Importar».
    expect(useHistoricoStore.getState().pilha.pilha).toHaveLength(1);
  });

  it("uma falha passageira deixa o pacote na caixa de saída: segue como importado, sem repetir", async () => {
    patch.mockRejectedValue(Object.assign(new Error("UNAVAILABLE"), { code: "unavailable" }));
    await importarComFalha();
    await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it("passados 2 s sem resposta o pacote fica guardado no telemóvel e a importação conta como pedida", async () => {
    patch.mockReturnValue(new Promise(() => {}));
    await importarComFalha();
    await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull(), {
      timeout: 4000,
    });
    expect(patch).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith("2 lançamento(s) importado(s)");
  });
});

describe("EcraImportar (nativa): o rascunho selado", () => {
  function selar(c: CasoEscrita, ids: string[]) {
    prepararConta(c);
    useImportacaoStore.getState().selarConfirmacao(ids, []);
  }

  it("as linhas ficam só de leitura: sem caixa de marcar, sem ações em massa, sem folha", async () => {
    const c = CASO_COMPLETO;
    selar(c, [idN(1), idN(2)]);
    await render(<EcraImportar />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Aceitar auto-classificadas" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Marcar tudo p/ importar" })).toBeNull();
    expect(screen.getByText(/Esta importação já foi pedida/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Compra sem nome,/));
    expect(screen.queryByLabelText("Folha Editar linha")).toBeNull();
  });

  it("«Importar» volta a gerar exatamente o mesmo pacote, com os mesmos ids", async () => {
    const c = CASO_COMPLETO;
    // Os ids que a primeira tentativa pediu são outros: o pacote tem de usar ESTES.
    selar(c, ["IDA", "IDB"]);
    await render(<EcraImportar />);
    await fireEvent.press(botao(`Importar ${c.total}`));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("button", { name: `Importar ${c.total}` }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(Object.keys(patch.mock.calls[0][1])).toEqual(["despesasCorrentes/IDA", "receitas/IDB"]);
    expect(mockN).toBe(0); // nenhum id novo foi pedido
  });

  it("um selo que já não bate com as linhas é recusado (nada grava)", async () => {
    const c = CASO_COMPLETO;
    selar(c, ["SO_UM"]);
    await render(<EcraImportar />);
    await fireEvent.press(botao(`Importar ${c.total}`));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("button", { name: `Importar ${c.total}` }));
    expect(await within(confirmacao).findByText(/já não bate certo com a importação/)).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
  });

  it("reabrir com um id já na conta passa ao estado importado", async () => {
    const c = CASO_COMPLETO;
    selar(c, ["dX1"]); // dX1 já existe nas despesas da conta
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    expect(useImportacaoStore.getState().importadoEm).not.toBeNull();
    expect(patch).not.toHaveBeenCalled();
  });

  it("reabrir com o pacote ainda na fila de saída (app fechada depois do pedido): importado, sem 2.ª entrada", async () => {
    const c = CASO_COMPLETO;
    selar(c, ["IDA", "IDB"]);
    (lerFila as jest.Mock).mockReturnValue([
      { id: "e1", criadoEm: 1, patch: { "despesasCorrentes/IDA": {}, "receitas/IDB": {} } },
    ]);
    await render(<EcraImportar />);
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
  });

  it("…na quarentena (o servidor recusou antes de a app fechar): NÃO é importado, o selo fica e diz onde ver", async () => {
    const c = CASO_COMPLETO;
    selar(c, ["IDA", "IDB"]);
    (lerQuarentena as jest.Mock).mockReturnValue([
      { id: "e1", criadoEm: 1, patch: { "despesasCorrentes/IDA": {}, "receitas/IDB": {} } },
    ]);
    await render(<EcraImportar />);
    expect(
      await screen.findByText(
        "O servidor recusou esta importação. Veja Definições, Caixa de saída.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("2 lançamentos importados")).toBeNull();
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
    expect(useImportacaoStore.getState().idsDaConfirmacao).toEqual(["IDA", "IDB"]);
    // Repetir daqui não é o caminho: o botão está desligado (tenta-se pela Caixa de saída).
    expect(botao("Importar 2").props.accessibilityState.disabled).toBe(true);
    expect(patch).not.toHaveBeenCalled();
  });

  it("«Limpar» avisa que limpar não desfaz uma importação já enviada", async () => {
    const c = CASO_COMPLETO;
    selar(c, ["IDA", "IDB"]);
    confirmar.mockResolvedValue(false);
    await render(<EcraImportar />);
    await fireEvent.press(botao("Limpar"));
    expect(confirmar).toHaveBeenCalledWith(
      "Limpar o rascunho da importação e recomeçar?\nSe a importação já foi enviada, limpar não a desfaz.",
      { verbo: "Limpar" },
    );
  });
});

describe("EcraImportar (nativa): o sucesso", () => {
  it("mostra quantos entraram, sem «Desfazer», e «Limpar agora» esvazia o rascunho", async () => {
    const c = CASOS_ESCRITA[11];
    prepararConta(c);
    useImportacaoStore.getState().selarConfirmacao([idN(1)], []);
    useImportacaoStore.setState({ importadoEm: Date.now(), totalImportado: 1 });
    await render(<EcraImportar />);
    expect(screen.getByText("1 lançamento importado")).toBeTruthy();
    expect(screen.queryByText("Desfazer")).toBeNull();
    expect(screen.getByText("A lista limpa-se sozinha daqui a uns minutos.")).toBeTruthy();
    await fireEvent.press(botao("Limpar agora"));
    expect(useImportacaoStore.getState().linhas).toBeNull();
    expect(useImportacaoStore.getState().idsDaConfirmacao).toBeNull();
    expect(useImportacaoStore.getState().importadoEm).toBeNull();
  });

  it("a lista limpa-se sozinha passados 2 minutos (conta-se a partir de quando foi importada)", async () => {
    const c = CASOS_ESCRITA[11];
    prepararConta(c);
    useImportacaoStore.setState({ importadoEm: Date.now() - 2 * 60 * 1000 - 1, totalImportado: 1 });
    await render(<EcraImportar />);
    await waitFor(() => expect(useImportacaoStore.getState().linhas).toBeNull());
  });

  it("o modo discreto mascara os valores em todo o ecrã, incluindo a folha da linha", async () => {
    const c = CASO_COMPLETO;
    prepararConta(c);
    useCfgStore.setState({ cfg: { ...cfgImportacao(), modoDiscreto: true } });
    await render(<EcraImportar />);
    expect(screen.queryByText(/9,90/)).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Compra sem nome,/));
    const editar = await screen.findByLabelText("Folha Editar linha");
    expect(within(editar).getAllByText("••••").length).toBeGreaterThan(0);
    expect(within(editar).queryByText(/9,90/)).toBeNull();
  });
});

describe("EcraImportar (nativa): a revisão", () => {
  const tres = () => [
    linhaDe({ id: 0, descricao: "Sem conta A", valor: -100, categoriaEscolhida: "Lazer" }),
    linhaDe({
      id: 1,
      descricao: "Pronta B",
      valor: -200,
      contaEscolhida: "Conta D",
      categoriaEscolhida: "Lazer",
    }),
    linhaDe({
      id: 2,
      descricao: "Pronta C",
      valor: -300,
      contaEscolhida: "Conta D",
      categoriaEscolhida: "Lazer",
    }),
  ];

  it("os contadores filtram: ligam e desligam, desativados quando são 0, e o filtro abre o grupo", async () => {
    prepararConta({ linhas: tres() });
    await render(<EcraImportar />);
    expect(screen.getByLabelText(/^Sem conta A,/)).toBeTruthy();
    // «Prontos» está fechado.
    expect(screen.queryByLabelText(/^Pronta B,/)).toBeNull();
    expect(botao("0 duplicatas").props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(botao("2 novos"));
    expect(botao("2 novos").props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText(/^Pronta B,/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Sem conta A,/)).toBeNull();
    await fireEvent.press(botao("2 novos"));
    expect(screen.getByLabelText(/^Sem conta A,/)).toBeTruthy();
  });

  it("a caixa de marcar muda a ação; o resto da linha abre a folha; as mudanças aplicam-se logo", async () => {
    prepararConta({ linhas: tres() });
    await render(<EcraImportar />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Importar Sem conta A" }));
    expect(useImportacaoStore.getState().linhas?.[0].acao).toBe("skip");
    expect(screen.getByText("2 marcados para importar · 1 de fora")).toBeTruthy();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Importar Sem conta A" }));
    expect(useImportacaoStore.getState().linhas?.[0].acao).toBe("import");

    await fireEvent.press(screen.getByLabelText(/^Sem conta A,/));
    const editar = await screen.findByLabelText("Folha Editar linha");
    await fireEvent.changeText(within(editar).getByLabelText("Descrição"), "Descrição nova");
    expect(useImportacaoStore.getState().linhas?.[0].descricao).toBe("Descrição nova");
    await fireEvent.press(
      within(editar).getByRole("button", { name: "Conta ou cartão, Escolher conta ou cartão" }),
    );
    await fireEvent.press(within(editar).getByRole("button", { name: opcaoDeConta("Conta D") }));
    expect(useImportacaoStore.getState().linhas?.[0].contaEscolhida).toBe("Conta D");
    // A linha não salta de grupo a meio da edição: continua em «Atenção» até a folha fechar.
    expect(screen.getByLabelText(/^Descrição nova,.*Atenção/)).toBeTruthy();
    await fireEvent.press(within(editar).getByRole("button", { name: "Fechar Editar linha" }));
    await waitFor(() => expect(screen.queryByLabelText(/^Descrição nova,/)).toBeNull());
  });

  it("um carregamento Atlante do extrato chega como recarga com o Local da rede e grava kWh 0", async () => {
    prepararConta({ linhas: [] });
    useImportacaoStore.getState().resetar();
    await render(<EcraImportar />);
    const csv = [
      "Data\tDescrição\tValor",
      "10/07/2026\tATLANTE PORTUGAL\t-12,50",
      "11/07/2026\tGALP AREIAS\t-40,00",
    ].join("\n");
    await fireEvent.changeText(screen.getByLabelText("Texto do extrato"), csv);
    await fireEvent.press(botao("Analisar"));
    const [atlante, galp] = useImportacaoStore.getState().linhas ?? [];
    expect(atlante).toMatchObject({ destino: "carga", localCarga: "Atlante", kwhCarga: "" });
    // Galp sozinho é combustível: despesa normal.
    expect(galp?.destino).toBe("lancamento");
    // O Local da rede aparece escolhido na folha da linha, mesmo fora da lista guardada.
    await fireEvent.press(screen.getByLabelText(/^ATLANTE PORTUGAL,/));
    const editar = await screen.findByLabelText("Folha Editar linha");
    expect(within(editar).getByRole("button", { name: "Local, Atlante" })).toBeTruthy();
    await fireEvent.press(within(editar).getByRole("button", { name: "Fechar Editar linha" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Importar GALP AREIAS" }));
    await fireEvent.press(botao("Importar 1"));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 1" }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    const pacote = patch.mock.calls[0]?.[1] as Record<string, unknown>;
    const cargas = Object.entries(pacote).filter(([k]) => k.startsWith("veiculo/cargas/"));
    expect(cargas.map(([, v]) => v)).toEqual([
      { data: "2026-07-10", kwh: 0, custo: 1250, precoKwh: 0, local: "Atlante" },
    ]);
  });

  it("trocar o tipo mostra os campos do destino (recarga: local e kWh)", async () => {
    prepararConta({
      linhas: [linhaDe({ id: 0, descricao: "Posto", valor: -1800, contaEscolhida: "Conta D" })],
    });
    await render(<EcraImportar />);
    await fireEvent.press(screen.getByLabelText(/^Posto,/));
    const editar = await screen.findByLabelText("Folha Editar linha");
    await fireEvent.press(within(editar).getByRole("button", { name: "Tipo, Despesa" }));
    await fireEvent.press(within(editar).getByRole("button", { name: "Recarga elétrica" }));
    expect(useImportacaoStore.getState().linhas?.[0].destino).toBe("carga");
    await fireEvent.press(within(editar).getByRole("button", { name: "Local, Escolher local" }));
    await fireEvent.press(within(editar).getByRole("button", { name: "Ionity A1" }));
    await fireEvent.changeText(within(editar).getByLabelText("Energia (kWh)"), "36,5");
    const l = useImportacaoStore.getState().linhas?.[0];
    expect(l?.localCarga).toBe("Ionity A1");
    expect(l?.kwhCarga).toBe("36,5");
  });

  it("as ações em massa: aceitar auto-classificadas, marcar tudo e a conta de todas", async () => {
    const linhas = [
      { ...tres()[0], decisao: "auto_classificada" as const, acao: "skip" as const },
      { ...tres()[1], acao: "skip" as const },
    ];
    prepararConta({ linhas });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Aceitar auto-classificadas"));
    expect(useImportacaoStore.getState().linhas?.map((l) => l.acao)).toEqual(["import", "skip"]);
    expect(mostrarToast).toHaveBeenCalledWith("Auto-classificadas marcadas para importar");
    await fireEvent.press(botao("Marcar tudo p/ importar"));
    expect(useImportacaoStore.getState().linhas?.map((l) => l.acao)).toEqual(["import", "import"]);
    await fireEvent.press(botao("Marcar tudo p/ pular"));
    expect(useImportacaoStore.getState().linhas?.map((l) => l.acao)).toEqual(["skip", "skip"]);
    await fireEvent.press(botao("Conta de todas as linhas, Conta de todas…"));
    await fireEvent.press(botao(opcaoDeConta("Visa A")));
    expect(useImportacaoStore.getState().linhas?.map((l) => l.contaEscolhida)).toEqual([
      "Visa A",
      "Visa A",
    ]);
  });

  it("um só botão primário: «Importar N» no rodapé", async () => {
    prepararConta({ linhas: tres() });
    await render(<EcraImportar />);
    expect(screen.getAllByRole("button", { name: /^Importar \d+$/ })).toHaveLength(1);
  });

  it("nada marcado: o botão desliga", async () => {
    prepararConta({ linhas: tres().map((l) => ({ ...l, acao: "skip" as const })) });
    await render(<EcraImportar />);
    expect(botao("Importar 0").props.accessibilityState.disabled).toBe(true);
  });

  it("sem sessão avisa e não abre nada", async () => {
    prepararConta({ linhas: [tres()[1]] });
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await render(<EcraImportar />);
    await act(async () => {
      await fireEvent.press(botao("Importar 1"));
    });
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(screen.queryByLabelText("Folha Rever antes de importar")).toBeNull();
  });

  it("um domínio com erro avisa na confirmação, antes do botão", async () => {
    prepararConta({ linhas: [tres()[1]] });
    useReceitasStore.setState({ erro: true });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 1"));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    expect(
      within(confirmacao).getByText(
        "Alguns dados da conta não carregaram. As duplicatas podem estar incompletas.",
      ),
    ).toBeTruthy();
  });
});

describe("EcraImportar (nativa): desmarcados guardados para rever depois", () => {
  const rascunho = () => [
    linhaDe({ id: 0, descricao: "Pão Exemplo", valor: -150, contaEscolhida: "Conta D" }),
    {
      ...linhaDe({ id: 1, descricao: "Café Exemplo", valor: -120, contaEscolhida: "Conta D" }),
      acao: "skip" as const,
    },
    {
      ...linhaDe({
        id: 2,
        data: "2026-07-15",
        descricao: "Livro Exemplo",
        valor: -900,
        contaEscolhida: "Conta D",
      }),
      acao: "skip" as const,
    },
  ];
  const pendentesA = () =>
    (usePendentesImportacao.getState().porConta.A ?? []).map((p) => p.descricao);

  async function importar(escolha?: string) {
    prepararConta({ linhas: rascunho() });
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 1"));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    expect(within(confirmacao).getByRole("header", { name: "2 desmarcados" })).toBeTruthy();
    if (escolha) await fireEvent.press(within(confirmacao).getByRole("tab", { name: escolha }));
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 1" }));
    return confirmacao;
  }

  it("por defeito Guardar para rever: os 2 desmarcados ficam pendentes", async () => {
    await importar();
    await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
    expect(pendentesA()).toEqual(["Café Exemplo", "Livro Exemplo"]);
  });

  it("Não registar: nenhum fica", async () => {
    await importar("Não registar");
    await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
    expect(pendentesA()).toEqual([]);
  });

  it("o servidor recusa: os pendentes ficam como estavam", async () => {
    usePendentesImportacao
      .getState()
      .guardar("A", [{ data: "2026-07-01", descricao: "Antigo", valor: -5 }]);
    patch.mockRejectedValue(Object.assign(new Error("TOO_BIG"), { code: "toobig" }));
    const confirmacao = await importar();
    expect(await within(confirmacao).findByText(MSG_RECUSADO)).toBeTruthy();
    expect(pendentesA()).toEqual(["Antigo"]);
  });

  it("Rever agora carrega-os no rascunho; importar um e não registar o outro tira os dois", async () => {
    prepararConta({ linhas: [] });
    useImportacaoStore.getState().resetar();
    usePendentesImportacao.getState().guardar(
      "A",
      rascunho()
        .slice(1)
        .map(({ data, descricao, valor }) => ({ data, descricao, valor })),
    );
    await render(<EcraImportar />);
    expect(screen.getByRole("header", { name: "Para rever depois" })).toBeTruthy();
    expect(screen.getByText("2 movimentos de importações anteriores")).toBeTruthy();
    await fireEvent.press(botao("Rever agora"));
    expect(useImportacaoStore.getState().linhas?.map((l) => l.descricao)).toEqual([
      "Café Exemplo",
      "Livro Exemplo",
    ]);
    expect(screen.queryByText("Para rever depois")).toBeNull();
    useImportacaoStore
      .getState()
      .setLinhas((ls) =>
        ls ? ls.map((l) => ({ ...l, contaEscolhida: "Conta D", acao: "import" })) : null,
      );
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Importar Livro Exemplo" }));
    await fireEvent.press(botao("Importar 1"));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("tab", { name: "Não registar" }));
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 1" }));
    await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
    expect(pendentesA()).toEqual([]);
  });

  it("Descartar pergunta antes e limpa os da conta", async () => {
    prepararConta({ linhas: [] });
    useImportacaoStore.getState().resetar();
    usePendentesImportacao
      .getState()
      .guardar("A", [{ data: "2026-07-01", descricao: "Antigo", valor: -5 }]);
    confirmar.mockResolvedValue(true);
    await render(<EcraImportar />);
    expect(screen.getByText("1 movimento de importações anteriores")).toBeTruthy();
    await fireEvent.press(botao("Descartar"));
    expect(confirmar).toHaveBeenCalledWith("Descartar o movimento por rever?", {
      verbo: "Descartar",
      perigo: true,
    });
    await waitFor(() => expect(screen.queryByText("Para rever depois")).toBeNull());
    expect(pendentesA()).toEqual([]);
  });
});

describe("EcraImportar (nativa): carregamentos da Meu TVDE", () => {
  // Ids fictícios, distintos de tudo o resto, para provar que nunca aparecem no ecrã.
  const SEGREDO = "SEGREDOx9Q";
  const ficheiro = JSON.stringify({
    formato: "meu-tvde-carregamentos",
    versao: 1,
    exportadoEm: "2026-07-20T10:00:00Z",
    moeda: "EUR",
    carregamentos: [
      {
        id: `${SEGREDO}1`,
        data: "2026-07-10",
        local: "Atlante Matosinhos",
        kwh: 32.5,
        custoCentimos: 1250,
      },
      {
        id: `${SEGREDO}2`,
        data: "2026-07-11",
        local: "Ionity Exemplo",
        kwh: 40,
        custoCentimos: 2000,
      },
      { id: `${SEGREDO}3`, data: "2026-07-12", local: "Sem kWh", kwh: 0, custoCentimos: 500 },
    ],
  });

  /** Nada do que se desenha (textos, nomes acessíveis, qualquer propriedade) traz o id. */
  const semId = () => {
    expect(JSON.stringify(screen.toJSON())).not.toContain(SEGREDO);
    expect(JSON.stringify((mostrarToast as jest.Mock).mock.calls)).not.toContain(SEGREDO);
  };

  async function escolherFicheiro() {
    (getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///cache/c.json", name: "c.json", mimeType: "application/json" }],
    });
    (lerFicheiroEscolhido as jest.Mock).mockResolvedValue({ tipo: "json", texto: ficheiro });
    await fireEvent.press(botao("Escolher ficheiro"));
  }

  function semRascunho(cargas: { id: string }[] = [], despesas: object[] = []) {
    prepararConta({ linhas: [] });
    useImportacaoStore.getState().resetar();
    const veiculo = useVeiculoStore.getState().dados;
    useVeiculoStore.setState({
      dados: { ...veiculo, cargas: [...veiculo.cargas, ...(cargas as typeof veiculo.cargas)] },
    });
    useDespesasStore.setState({
      itens: [...useDespesasStore.getState().itens, ...(despesas as never[])],
    });
  }

  it("grava cada carregamento em veiculo/cargas/tvde_{id}, e o id nunca aparece", async () => {
    semRascunho();
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() => expect(useImportacaoStore.getState().linhas).toHaveLength(2));
    expect(mostrarToast).toHaveBeenCalledWith("1 ignorado");
    semId();
    await fireEvent.press(screen.getByLabelText("Prontos, 2 linhas"));
    semId();
    await fireEvent.press(screen.getByLabelText(/^Atlante Matosinhos,/));
    const editar = await screen.findByLabelText("Folha Editar linha");
    expect(within(editar).getByRole("button", { name: "Local, Atlante Matosinhos" })).toBeTruthy();
    semId();
    await fireEvent.press(within(editar).getByRole("button", { name: "Fechar Editar linha" }));
    await fireEvent.press(botao("Importar 2"));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    semId();
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 2" }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][1]).toEqual({
      [`veiculo/cargas/tvde_${SEGREDO}1`]: {
        data: "2026-07-10",
        kwh: 32.5,
        custo: 1250,
        precoKwh: 38,
        local: "Atlante Matosinhos",
      },
      [`veiculo/cargas/tvde_${SEGREDO}2`]: {
        data: "2026-07-11",
        kwh: 40,
        custo: 2000,
        precoKwh: 50,
        local: "Ionity Exemplo",
      },
    });
    expect(mockN).toBe(0); // nenhum id novo
    expect(await screen.findByText("2 lançamentos importados")).toBeTruthy();
    semId();
  });

  it("o mesmo ficheiro outra vez: os já importados nem aparecem", async () => {
    semRascunho(
      [{ id: `tvde_${SEGREDO}1` }, { id: `tvde_${SEGREDO}2` }].map((c) => ({
        ...c,
        data: "2026-07-10",
        kwh: 30,
        custo: 1250,
        precoKwh: 42,
        local: "Atlante Matosinhos",
      })),
    );
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("2 já importados antes · 1 ignorado"),
    );
    expect(useImportacaoStore.getState().linhas).toBeNull();
    semId();
  });

  it("uma despesa Atlante já importada do extrato aparece como possível duplicado, sem o id", async () => {
    semRascunho(
      [],
      [
        {
          id: "dAtl",
          descricao: "ATLANTE PORTUGAL",
          valor: 1250,
          data: "2026-07-11",
          categoria: "Transporte",
        },
      ],
    );
    await render(<EcraImportar />);
    await escolherFicheiro();
    await waitFor(() => expect(useImportacaoStore.getState().linhas).toHaveLength(2));
    const atlante = useImportacaoStore.getState().linhas?.[0];
    expect(atlante?.duplicata.correspondencia?.id).toBe("dAtl");
    // Marcar a provável duplicata leva à folha das duplicatas, também sem o id.
    useImportacaoStore
      .getState()
      .setLinhas((ls) => ls?.map((l) => ({ ...l, acao: "import" as const })) ?? null);
    await fireEvent.press(await screen.findByRole("button", { name: "Importar 2" }));
    expect(await screen.findByLabelText("Folha Isto já parece existir")).toBeTruthy();
    semId();
  });

  it("uma carga sem id externo continua com id novo; o selo reenvia a mesma chave tvde_", async () => {
    const carga = (id: number, idExterno?: string) => ({
      ...linhaDe({ id, descricao: `Posto ${id}`, valor: -1800 }),
      destino: "carga" as const,
      localCarga: `Posto ${id}`,
      kwhCarga: "30",
      ...(idExterno ? { idExterno } : {}),
    });
    prepararConta({ linhas: [carga(0), carga(1, "X1")] });
    patch.mockRejectedValue(Object.assign(new Error("TOO_BIG"), { code: "toobig" }));
    await render(<EcraImportar />);
    await fireEvent.press(botao("Importar 2"));
    const confirmacao = await screen.findByLabelText("Folha Rever antes de importar");
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 2" }));
    expect(await within(confirmacao).findByText(MSG_RECUSADO)).toBeTruthy();
    expect(Object.keys(patch.mock.calls[0][1])).toEqual([
      "veiculo/cargas/ID_1",
      "veiculo/cargas/tvde_X1",
    ]);
    await fireEvent.press(within(confirmacao).getByRole("button", { name: "Importar 2" }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(2));
    expect(JSON.stringify(patch.mock.calls[1][1])).toBe(JSON.stringify(patch.mock.calls[0][1]));
    expect(mockN).toBe(1);
  });
});
