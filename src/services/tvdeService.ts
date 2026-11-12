// Persistência do módulo TVDE em users/{uid}/fin_v5/tvde — autocontido
// (seção 4.4): nada daqui entra nos totais gerais do app, exceto a receita
// LANÇADA explicitamente pelo usuário (rastreada em `lancamentos`).

import { onValue, push, ref, update } from "firebase/database";
import { db } from "./firebase";
import { semIndefinidos } from "./lancamentosService";
import { exigirRede, gravarPatch, gravarValor } from "./outbox";
import { snapshotHistorico } from "../stores/historicoStore";
import { TVDE_CFG_PADRAO, TVDE_VAZIO } from "../constants/tvdePadrao";
import type {
  Cents,
  ConfigTvde,
  DadosTvde,
  DespesaTvde,
  Id,
  Receita,
  SemanaTvde,
  YearMonth,
} from "../types";
import { calcularSemana, rotuloDaSemana } from "../utils/tvde-e-veiculo/tvde";
import { hojeIso } from "../utils/lancamentos/calculos";

const raiz = (uid: string) => `users/${uid}/fin_v5/tvde`;

// Constantes movidas para constants/tvdePadrao.ts (quebra de ciclo de import
// com stores/tvdeStore.ts — achado da auditoria de Arquitetura & Código);
// re-exportadas daqui porque é onde o resto do app já as importava.
export { TVDE_CFG_PADRAO, TVDE_VAZIO };

/** O RTDB transforma objetos de chaves numéricas em arrays (com buracos) e
 *  remove {} vazios — reverte para mapa, igual ao _fixMap da origem. */
function fixMapa<T>(o: unknown): Record<string, T> {
  if (Array.isArray(o)) {
    const m: Record<string, T> = {};
    o.forEach((v, i) => {
      if (v != null) m[String(i)] = v as T;
    });
    return m;
  }
  return o && typeof o === "object" ? (o as Record<string, T>) : {};
}

interface TvdeBruto {
  cfg?: Partial<ConfigTvde>;
  semanas?: unknown;
  segPorMes?: Record<YearMonth, Cents>;
  lancamentos?: unknown;
  despesas?: Record<string, Omit<DespesaTvde, "id">> | null;
}

export function normalizarTvde(bruto: TvdeBruto | null): DadosTvde {
  const b = bruto ?? {};
  return {
    cfg: { ...TVDE_CFG_PADRAO, ...(b.cfg ?? {}) },
    semanas: fixMapa<SemanaTvde>(b.semanas),
    segPorMes: b.segPorMes ?? {},
    lancamentos: fixMapa<Id>(b.lancamentos),
    despesas: b.despesas ? Object.entries(b.despesas).map(([id, d]) => ({ ...d, id })) : [],
  };
}

export function observarTvde(
  uid: string,
  cb: (dados: DadosTvde) => void,
  aoErro: (erro: Error) => void,
): () => void {
  return onValue(ref(db, raiz(uid)), (snap) => cb(normalizarTvde(snap.val())), aoErro);
}

export async function salvarConfigTvde(uid: string, mudancas: Partial<ConfigTvde>) {
  snapshotHistorico();
  await gravarPatch(uid, mudancas, "tvde/cfg");
}

export async function salvarSemana(uid: string, n: number, semana: SemanaTvde) {
  snapshotHistorico();
  await gravarValor(uid, `tvde/semanas/${n}`, semIndefinidos(semana));
}

/** Remove a semana. A UI impede remover semana já lançada nas finanças
 *  (desfazer o lançamento primeiro). */
export async function removerSemana(uid: string, n: number) {
  snapshotHistorico();
  await gravarValor(uid, `tvde/semanas/${n}`, null);
}

export async function definirSegMes(uid: string, mes: YearMonth, valor: Cents | null) {
  snapshotHistorico();
  await gravarPatch(uid, {
    [`tvde/segPorMes/${mes}`]: valor === null || valor === 0 ? null : valor,
  });
}

export async function criarDespesaTvde(uid: string, dados: Omit<DespesaTvde, "id">) {
  snapshotHistorico();
  // O id nasce aqui, sem rede: reenviar o pacote nunca duplica a despesa.
  const id = push(ref(db, `${raiz(uid)}/despesas`)).key!;
  await gravarValor(uid, `tvde/despesas/${id}`, semIndefinidos(dados));
}

export async function removerDespesaTvde(uid: string, id: Id) {
  snapshotHistorico();
  await gravarValor(uid, `tvde/despesas/${id}`, null);
}

/** Lança a receita da semana nas finanças gerais — sempre manual, com rastreio
 *  para nunca lançar a mesma semana duas vezes. Multi-path atômico: receita +
 *  marca nascem juntas.
 *
 *  FORA da caixa de saída da app nativa (`exigirRede` + `update` direto na raiz, como
 *  `faturaService`): um pacote guardado e reenviado tarde, depois de a receita ter sido lançada
 *  noutro aparelho, lançaria a mesma semana duas vezes; e um desfazer reenviado tarde apagaria a
 *  marca de um lançamento novo. Sem rede recusa com um aviso claro. Na web `exigirRede` não faz
 *  nada e o `update` é o mesmo que `gravarPatch` já fazia.
 *
 *  É `receita` (faturação menos frota/portagens/aluguer/recarga) e não `lucro`:
 *  o lucro já desconta a Segurança Social e soma gorjetas, coisas que não são
 *  receita e que, lançadas aqui, davam um valor a menos nas finanças. */
export async function lancarReceitaSemana(uid: string, n: number, dados: DadosTvde) {
  // Primeiro a rede, depois o ponto de desfazer: uma recusa não pode deixar um ponto sem escrita.
  await exigirRede(uid);
  if (dados.lancamentos[String(n)]) throw new Error("Semana já registada nas finanças.");
  const semana = dados.semanas[String(n)];
  if (!semana) throw new Error("Semana inexistente.");
  if (!dados.cfg.contaReceita)
    throw new Error("Configure a conta destino da receita (aba Extras) antes de registar.");
  snapshotHistorico();
  const valorReceita = Math.round(calcularSemana(semana, dados.cfg.pctFrota).receita);
  const receitaId = push(ref(db, `users/${uid}/fin_v5/receitas`)).key!;
  const receita: Omit<Receita, "id"> = {
    descricao: `TVDE — Semana ${n} (${rotuloDaSemana(dados.cfg.inicioSemana1, n)})`,
    valor: valorReceita,
    // Data de HOJE — o dia em que o usuário lança nas finanças, não a data de
    // pagamento teórica da semana (que caía noutro mês e desalinhava o extrato).
    data: hojeIso(),
    // Opcional, ao contrário da conta: "TVDE" já existe nas fontes padrão, então
    // quem nunca mexer nisto continua a lançar como antes.
    fonte: dados.cfg.fonteReceita || "TVDE",
    conta: dados.cfg.contaReceita,
  };
  await update(ref(db, `users/${uid}/fin_v5`), {
    [`receitas/${receitaId}`]: semIndefinidos(receita),
    [`tvde/lancamentos/${n}`]: receitaId,
  });
}

/** Desfaz o lançamento: remove a receita das finanças E a marca — juntos. Só com rede e escrita
 *  direta, pelo mesmo motivo de `lancarReceitaSemana`. */
export async function desfazerLancamentoSemana(uid: string, n: number, receitaId: Id) {
  await exigirRede(uid);
  snapshotHistorico();
  await update(ref(db, `users/${uid}/fin_v5`), {
    [`receitas/${receitaId}`]: null,
    [`tvde/lancamentos/${n}`]: null,
  });
}
