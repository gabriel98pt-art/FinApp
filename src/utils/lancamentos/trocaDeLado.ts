import type { DespesaCorrente, Id, Receita } from "../../types";
import { semIndefinidos } from "../dados/semIndefinidos";
import { bloqueioDeAcao, montarRegisto, type EntradaRegisto } from "./montarRegisto";
import { reembolsosDe } from "./reembolsos";

// Editar uma despesa para receita (ou ao contrário): o engano mais comum. Receitas e despesas são
// coleções separadas no banco, por isso o registo tem de NASCER do outro lado, com id novo, e o
// antigo apagar-se. A web faz isto em dois passos (`criar` e depois `remover`, cada um com o seu
// ponto de desfazer); aqui sai UM pacote só, para a caixa de saída da nativa: ou grava tudo ou
// nada (sem rede nunca fica a meio) e o desfazer volta tudo de uma vez. A web mantém o seu fluxo.

export interface PacoteTrocaDeLado {
  ok: true;
  /** O lado que o registo passa a ter. */
  tipo: "despesa" | "receita";
  novoId: Id;
  /** Caminhos relativos a `users/{uid}/fin_v5`; `null` apaga. Sem `undefined`. */
  patch: Record<string, unknown>;
}

export type ResultadoTrocaDeLado = PacoteTrocaDeLado | { ok: false; erro: string };

const dominio = (tipo: "despesa" | "receita") =>
  tipo === "receita" ? "receitas" : "despesasCorrentes";

/** O pacote que troca o lado de `editando` para o `entrada.tipo` (que tem de ser o contrário do
 *  que ele é). `novoId` já tem de existir: nasce no telemóvel antes de gravar, para reenviar o
 *  pacote nunca duplicar. `despesas` são as despesas da conta, para achar reembolsos ligados.
 *
 *  - O registo novo leva o que o formulário mostra (como a web: valor, descrição, data, fonte ou
 *    categoria, conta, e o reembolso se for despesa) e a `nota`, que existe nos dois lados (a web
 *    perdia-a em silêncio). `origem`, `recorrente` e as ligações a fixa, parcela e fatura são de
 *    um lado só: não atravessam, como na web.
 *  - Uma despesa que muda de lado e tinha reembolsos a apontar-lhe deixava-os com o `reembolsoDeId`
 *    pendurado num id que já não existe: aqui o vínculo apaga-se no mesmo pacote e os reembolsos
 *    ficam soltos (o caso «estorno sem origem», válido). A web deixa-os pendurados. */
export function montarTrocaDeLado(
  editando: DespesaCorrente | Receita,
  entrada: EntradaRegisto,
  novoId: Id,
  despesas: DespesaCorrente[],
): ResultadoTrocaDeLado {
  const bloqueio = bloqueioDeAcao(editando, "editar");
  if (bloqueio) return { ok: false, erro: bloqueio };
  const eraReceita = "fonte" in editando;
  if (eraReceita === (entrada.tipo === "receita")) {
    return { ok: false, erro: "O lançamento já está desse lado." };
  }
  const r = montarRegisto(entrada);
  if (!r.ok) return r;
  const nota = editando.nota === undefined ? {} : { nota: editando.nota };
  const patch: Record<string, unknown> = {
    [`${dominio(r.tipo)}/${novoId}`]: semIndefinidos({ ...r.dados, ...nota }),
    [`${dominio(eraReceita ? "receita" : "despesa")}/${editando.id}`]: null,
  };
  if (!eraReceita) {
    for (const ligado of reembolsosDe(despesas, editando.id)) {
      patch[`despesasCorrentes/${ligado.id}/reembolsoDeId`] = null;
    }
  }
  return { ok: true, tipo: r.tipo, novoId, patch };
}
