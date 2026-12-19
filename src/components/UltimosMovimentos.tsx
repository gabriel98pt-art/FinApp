import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import IconeLinha from "./IconeLinha";
import { useCfgStore } from "../stores/cfgStore";
import { useReceitasStore } from "../stores/lancamentosStore";
import { useMesVisivelStore } from "../stores/mesVisivelStore";
import { useUiStore } from "../stores/uiStore";
import { hojeIso, MESES_CURTOS_PT, mesAtual } from "../utils/lancamentos/calculos";
import { nomeAtualDoMetodo } from "../utils/cartoes-e-parcelas/instituicoes";
import { CURRENCY_SYMBOLS, formatCents } from "../utils/dinheiro/money";
import { entraDinheiro, TELA_DO_TIPO } from "../utils/lancamentos/transacoes";
import { useCaixa } from "../hooks/useCaixa";
import { extratoDoMes, type LinhaExtrato } from "./extrato";
import styles from "./InicioSecoes.module.css";
import Botao from "./Botao";

const QUANTOS = 4;

/** Os últimos movimentos do mês do seletor — a mesma lista que Transações
 *  monta (`transacoesDoMes`), cortada nos quatro mais recentes. Tocar abre o
 *  movimento: receita e despesa abrem o editor (o mesmo "Editar" do extrato);
 *  os outros tipos não têm editor próprio e levam à tela onde se gerem. */
export default function UltimosMovimentos() {
  const cfg = useCfgStore((s) => s.cfg);
  const navegar = useNavigate();
  const abrirRegistro = useUiStore((s) => s.abrirRegistro);
  const mes = useMesVisivelStore((s) => s.mes);
  const receitas = useReceitasStore((s) => s.itens);
  const caixa = useCaixa();

  const classeDiscreta = cfg.modoDiscreto ? "discreto" : "";

  const ultimos = useMemo(
    () =>
      extratoDoMes(receitas, caixa, mes, mesAtual(), hojeIso(), (id) =>
        nomeAtualDoMetodo(cfg, id),
      ).slice(0, QUANTOS),
    [receitas, caixa, mes, cfg],
  );

  if (ultimos.length === 0) return null;

  function abrir(t: LinhaExtrato) {
    if (t.fatura) {
      navegar("/cartoes");
      return;
    }
    if (t.origem === "receita" || t.origem === "despesa") {
      abrirRegistro(t.origem, t.refId);
      return;
    }
    const destino = TELA_DO_TIPO[t.origem];
    navegar(destino.rota, destino.aba ? { state: { aba: destino.aba } } : undefined);
  }

  return (
    <section className={styles.secao} aria-labelledby="ultimos-mov">
      <div className={styles.cabecalho}>
        <h3 id="ultimos-mov" className={styles.titulo}>
          Últimos movimentos
        </h3>
        <Botao
          variante="fantasma"
          tamanho="pequeno"
          type="button"
          onClick={() => navegar("/transacoes")}
        >
          Ver todos
          <ChevronRight size={15} strokeWidth={2} aria-hidden />
        </Botao>
      </div>
      <div className={styles.lista}>
        {ultimos.map((t) => {
          const entrada = entraDinheiro(t);
          return (
            <button key={t.chave} type="button" className={styles.linha} onClick={() => abrir(t)}>
              <IconeLinha categoria={t.categoria} entrada={entrada} />
              <span className={styles.texto}>
                <span className={styles.nome}>{t.titulo}</span>
                <span className={styles.sub}>
                  {t.categoria ? `${t.categoria} · ` : ""}
                  {Number(t.data.slice(8, 10))} {MESES_CURTOS_PT[Number(t.data.slice(5, 7)) - 1]}
                </span>
              </span>
              <span
                className={`${styles.valor} ${entrada ? styles.valorEntrada : ""} ${classeDiscreta}`}
              >
                {entrada ? "+" : "−"}
                {CURRENCY_SYMBOLS[cfg.currency]} {formatCents(Math.abs(t.valor))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
