// A escrita do TVDE (P8e) pelas funções puras e pelos serviços verdadeiros, com só o ponto de
// escrita simulado: a terceira perna da prova de paridade (as outras duas são a web e a app nativa,
// que leem os MESMOS casos de `testes/casosTvdeEscrita.ts`). Faz-se o que a nativa faz depois de a
// pessoa carregar no botão: abre a folha (`valoresIniciaisDaSemana`), aplica o que a pessoa escreve,
// valida e monta (`montarSemanaTvde.ts`) e só então chama o serviço da web. Cada caso dá o pacote
// esperado, escrito à mão. Um recusado não grava nada e não deixa ponto de desfazer. Nos casos com
// fração de cêntimo confere também o lucro que a lista mostra depois de gravar.

import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  CASOS_TVDE_ESCRITA,
  HOJE_TVDE_ESCRITA,
  cfgContaTvdeEscrita,
  contaTvdeEscrita,
  dadosDepois,
  veiculoTvdeEscrita,
  type CasoTvdeEscrita,
} from "../testes/casosTvdeEscrita";
import { canonico } from "../testes/casosParcelasEscrita";
import { formatCents } from "../utils/dinheiro/money";
import {
  CAMPOS_DINHEIRO_SEMANA,
  montarDespesaTvde,
  montarSegMes,
  montarSemana,
  semanaPodeApagar,
  semanaPodeGuardar,
  valoresIniciaisDaSemana,
  type CamposSemana,
} from "../utils/tvde-e-veiculo/montarSemanaTvde";
import { FORMATADORES_TVDE, linhasDasSemanas } from "../utils/tvde-e-veiculo/textosTvde";
import { recargaPropriaDaSemana } from "../utils/tvde-e-veiculo/tvde";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
const pacotes: Record<string, unknown>[] = [];
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
}));
const snapshot = vi.fn();
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => snapshot() }));
vi.mock("./outbox", () => ({
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  // Os caminhos de um pacote com sub-árvore (`tvde/cfg`) são relativos a ela: junta-se o prefixo.
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub?: string) => {
    pacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
  },
}));

const tvde = await import("./tvdeService");

const UID = "u1";

beforeEach(() => {
  pacotes.length = 0;
  snapshot.mockClear();
  contador = 0;
});

const emCentimos = (digitos: string): number | null => (digitos === "" ? null : Number(digitos));

/** O que a nativa faz depois do toque: valida e, se passar, grava. Devolve a recusa, ou `null`. */
async function aplicar(c: CasoTvdeEscrita): Promise<string | null> {
  const dados = contaTvdeEscrita(c.cfgTvde);
  const op = c.operacao;
  switch (op.tipo) {
    case "criarSemana":
    case "editarSemana": {
      const modo = op.tipo === "criarSemana" ? "criar" : "editar";
      const antes = semanaPodeGuardar(dados, op.n, modo);
      if (antes) return antes;
      const auto = recargaPropriaDaSemana(
        veiculoTvdeEscrita().cargas,
        dados.cfg.inicioSemana1,
        op.n,
      );
      const aberta = valoresIniciaisDaSemana(dados.semanas[String(op.n)], dados.cfg, auto);
      // O que a folha mostra ao abrir.
      for (const [k, texto] of Object.entries(op.aoAbrir?.dinheiro ?? {})) {
        const v = aberta.valores[k as keyof CamposSemana["valores"]];
        expect(v === null ? "" : formatCents(v)).toBe(texto);
      }
      if (op.aoAbrir?.horas) expect(aberta.horas).toBe(op.aoAbrir.horas.nativa);
      if (op.aoAbrir?.pct) expect(aberta.pct).toBe(op.aoAbrir.pct.nativa);
      // O que a pessoa escreve.
      const campos: CamposSemana = { ...aberta, valores: { ...aberta.valores } };
      for (const [k] of CAMPOS_DINHEIRO_SEMANA) {
        const d = op.passos.digitos?.[k];
        if (d !== undefined) campos.valores[k] = emCentimos(d);
      }
      if (op.passos.horas !== undefined) campos.horas = op.passos.horas;
      if (op.passos.viag !== undefined) campos.viag = op.passos.viag;
      if (op.passos.pct !== undefined) campos.pct = op.passos.pct;
      const r = montarSemana(campos);
      if (!r.ok) return r.erro;
      await tvde.salvarSemana(UID, op.n, r.semana);
      return null;
    }
    case "apagarSemana": {
      const recusa = semanaPodeApagar(dados, op.n);
      if (recusa) return recusa;
      await tvde.removerSemana(UID, op.n);
      return null;
    }
    case "segSocial": {
      const r = montarSegMes({ mes: op.mes ?? "2026-07", valor: emCentimos(op.digitos) });
      if (!r.ok) return r.erro;
      await tvde.definirSegMes(UID, r.mes, r.valor);
      return null;
    }
    case "criarDespesa": {
      const r = montarDespesaTvde({
        valor: emCentimos(op.digitos),
        descricao: op.descricao,
        hoje: HOJE_TVDE_ESCRITA,
      });
      if (!r.ok) return r.erro;
      await tvde.criarDespesaTvde(UID, r.dados);
      return null;
    }
    case "apagarDespesa":
      await tvde.removerDespesaTvde(UID, op.id);
      return null;
    case "escolherConta":
      expect(cfgContaTvdeEscrita().contasCartoes).toContain(op.conta);
      await tvde.salvarConfigTvde(UID, { contaReceita: op.conta });
      return null;
    case "escolherFonte":
      expect(cfgContaTvdeEscrita().fontesReceita).toContain(op.fonte);
      await tvde.salvarConfigTvde(UID, { fonteReceita: op.fonte });
      return null;
  }
}

