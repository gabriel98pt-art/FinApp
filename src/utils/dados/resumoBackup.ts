// O resumo que a folha de Backup mostra antes de restaurar (web e app nativa): a data do ficheiro e
// quantos lançamentos, contas e categorias traz. Pura; `ResumoBackup` vem de `validarArquivoBackup`.
import type { ResumoBackup } from "../../services/backupService";

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

/** "Backup de 12 de agosto de 2026, 10:00. 7 lançamentos, 2 contas, …" */
export function descreverResumo(resumo: ResumoBackup): { titulo: string; detalhe: string } {
  const titulo = resumo.exportadoEm
    ? `Backup de ${new Date(resumo.exportadoEm).toLocaleString("pt-BR", {
        dateStyle: "long",
        timeStyle: "short",
      })}`
    : "Backup sem data de exportação";
  const partes = [plural(resumo.totalLancamentos, "lançamento", "lançamentos")];
  if (resumo.contas !== null) partes.push(plural(resumo.contas, "conta", "contas"));
  if (resumo.categorias !== null) partes.push(plural(resumo.categorias, "categoria", "categorias"));
  return { titulo, detalhe: partes.join(" · ") };
}
