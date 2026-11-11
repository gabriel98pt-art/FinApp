// Monta `capturarErros` enquanto há sessão (sem conta não há onde gravar). O `uid` vem da sessão
// ativa, por isso um erro nunca é escrito na conta de outra pessoa.
import { useEffect } from "react";
import { registrarErro } from "@partilhado/services/erroService";
import { localAtual } from "@partilhado/services/localAtual";
import { useAuthStore } from "@partilhado/stores/authStore";
import { capturarErros, type RastreioDePromessas } from "./capturarErros";

export function useCapturarErros(): void {
  const uid = useAuthStore((s) => s.sessao?.uid);
  useEffect(() => {
    if (!uid) return;
    return capturarErros(
      (mensagem, pilha) =>
        void registrarErro(uid, { mensagem, pilha, url: localAtual(), timestamp: Date.now() }),
      {
        gestor: ErrorUtils,
        hermes: (globalThis as { HermesInternal?: RastreioDePromessas }).HermesInternal,
        emDesenvolvimento: __DEV__,
      },
    );
  }, [uid]);
}