describe("a escrita do TVDE dá o pacote esperado, escrito à mão, em cada caso", () => {
  test("o `canonico` escreve os decimais (12.5) do mesmo modo nos três sítios", () => {
    expect(canonico({ pct: 12.5, horas: 7.5 })).toBe('{"horas":7.5,"pct":12.5}');
  });

  test.each(CASOS_TVDE_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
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
    if (c.lucroDepois) {
      const depois = dadosDepois(contaTvdeEscrita(c.cfgTvde), pacotes);
      const { linhas } = linhasDasSemanas({
        dados: depois,
        hoje: new Date(2026, 6, 15),
        formatadores: FORMATADORES_TVDE,
        visiveis: 99,
      });
      expect(linhas.find((l) => l.n === c.lucroDepois!.n)?.valor).toBe(c.lucroDepois.texto);
    }
  });

  // Nenhum dos casos partilhados cria uma semana que já existe (a web só abre a seguinte à última),
  // por isso a guarda de `semanaPodeGuardar` só se prova aqui: recusa e nada se grava.
  test("criar uma semana que já existe (a 19) recusa e não grava nem tira ponto de desfazer", async () => {
    const recusa = await aplicar({
      nome: "criar a 19, que já existe",
      operacao: { tipo: "criarSemana", n: 19, passos: { digitos: { fat: "48000" } } },
      esperado: { recusado: "A semana 19 já foi registada. Abra-a para editar." },
    });
    expect(recusa).toBe("A semana 19 já foi registada. Abra-a para editar.");
    expect(pacotes).toEqual([]);
    expect(snapshot).not.toHaveBeenCalled();
  });

  test("nenhum pacote leva `undefined` e as semanas só têm as 11 chaves da web", () => {
    for (const c of CASOS_TVDE_ESCRITA) {
      for (const esperado of [c.esperado, c.naWeb]) {
        if (!esperado || !("pacote" in esperado)) continue;
        expect(JSON.stringify(esperado.pacote)).not.toContain("undefined");
        for (const [caminho, valor] of Object.entries(esperado.pacote)) {
          if (!/^tvde\/semanas\/\d+$/.test(caminho) || valor === null) continue;
          expect(Object.keys(valor as object).sort()).toEqual(
            [...CAMPOS_DINHEIRO_SEMANA.map(([k]) => k), "horas", "viag", "pct", "teste"].sort(),
          );
        }
      }
    }
  });

  test("os casos cobrem o que a prova promete", () => {
    const tipos = new Set(CASOS_TVDE_ESCRITA.map((c) => c.operacao.tipo));
    expect([...tipos].sort()).toEqual([
      "apagarDespesa",
      "apagarSemana",
      "criarDespesa",
      "criarSemana",
      "editarSemana",
      "escolherConta",
      "escolherFonte",
      "segSocial",
    ]);
    expect(
      CASOS_TVDE_ESCRITA.filter((c) => "recusado" in c.esperado).length,
    ).toBeGreaterThanOrEqual(14);
    // Toda a recusa em que a web faz outra coisa diz-o.
    for (const c of CASOS_TVDE_ESCRITA) {
      if (!("recusado" in c.esperado)) continue;
      const web = c.naWeb !== undefined || c.semMensagemNaWeb === true || c.igualNaWeb === true;
      expect(web, c.nome).toBe(true);
    }
  });
});
