import { useState } from "react";
import BottomSheet from "./BottomSheet";
import Botao from "./Botao";
import { useContagemDoCartao } from "../hooks/useContagemDoCartao";
import { useAuthStore } from "../stores/authStore";
import { useCfgStore } from "../stores/cfgStore";
import { mostrarToast } from "../stores/toastStore";
import type { FaturaPorPagar } from "../utils/cartoes-e-parcelas/debitoAutomatico";
import { nomeAtualDoMetodo } from "../utils/cartoes-e-parcelas/instituicoes";
import { mensagemDeErroDados } from "../utils/dados/erroDados";
import { formatMoney } from "../utils/dinheiro/money";
import { rotuloMes } from "../utils/lancamentos/calculos";
import styles from "./AvisoContagem.module.css";

const chaveDe = (f: FaturaPorPagar) => `${f.cartao}|${f.mes}`;

/** Na primeira abertura da v1.2.0: o aviso da contagem nova e, uma única vez, a confirmação das
 *  faturas antigas vencidas sem pagamento registado. Fechar sem confirmar deixa para a próxima
 *  abertura. */
export default function AvisoContagem() {
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const { mostrarAviso, porConfirmar, concluir } = useContagemDoCartao(uid);
  const [adiado, setAdiado] = useState(false);
  const [excluidas, setExcluidas] = useState<Record<string, boolean>>({});
  const [datas, setDatas] = useState<Record<string, string>>({});
  const [gravando, setGravando] = useState(false);

  async function confirmar() {
    setGravando(true);
    try {
      await concluir(
        porConfirmar
          .filter((f) => !excluidas[chaveDe(f)])
          .map((f) => ({ ...f, data: datas[chaveDe(f)] || f.data })),
      );
    } catch (err) {
      mostrarToast(mensagemDeErroDados(err, "Não foi possível guardar. Tente de novo."));
    } finally {
      setGravando(false);
    }
  }

  return (
    <BottomSheet
      aberta={mostrarAviso && !adiado}
      aoFechar={() => setAdiado(true)}
      titulo="Contagem do cartão"
    >
      <p className={styles.texto}>
        Mudámos a forma de contar o cartão: agora conta quando a fatura é paga
      </p>
      {porConfirmar.length > 0 && (
        <>
          <p className={styles.texto}>
            Estas faturas já venceram e não têm pagamento registado. As marcadas ficam pagas na data
            indicada. Desmarque as que continuam em aberto.
          </p>
          <ul className={styles.lista}>
            {porConfirmar.map((f) => {
              const chave = chaveDe(f);
              const nome = `${nomeAtualDoMetodo(cfg, f.cartao)} · ${rotuloMes(f.mes)}`;
              return (
                <li key={chave} className={styles.fatura}>
                  <label className={styles.nome}>
                    <input
                      type="checkbox"
                      checked={!excluidas[chave]}
                      onChange={(e) => setExcluidas({ ...excluidas, [chave]: !e.target.checked })}
                    />
                    <span>{nome}</span>
                    <strong className={cfg.modoDiscreto ? "discreto" : ""}>
                      {formatMoney(f.valor, cfg.currency)}
                    </strong>
                  </label>
                  <input
                    type="date"
                    className={styles.data}
                    aria-label={`Data do pagamento, ${nome}`}
                    value={datas[chave] ?? f.data}
                    disabled={!!excluidas[chave]}
                    onChange={(e) => setDatas({ ...datas, [chave]: e.target.value })}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}
      <Botao
        variante="primario"
        tamanho="grande"
        onClick={() => void confirmar()}
        disabled={gravando}
      >
        {gravando ? "Aguarde…" : porConfirmar.length > 0 ? "Confirmar" : "Entendi"}
      </Botao>
    </BottomSheet>
  );
}
