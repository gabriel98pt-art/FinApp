// A escrita das fixas e dos locais do Veículo (P8d) pelas funções puras e pelos serviços
// verdadeiros, com só o ponto de escrita simulado: a terceira perna da prova de paridade (as outras
// duas são a web e a app nativa, que leem os MESMOS casos de `testes/casosVeiculoFixasLocais.ts`).
// Faz-se o que a nativa faz depois de a pessoa carregar no botão: valida e monta
// (`montarFixaVeiculo.ts` e `validarNomeNovo`) e só então chama o serviço da web. Cada caso dá o
// pacote esperado, escrito à mão. Um recusado não grava nada e não deixa ponto de desfazer. Nas
// fixas editadas e encerradas confere-se também o ESTADO FINAL da conta (o mesmo que a web dá, mesmo
// reescrevendo a fixa inteira).

import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  CASOS_FIXAS_LOCAIS,
  MES_FIXAS_LOCAIS,
  cfgFixasLocais,
  contaFixasLocais,
  estadoDaFixa,
  type CasoFixasLocais,
} from "../testes/casosVeiculoFixasLocais";
import { canonico } from "../testes/casosParcelasEscrita";
import { validarNomeNovo } from "../utils/dados/renomear";
import { juntarDescricao } from "../utils/tvde-e-veiculo/montarEdicaoVeiculo";
import {
  montarEdicaoFixa,
  montarEncerrarFixa,
  montarNovaFixa,
} from "../utils/tvde-e-veiculo/montarFixaVeiculo";
import { useVeiculoStore } from "../stores/veiculoStore";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
const pacotes: Record<string, unknown>[] = [];
// O `update` direto é o do renomear (um só pacote, na raiz da conta).
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
  update: async (_r: unknown, patch: Record<string, unknown>) => {
    pacotes.push(patch);
  },
}));
const snapshot = vi.fn();
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => snapshot() }));
const exigirRede = vi.fn(async () => {});
vi.mock("./outbox", () => ({
  exigirRede: () => exigirRede(),
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  // Os caminhos de um pacote com sub-árvore (`veiculo`, `cfg`) são relativos a ela: junta-se o prefixo.
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub?: string) => {
    pacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
  },
}));

const veiculo = await import("./veiculoService");
const cfgServico = await import("./cfgService");

const UID = "u1";

beforeEach(() => {
  pacotes.length = 0;
  snapshot.mockClear();
  exigirRede.mockClear();
  contador = 0;
  useVeiculoStore.setState({ dados: contaFixasLocais(), carregado: true, erro: false });
});

const emCentimos = (digitos: string | undefined): number | null =>
  digitos === undefined || digitos === "" ? null : Number(digitos);

