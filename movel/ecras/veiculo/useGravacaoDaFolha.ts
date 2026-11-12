// O que as folhas do Veículo (abastecimento, despesa, km) partilham ao gravar: um só pedido por
// toque, a «geração» de cada abertura e os três desfechos (recusa dentro do limite, pedido feito,
// guardado no telemóvel). É o mesmo comportamento de `FolhaTransferencia` e `FolhaTeto`.
import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { MSG_SEM_SESSAO, type ResultadoRegisto } from "../../registo/registarLancamento";

export function useGravacaoDaFolha(aoFechar: () => void) {
  const uid = useAuthStore((s) => s.sessao?.uid);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração: um aviso que chega depois de a folha fechar (e talvez reabrir) não
  // pode fechar nem pintar a seguinte.
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);
  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  /** Chamar ao abrir a folha (durante o render, no bloco «ajustar estado durante o render»). */
  function recomecar() {
    setGeracao((g) => g + 1);
    setErro(null);
    setSalvando(false);
    setGuardadoNoTelemovel(false);
  }

  /** Corre o pedido uma só vez por toque. `pedido` recebe o `uid` e o `avisar` que fecha a folha. */
  async function gravarAgora(
    pedido: (uid: string, avisar: (mensagem: string) => void) => Promise<ResultadoRegisto>,
  ) {
    // Um segundo toque enquanto o primeiro corre não pode gravar outra vez.
    if (emCurso.current) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    setErro(null);
    const avisar = (mensagem: string) => {
      if (geracaoAtual.current === minha && mensagem === MSG_PENDENTE) {
        setGuardadoNoTelemovel(true);
        return;
      }
      mostrarToast(mensagem);
      if (geracaoAtual.current === minha) aoFechar();
    };
    const resultado = await pedido(uid, avisar);
    if (geracaoAtual.current !== minha) return;
    // Pedido ou guardado: a folha fecha ou muda de ecrã, por isso fica «a gravar» até reabrir e um
    // toque a mais não repete. Só uma recusa deixa corrigir e repetir.
    if (resultado.estado === "invalido" || resultado.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(resultado.erro);
    } else if (resultado.estado === "guardado") {
      setGuardadoNoTelemovel(true);
    }
  }

  return { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora };
}
