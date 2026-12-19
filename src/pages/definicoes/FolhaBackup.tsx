import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Download, Upload } from "lucide-react";
import BottomSheet from "../../components/BottomSheet";
import Botao from "../../components/Botao";
import {
  exportarBackup,
  importarBackup,
  restaurarSnapshotDeSeguranca,
  validarArquivoBackup,
  type ResumoBackup,
} from "../../services/backupService";
import {
  estadoDaCopiaAntesDaContagem,
  restaurarCopiaAntesDaContagem,
} from "../../services/contagemService";
import { useConfirmar } from "../../hooks/useConfirmar";
import { useHistoricoStore } from "../../stores/historicoStore";
import { useImportacaoStore } from "../../stores/importacaoStore";
import { mostrarToast } from "../../stores/toastStore";
import { mensagemDeErroDados } from "../../utils/dados/erroDados";
import { descreverResumo } from "../../utils/dados/resumoBackup";
import styles from "../Definicoes.module.css";

/** Estado da restauração dentro da folha. O arquivo é lido e validado LOGO
 *  que entra (escolhido, arrastado ou colado); a confirmação só aparece
 *  depois, já com o resumo do que vai entrar — nunca se confirma às cegas um
 *  arquivo que ainda nem foi aberto. */
type EtapaRestauracao =
  | { tipo: "ocioso" }
  | { tipo: "verificando" }
  | { tipo: "invalido"; erro: string }
  | { tipo: "valido"; json: string; resumo: ResumoBackup };

function lerComoTexto(ficheiro: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result ?? ""));
    leitor.onerror = () => reject(leitor.error ?? new Error("Falha ao ler o ficheiro."));
    leitor.readAsText(ficheiro);
  });
}

/** Exportar/importar o backup completo da conta (JSON de `fin_v5` inteiro),
 *  numa BottomSheet aberta pela linha "Backup >" de Definições.
 *
 *  Restaurar: o arquivo é validado por inteiro antes de qualquer pergunta; se
 *  for válido, a folha mostra o resumo (data, nº de lançamentos/contas/
 *  categorias) com "Restaurar backup" e "Cancelar". `importarBackup` guarda
 *  uma cópia de segurança dos dados atuais antes de sobrescrever. */
