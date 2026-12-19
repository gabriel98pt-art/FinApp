import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, CreditCard, Receipt, Repeat, type LucideIcon } from "lucide-react";
import { useCfgStore } from "../stores/cfgStore";
import { useDadosFatura } from "../hooks/useDadosFatura";
import { hojeIso, MESES_CURTOS_PT, mesAtual, somarDias } from "../utils/lancamentos/calculos";
import { formatMoney } from "../utils/dinheiro/money";
import { aPagarEsteMes } from "../utils/cartoes-e-parcelas/compromissos";
import type { TipoVencimento } from "../utils/cartoes-e-parcelas/vencimentos";
import styles from "./InicioSecoes.module.css";
import Botao from "./Botao";

const ICONE: Record<TipoVencimento, LucideIcon> = {
  fixa: Repeat,
  parcela: CreditCard,
  fatura: Receipt,
};

/** "hoje", "amanhã" ou "30 out" — datas ISO comparam-se como texto. */
function rotuloDia(dia: string, hoje: string): { texto: string; perto: boolean } {
  if (dia === hoje) return { texto: "hoje", perto: true };
  if (dia === somarDias(hoje, 1)) return { texto: "amanhã", perto: true };
  return {
    texto: `${Number(dia.slice(8, 10))} ${MESES_CURTOS_PT[Number(dia.slice(5, 7)) - 1]}`,
    perto: false,
  };
}

/** «Próximos vencimentos»: primeiro o que está em atraso (com a data original), depois o que
 *  vence a seguir. Segue o mês REAL e não o do seletor. */
const QUANTOS = 4;

export default function APagarEsteMes() {
  const cfg = useCfgStore((s) => s.cfg);
  const navegar = useNavigate();
  const classeDiscreta = cfg.modoDiscreto ? "discreto" : "";
  const dados = useDadosFatura();
  const mesReal = mesAtual();
  const hoje = hojeIso();

  const { vencimentos, total } = useMemo(
    () => aPagarEsteMes(dados, cfg, mesReal, hoje),
    [dados, cfg, mesReal, hoje],
  );

  if (vencimentos.length === 0) return null;

  // O total e a contagem são de TODOS os pendentes; só a lista é cortada.
  const n = vencimentos.length;

  return (
    <section className={styles.secao} aria-labelledby="a-pagar">
      <div className={styles.cabecalho}>
        <h3 id="a-pagar" className={styles.titulo}>
          Próximos vencimentos
        </h3>
        <Botao
          variante="fantasma"
          tamanho="pequeno"
          type="button"
          onClick={() => navegar("/calendario")}
        >
          Ver todos
          <ChevronRight size={15} strokeWidth={2} aria-hidden />
        </Botao>
      </div>
      <p className={styles.resumo}>
        <span className={`${styles.resumoValor} ${classeDiscreta}`}>
          {formatMoney(total, cfg.currency)}
        </span>{" "}
        em {n} {n === 1 ? "pagamento" : "pagamentos"}
      </p>
      <div className={styles.lista}>
        {vencimentos.slice(0, QUANTOS).map((v) => {
          const Icone = ICONE[v.tipo];
          const dia = rotuloDia(v.dia, hoje);
          return (
            <div key={`${v.tipo}-${v.titulo}-${v.dia}`} className={styles.linha}>
              <span className={styles.icone}>
                <Icone size={17} strokeWidth={1.75} aria-hidden />
              </span>
              <div className={styles.texto}>
                <span className={styles.nome}>{v.titulo}</span>
                <span className={styles.sub}>
                  {v.atrasado ? <span className={styles.perto}>Em atraso · </span> : null}
                  {v.tipo === "fixa" ? "Despesa fixa" : v.detalhe} ·{" "}
                  <span className={dia.perto ? styles.perto : undefined}>{dia.texto}</span>
                </span>
              </div>
              <span className={`${styles.valor} ${classeDiscreta}`}>
                {formatMoney(v.valor, cfg.currency)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