/** O que a nativa faz depois do toque: valida e, se passar, grava. Devolve a recusa, ou `null`. */
async function aplicar(c: CasoFixasLocais): Promise<string | null> {
  const conta = contaFixasLocais();
  const cfg = cfgFixasLocais();
  const op = c.operacao;
  const achar = (id: string) => {
    const f = conta.despesasFixas.find((x) => x.id === id);
    if (!f) throw new Error(`Sem fixa ${id}`);
    return f;
  };
  switch (op.tipo) {
    case "criarFixa": {
      const r = montarNovaFixa({
        valor: emCentimos(op.digitos),
        descricao: op.descricao ?? "",
        dia: op.dia ?? "",
      });
      if (!r.ok) return r.erro;
      await veiculo.criarFixaVeiculo(UID, r.dados);
      return null;
    }
    case "editarFixa": {
      const f = achar(op.id);
      const aoAbrir = {
        descricao: juntarDescricao(f.descricao, f.nota),
        dia: f.diaVencimento ? String(f.diaVencimento) : "",
      };
      if (op.descricaoAoAbrir !== undefined) expect(aoAbrir.descricao).toBe(op.descricaoAoAbrir);
      if (op.diaAoAbrir !== undefined) expect(aoAbrir.dia).toBe(op.diaAoAbrir);
      const p = op.passos;
      const r = montarEdicaoFixa({
        valor: p.digitos === undefined ? f.valor : emCentimos(p.digitos),
        descricao: p.descricao ?? aoAbrir.descricao,
        dia: p.dia ?? aoAbrir.dia,
      });
      if (!r.ok) return r.erro;
      await veiculo.gravarCamposFixaVeiculo(UID, f.id, r.campos);
      return null;
    }
    case "encerrarFixa":
      await veiculo.gravarCamposFixaVeiculo(
        UID,
        achar(op.id).id,
        montarEncerrarFixa(MES_FIXAS_LOCAIS),
      );
      return null;
    case "criarLocal": {
      const nome = op.nome.trim();
      if (!nome) return "Escreva um nome primeiro.";
      try {
        validarNomeNovo(cfg.locaisCarregamento, "", nome);
      } catch (e) {
        return (e as Error).message;
      }
      await cfgServico.adicionarItemLista(UID, cfg, "locaisCarregamento", nome);
      return null;
    }
    case "apagarLocal":
      await cfgServico.removerItemLista(UID, cfg, "locaisCarregamento", op.nome);
      return null;
    case "renomearLocal": {
      let nome: string;
      try {
        nome = validarNomeNovo(cfg.locaisCarregamento, op.de, op.para);
      } catch (e) {
        return (e as Error).message;
      }
      await cfgServico.renomearLocal(UID, cfg, op.de, nome);
      return null;
    }
  }
}

describe("a escrita das fixas e dos locais dá o pacote esperado, escrito à mão, em cada caso", () => {
  test.each(CASOS_FIXAS_LOCAIS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const recusa = await aplicar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      expect(snapshot).not.toHaveBeenCalled();
      return;
    }
    expect(recusa).toBeNull();
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM ponto de desfazer por operação.
    expect(snapshot).toHaveBeenCalledTimes(1);
    if (c.estadoFinal) {
      const { id, fixa } = c.estadoFinal;
      expect(canonico(estadoDaFixa(contaFixasLocais(), pacotes, id))).toBe(canonico(fixa));
      // A conta que a web deixaria também dá o mesmo estado final.
      if (c.pacoteNaWeb) {
        expect(canonico(estadoDaFixa(contaFixasLocais(), [c.pacoteNaWeb], id))).toBe(
          canonico(fixa),
        );
      }
    }
  });

  test("editar ou encerrar nunca tocam em pagoPorMes, conta, débito automático, início nem categoria antiga de outra fixa", () => {
    for (const c of CASOS_FIXAS_LOCAIS) {
      if (c.operacao.tipo !== "editarFixa" && c.operacao.tipo !== "encerrarFixa") continue;
      if (!("pacote" in c.esperado)) continue;
      for (const caminho of Object.keys(c.esperado.pacote)) {
        expect(caminho).toMatch(
          /^veiculo\/despesasFixas\/fx[A-Z]\/(descricao|valor|diaVencimento|nota|categoria|fim)$/,
        );
      }
    }
  });

  test("renomear um local só toca nos abastecimentos desse local", async () => {
    const c = CASOS_FIXAS_LOCAIS.find((x) => x.nome.startsWith("renomear Hub Norte"))!;
    await aplicar(c);
    const chaves = Object.keys(pacotes[0]);
    expect(chaves).toContain("veiculo/cargas/cE1/local");
    expect(chaves).toContain("veiculo/cargas/cE2/local");
    expect(chaves).not.toContain("veiculo/cargas/cC1/local");
  });

  test("os casos cobrem o que a prova promete", () => {
    const tipos = new Set(CASOS_FIXAS_LOCAIS.map((c) => c.operacao.tipo));
    expect([...tipos].sort()).toEqual([
      "apagarLocal",
      "criarFixa",
      "criarLocal",
      "editarFixa",
      "encerrarFixa",
      "renomearLocal",
    ]);
    expect(
      CASOS_FIXAS_LOCAIS.filter((c) => "recusado" in c.esperado).length,
    ).toBeGreaterThanOrEqual(12);
  });
});