export default function FolhaBackup({
  uid,
  aberta,
  aoFechar,
}: {
  uid: string;
  aberta: boolean;
  aoFechar: () => void;
}) {
  const arquivoRef = useRef<HTMLInputElement>(null);
  const [importando, setImportando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [etapa, setEtapa] = useState<EtapaRestauracao>({ tipo: "ocioso" });
  /** Conta as leituras: se a pessoa soltar um segundo arquivo antes de o
   *  primeiro acabar de ser lido, só o resultado do último vale. */
  const leituraAtual = useRef(0);
  const importandoRef = useRef(false);

  const confirmar = useConfirmar();
  /** A cópia de antes da contagem nova do cartão; `null` se não há. */
  const [copia, setCopia] = useState<{ criadoEm: string; reposta: boolean } | null>(null);
  useEffect(() => {
    if (!aberta) return;
    let vivo = true;
    estadoDaCopiaAntesDaContagem(uid)
      .then((c) => vivo && setCopia(c))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [uid, aberta]);

  async function reporCopia(pergunta: string, repor: () => Promise<void>, feito: string) {
    if (importandoRef.current) return;
    if (!(await confirmar(pergunta, { verbo: "Restaurar" }))) return;
    importandoRef.current = true;
    setImportando(true);
    try {
      await repor();
      useHistoricoStore.getState().iniciar(uid);
      useImportacaoStore.getState().setLinhas(null);
      useImportacaoStore.getState().setImportadoEm(null);
      mostrarToast(feito);
    } catch (err) {
      mostrarToast(mensagemDeErroDados(err, "Não foi possível restaurar a cópia."));
    } finally {
      importandoRef.current = false;
      setImportando(false);
    }
  }

  async function exportar() {
    try {
      const json = await exportarBackup(uid);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finapp-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      mostrarToast("Backup baixado");
    } catch {
      mostrarToast("Não foi possível exportar.");
    }
  }

  const processarArquivo = useCallback(async (ficheiro: File) => {
    // Com uma restauração a correr, um arquivo novo não pode trocar o que
    // está a ser gravado nem o resumo que a pessoa confirmou.
    if (importandoRef.current) return;
    const minhaLeitura = ++leituraAtual.current;
    setEtapa({ tipo: "verificando" });
    let texto: string;
    try {
      texto = await lerComoTexto(ficheiro);
    } catch {
      if (minhaLeitura === leituraAtual.current)
        setEtapa({ tipo: "invalido", erro: "Não foi possível ler o ficheiro." });
      return;
    }
    if (minhaLeitura !== leituraAtual.current) return;
    const resultado = validarArquivoBackup(texto);
    setEtapa(
      resultado.ok
        ? { tipo: "valido", json: texto, resumo: resultado.resumo }
        : { tipo: "invalido", erro: resultado.erro },
    );
  }, []);

  async function restaurar() {
    if (etapa.tipo !== "valido" || importandoRef.current) return;
    importandoRef.current = true;
    setImportando(true);
    try {
      await importarBackup(uid, etapa.json);
      // A conta mudou: o «Desfazer» antigo gravaria a conta anterior por cima da restaurada, e o
      // rascunho da importação (duplicatas e contas da conta anterior) recomeça. O texto fica.
      useHistoricoStore.getState().iniciar(uid);
      useImportacaoStore.getState().setLinhas(null);
      useImportacaoStore.getState().setImportadoEm(null);
      mostrarToast("Backup restaurado");
      setEtapa({ tipo: "ocioso" });
    } catch (err) {
      mostrarToast(mensagemDeErroDados(err, "Não foi possível restaurar o backup."));
    } finally {
      importandoRef.current = false;
      setImportando(false);
    }
  }

  function cancelar() {
    leituraAtual.current++;
    setEtapa({ tipo: "ocioso" });
  }

  function fechar() {
    if (!importando) cancelar();
    aoFechar();
  }

  function aoEscolherArquivo(e: ChangeEvent<HTMLInputElement>) {
    const ficheiro = e.target.files?.[0];
    e.target.value = "";
    if (ficheiro) void processarArquivo(ficheiro);
  }

  /** Só se acende para ficheiros: arrastar texto ou uma seleção dentro da
   *  página não é o gesto que nos interessa (ver mesma função em Importar.tsx). */
  function temFicheiro(dt: DataTransfer | null) {
    return !!dt && Array.from(dt.types).includes("Files");
  }

  function aoArrastarPorCima(e: DragEvent) {
    if (!temFicheiro(e.dataTransfer)) return;
    e.preventDefault();
    setArrastando(true);
  }

  function aoSairDoArrasto(e: DragEvent) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setArrastando(false);
  }

  function aoSoltar(e: DragEvent) {
    if (!temFicheiro(e.dataTransfer)) return;
    e.preventDefault();
    setArrastando(false);
    const ficheiro = e.dataTransfer.files[0];
    if (ficheiro) void processarArquivo(ficheiro);
  }

  // Colar o ficheiro copiado (ex. do Finder/Explorer) direto na folha, sem
  // precisar abrir o seletor — pedido do Gabriel (03/09/2026). Ouve na
  // `window`, não na zona de arrastar/colar abaixo: essa zona não tem nenhum
  // campo de texto onde focar antes de colar, ao contrário do textarea de
  // Importar extrato. Só ouve enquanto a folha está aberta — `aberta` na
  // dependência garante que o listener sai com ela.
  useEffect(() => {
    if (!aberta) return;
    function aoColar(e: ClipboardEvent) {
      const ficheiro = e.clipboardData?.files?.[0];
      if (!ficheiro) return;
      e.preventDefault();
      void processarArquivo(ficheiro);
    }
    window.addEventListener("paste", aoColar);
    return () => window.removeEventListener("paste", aoColar);
  }, [aberta, processarArquivo]);

  const resumo = etapa.tipo === "valido" ? descreverResumo(etapa.resumo) : null;

  return (
    <BottomSheet aberta={aberta} aoFechar={fechar} titulo="Backup">
      <p className={styles.nota}>Exporte todos os dados desta conta, ou restaure de um ficheiro.</p>
      <div className={styles.linhaAdicionar}>
        <Botao variante="neutro" tamanho="pequeno" onClick={() => void exportar()}>
          <Download size={14} aria-hidden /> Exportar dados
        </Botao>
        {copia && !copia.reposta && (
          <Botao
            variante="neutro"
            tamanho="pequeno"
            onClick={() =>
              void reporCopia(
                "Voltar aos dados de antes da contagem nova do cartão? Só pode fazer isto uma vez. Os dados atuais ficam guardados e recuperam-se com «desfazer restauração», enquanto não restaurar outra cópia.",
                async () => {
                  await restaurarCopiaAntesDaContagem(uid);
                  setCopia({ ...copia, reposta: true });
                },
                "Cópia restaurada",
              )
            }
            disabled={importando}
          >
            Restaurar dados de antes da contagem nova ({copia.criadoEm.slice(8, 10)}/
            {copia.criadoEm.slice(5, 7)})
          </Botao>
        )}
        {copia && (
          <>
            <Botao
              variante="fantasma"
              tamanho="pequeno"
              onClick={() =>
                void reporCopia(
                  "Desfazer a última restauração? Os dados atuais são substituídos pelos que estavam guardados antes dela.",
                  () => restaurarSnapshotDeSeguranca(uid),
                  "Restauração desfeita",
                )
              }
              disabled={importando}
            >
              Desfazer restauração
            </Botao>
          </>
        )}
      </div>
      {etapa.tipo === "valido" && resumo ? (
        <div className={styles.resumoBackup} role="group" aria-label="Confirmar restauração">
          <p className={styles.resumoBackupTitulo}>{resumo.titulo}</p>
          <p className={styles.resumoBackupDetalhe}>{resumo.detalhe}</p>
          <p className={styles.resumoBackupAviso}>
            Isto substitui os dados atuais desta conta. Antes, é criada uma cópia de segurança
            automática dos dados atuais, recuperável.
          </p>
          <div className={styles.resumoBackupAcoes}>
            <Botao variante="fantasma" tamanho="pequeno" onClick={cancelar} disabled={importando}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={() => void restaurar()} disabled={importando}>
              {importando ? "Restaurando…" : "Restaurar backup"}
            </Botao>
          </div>
        </div>
      ) : (
        <div
          className={`${styles.dropzoneBackup} ${arrastando ? styles.dropzoneBackupArrastando : ""}`}
          onDragOver={aoArrastarPorCima}
          onDragLeave={aoSairDoArrasto}
          onDrop={aoSoltar}
        >
          <Upload size={20} aria-hidden />
          <p className={styles.dropzoneBackupTexto}>
            Arraste o ficheiro de backup aqui, cole com ⌘V/Ctrl+V, ou
          </p>
          <Botao
            variante="neutro"
            tamanho="pequeno"
            onClick={() => arquivoRef.current?.click()}
            disabled={etapa.tipo === "verificando"}
          >
            {etapa.tipo === "verificando" ? "Verificando…" : "Escolher ficheiro"}
          </Botao>
          <input
            ref={arquivoRef}
            type="file"
            accept=".json"
            className={styles.arquivoOculto}
            onChange={(e) => void aoEscolherArquivo(e)}
          />
          {etapa.tipo === "invalido" && (
            <p className={styles.erroBackup} role="alert">
              {etapa.erro}
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
