// A conta de revisão: lida como a app a lê, dá os mesmos dados do demo. Com CONTA_REVISAO=<caminho>
// grava também o ficheiro (ver `contaRevisao.ts`).
import { writeFileSync } from "node:fs";
import { normalizarConfig } from "@partilhado/services/cfgService";
import type { ConfigContaBruta } from "@partilhado/types";
import { comoNoRtdb, contaRevisao, NOME_CONTA_REVISAO } from "./contaRevisao";
import { dadosDemo } from "./demo";

// A Apple revê em dezembro: o mês corrente não pode aparecer vazio.
const HOJE = "2026-12-15";
const arvore = contaRevisao(HOJE);
const d = dadosDemo(HOJE);

type Mapa = Record<string, object> | undefined;
/** Como `paraLista` dos serviços: o id é a chave. */
const lista = (mapa: unknown) =>
  Object.entries((mapa as Mapa) ?? {}).map(([id, item]) => ({ ...item, id }));
/** Como o `syncService`: o RTDB omite o `pagoPorMes` vazio e a leitura repõe-no. */
const comPago = (mapa: unknown) =>
  lista(mapa).map((p) => ({ ...p, pagoPorMes: (p as { pagoPorMes?: object }).pagoPorMes ?? {} }));
const veiculo = arvore.veiculo as Record<string, unknown>;

describe("conta de revisão (fin_v5)", () => {
  it("lida como a app lê, dá os dados do demo com o nome, o Veículo ligado e o tema do sistema", () => {
    const cfg = normalizarConfig(arvore.cfg as ConfigContaBruta);
    expect(cfg).toEqual({ ...d.cfg, nome: NOME_CONTA_REVISAO, showVeiculo: true });
    expect(cfg.theme).toBe("system");
    expect(lista(arvore.receitas)).toEqual(d.receitas);
    expect(lista(arvore.despesasCorrentes)).toEqual(d.despesas);
    expect(comPago(arvore.despesasFixas)).toEqual(d.fixas);
    expect(comPago(arvore.parcelas)).toEqual(d.parcelas);
    expect(lista(arvore.transferencias)).toEqual(d.transferencias);
    expect(lista(arvore.eventos)).toEqual(d.eventos);
    expect(lista(arvore.fundos)).toEqual(d.fundos);
    expect({
      cargas: lista(veiculo.cargas),
      despesas: lista(veiculo.despesas),
      despesasFixas: lista(veiculo.despesasFixas),
      quilometragem: lista(veiculo.quilometragem),
    }).toEqual(d.veiculo);
    expect(JSON.stringify(arvore)).toContain("Cartão principal");
    expect(JSON.stringify(arvore)).not.toMatch(/visa/i);
  });

  it("só o que o RTDB guarda: sem undefined, null nem vazios", () => {
    expect(JSON.parse(JSON.stringify(arvore))).toStrictEqual(arvore);
    expect(comoNoRtdb(arvore)).toStrictEqual(arvore);
    expect(comoNoRtdb({ a: undefined, b: null, c: {}, d: [], e: [1, null], f: 0, g: "" })).toEqual({
      e: [1],
      f: 0,
      g: "",
    });
  });

  it("lançamentos até 15/12/2026, com dezembro preenchido", () => {
    const datas = [
      ...d.receitas,
      ...d.despesas,
      ...d.transferencias,
      ...d.veiculo.cargas,
      ...d.veiculo.despesas,
      ...d.veiculo.quilometragem,
    ].map((l) => l.data);
    expect(datas.every((x) => x <= HOJE)).toBe(true);
    expect(d.receitas.some((r) => r.data.startsWith("2026-12"))).toBe(true);
    expect(d.despesas.filter((x) => x.data.startsWith("2026-12")).length).toBeGreaterThan(2);
  });

  const destino = process.env.CONTA_REVISAO;
  (destino ? it : it.skip)("grava o ficheiro em CONTA_REVISAO", () => {
    writeFileSync(destino as string, `${JSON.stringify(arvore, null, 2)}\n`);
  });
});
