import { useCaixa } from "../hooks/useCaixa";
import { useCfgStore } from "../stores/cfgStore";
import type { Abastecimento, YearMonth } from "../types";
import { nomeAtualDoMetodo } from "../utils/cartoes-e-parcelas/instituicoes";
import { formatMoney } from "../utils/dinheiro/money";
import { hojeIso, mesAtual, nomeDoMes } from "../utils/lancamentos/calculos";
import { comprasDaFatura, juntarPorFatura } from "../utils/lancamentos/contagemCartoes";
import { aPagarLinhas, saidasDoMes } from "../utils/lancamentos/resumoMensal";
import { saldosPassados } from "./extrato";
import styles from "./FaturasDoMes.module.css";

const diaMes = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/** As compras que uma fatura cobra. Com `aoAbrirCarga`, a compra que é um carregamento abre-se
 *  (é por aí que se move para despesas o que afinal não era recarga). */
export function ComprasDaFatura({
  cartao,
  mes,
  aoAbrirCarga,
}: {
  cartao: string;
  mes: YearMonth;
  aoAbrirCarga?: (c: Abastecimento) => void;
}) {
  const caixa = useCaixa();
  const moeda = useCfgStore((s) => s.cfg.currency);
  return (
    <ul className={styles.compras}>
      {comprasDaFatura(caixa, cartao, mes).map((c, i) => {
        const carga =
          aoAbrirCarga &&
          caixa.veiculo.cargas.find(
            (x) =>
              x.contaCartao === cartao &&
              x.local === c.titulo &&
              x.data === c.data &&
              x.custo === c.valor,
          );
        const texto = `${c.data ? `${diaMes(c.data)} · ` : ""}${c.titulo} · ${c.categoria}`;
        return (
          <li key={i} className={styles.compra}>
            {carga ? (
              <button type="button" className={styles.abrir} onClick={() => aoAbrirCarga(carga)}>
                {texto}
              </button>
            ) : (
              <span>{texto}</span>
            )}
            <span>{formatMoney(c.valor, moeda)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** «800 € passaram para fevereiro». */
export function SaldoPassado({ mes }: { mes: YearMonth }) {
  const caixa = useCaixa();
  const cfg = useCfgStore((s) => s.cfg);
  const passados = saldosPassados(caixa, mes);
  if (passados.length === 0) return null;
  return (
    <div>
      {passados.map((p) => (
        <p key={`${p.cartao}-${p.destino}`} className={styles.nota}>
          {nomeAtualDoMetodo(cfg, p.cartao)}: {formatMoney(p.valor, cfg.currency)} passaram para{" "}
          {nomeDoMes(p.destino).toLowerCase()}
        </p>
      ))}
    </div>
  );
}

/** «A pagar» do mês (o que vence nele e falta pagar) e, com `pagas`, os pagamentos de fatura já
 *  feitos. Uma linha por fatura, com as compras no detalhe. */
export default function FaturasDoMes({
  mes,
  pagas,
  aoAbrirCarga,
}: {
  mes: YearMonth;
  pagas?: boolean;
  aoAbrirCarga?: (c: Abastecimento) => void;
}) {
  const caixa = useCaixa();
  const cfg = useCfgStore((s) => s.cfg);
  const hoje = hojeIso();
  const discreto = cfg.modoDiscreto ? "discreto" : "";

  const emAberto = aPagarLinhas(caixa, mes, mesAtual(), hoje);
  const faturas = juntarPorFatura(emAberto);
  const linhas = [...emAberto.filter((l) => l.tipo !== "fatura"), ...faturas].sort((a, b) =>
    a.data.localeCompare(b.data),
  );
  const total = linhas.reduce((s, l) => s + l.valor, 0);
  const pagamentos = pagas ? juntarPorFatura(saidasDoMes(caixa, mes, mesAtual(), hoje)) : [];

  return (
    <>
      {pagamentos.length > 0 && (
        <section className={styles.secao} aria-label="Faturas pagas">
          <h3 className={styles.titulo}>Faturas pagas</h3>
          {pagamentos.map((l) => (
            <details key={l.refId} className={styles.linha}>
              <summary className={styles.resumo}>
                <span>
                  {l.titulo} · {diaMes(l.data)}
                  {l.debitoDireto ? " · automático" : ""}
                </span>
                <span className={discreto}>{formatMoney(l.valor, cfg.currency)}</span>
              </summary>
              <ComprasDaFatura cartao={l.cartao!} mes={l.faturaMes!} aoAbrirCarga={aoAbrirCarga} />
            </details>
          ))}
        </section>
      )}
      <SaldoPassado mes={mes} />
      {linhas.length > 0 && (
        <section className={styles.secao} aria-label="A pagar">
          <h3 className={styles.titulo}>
            A pagar <span className={discreto}>{formatMoney(total, cfg.currency)}</span>
          </h3>
          {linhas.map((l) => {
            const conteudo = (
              <>
                <span>
                  {l.titulo} · {l.data < hoje ? "Em atraso desde" : "vence"} {diaMes(l.data)}
                </span>
                <span className={discreto}>{formatMoney(l.valor, cfg.currency)}</span>
              </>
            );
            return l.tipo === "fatura" ? (
              <details key={l.refId} className={styles.linha}>
                <summary className={styles.resumo}>{conteudo}</summary>
                <ComprasDaFatura
                  cartao={l.cartao!}
                  mes={l.faturaMes!}
                  aoAbrirCarga={aoAbrirCarga}
                />
              </details>
            ) : (
              <div key={`${l.tipo}-${l.refId}`} className={`${styles.linha} ${styles.resumo}`}>
                {conteudo}
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
