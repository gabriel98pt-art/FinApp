import Botao from "./Botao";
import { useRef, useState } from "react";
import { Check, ListFilter } from "lucide-react";
import CategoriaBolha from "./CategoriaBolha";
import FolhaAncorada from "./FolhaAncorada";
import { useRadiogroupTeclado } from "../hooks/useRadiogroupTeclado";
import type { IsoDate, YearMonth } from "../types";
import { diasDoMes } from "../utils/lancamentos/calculos";
import {
  FILTRO_DESPESA,
  FILTRO_RECEITA,
  FILTRO_TRANSFERENCIA,
} from "../utils/lancamentos/transacoes";
import styles from "./FiltroTransacoes.module.css";

/** Uma seção da folha: título + lista de opções de escolha única, "Todas"
 *  (valor "") sempre na frente pra limpar aquela seção. */
function Secao({
  titulo,
  opcoes,
  valor,
  aoMudar,
  comIcone,
  rotulo,
}: {
  titulo: string;
  opcoes: string[];
  valor: string;
  aoMudar: (v: string) => void;
  /** Categoria/tipo tem a bolha colorida da seção 4.6; conta não. */
  comIcone?: boolean;
  /** Quando o texto mostrado difere do valor filtrado — o caso da conta, cujas
   *  opções são ids estáveis e não os nomes que se veem. */
  rotulo?: (v: string) => string;
}) {
  const { ref, onKeyDown } = useRadiogroupTeclado<HTMLDivElement>();
  return (
    <div className={styles.secao}>
      <p className={styles.secaoTitulo}>{titulo}</p>
      <div
        className={styles.opcoes}
        role="radiogroup"
        aria-label={titulo}
        ref={ref}
        onKeyDown={onKeyDown}
      >
        <button
          type="button"
          role="radio"
          aria-checked={valor === ""}
          className={`${styles.opcao} ${valor === "" ? styles.ativa : ""}`}
          onClick={() => aoMudar("")}
        >
          <span>Todas</span>
          {valor === "" && <Check size={14} aria-hidden />}
        </button>
        {opcoes.map((o) => {
          const ativa = valor === o;
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={ativa}
              className={`${styles.opcao} ${ativa ? styles.ativa : ""}`}
              onClick={() => aoMudar(o)}
            >
              <span className={styles.opcaoNome}>
                {comIcone && <CategoriaBolha categoria={o} tamanho={20} />}
                {rotulo ? rotulo(o) : o}
              </span>
              {ativa && <Check size={14} aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Filtro de transações (item novo): período (dentro do mês exibido), categoria — Receita, Despesa (e cada
 *  categoria de despesa, que vem direto de `cfg.categoriasDespesa` e por isso
 *  acompanha sozinha qualquer categoria nova criada em Definições — e
 *  Transferência interna — mais conta/cartão, numa folha só. Cada seção é de
 *  escolha única; as duas se combinam por E lógico (ver `filtrarTransacoes`).
 *
 *  Veículo (carga/despesa do veículo) fica fora do filtro de categoria: desde
 *  o ajuste F do lote de 30/08 nem tem mais categoria escolhível — é sempre
 *  a categoria fixa "Veículo" (ver categoriaVisual.ts), que também não é
 *  uma entrada de `cfg.categoriasDespesa`. */
export default function FiltroTransacoes({
  categorias,
  contas,
  filtroCategoria,
  aoMudarCategoria,
  filtroConta,
  aoMudarConta,
  rotuloConta,
  mes,
  de,
  ate,
  aoMudarPeriodo,
}: {
  categorias: string[];
  contas: string[];
  filtroCategoria: string;
  aoMudarCategoria: (v: string) => void;
  filtroConta: string;
  aoMudarConta: (v: string) => void;
  /** O nome de hoje de cada conta. As opções são os ids, que é o que fica
   *  gravado no lançamento e o que o filtro compara. */
  rotuloConta?: (v: string) => string;
  /** O mês exibido: o período só se escolhe dentro dele. */
  mes: YearMonth;
  de: IsoDate | "";
  ate: IsoDate | "";
  aoMudarPeriodo: (de: IsoDate | "", ate: IsoDate | "") => void;
}) {
  const [aberta, setAberta] = useState(false);
  const gatilhoRef = useRef<HTMLButtonElement>(null);
  const ativos = (filtroCategoria ? 1 : 0) + (filtroConta ? 1 : 0) + (de || ate ? 1 : 0);
  const primeiro: IsoDate = `${mes}-01`;
  const ultimo: IsoDate = `${mes}-${String(diasDoMes(mes)).padStart(2, "0")}`;

  const opcoesCategoria = [FILTRO_RECEITA, FILTRO_DESPESA, FILTRO_TRANSFERENCIA, ...categorias];

  return (
    <>
      <Botao
        ref={gatilhoRef}
        variante="neutro"
        tamanho="pequeno"
        soIcone
        className={ativos > 0 ? styles.botaoAtivo : ""}
        onClick={() => setAberta(!aberta)}
        aria-expanded={aberta}
        aria-label={ativos > 0 ? `Filtrar transações — ${ativos} ativo(s)` : "Filtrar transações"}
        title="Filtrar"
      >
        <ListFilter size={18} aria-hidden />
        {ativos > 0 && <span className={styles.badge}>{ativos}</span>}
      </Botao>

      <FolhaAncorada
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Filtrar transações"
        ancoraRef={gatilhoRef}
      >
        {/* As duas seções lado a lado, cada uma a rolar por si. Empilhadas, a
            folha somava as duas listas (só a de categoria tem ~12 linhas de
            40px) e ficava mais alta do que o ecrã: era preciso rolar tudo
            antes de alcançar o pegador para a fechar. Em paralelo, as listas
            competem pela mesma altura em vez de a somarem, e o cabeçalho da
            folha (e o "Limpar filtros" embaixo) ficam sempre à vista. */}
        <div className={styles.colunas}>
          <Secao
            titulo="Categoria"
            opcoes={opcoesCategoria}
            valor={filtroCategoria}
            aoMudar={aoMudarCategoria}
            comIcone
          />
          <Secao
            titulo="Conta/cartão"
            opcoes={contas}
            valor={filtroConta}
            aoMudar={aoMudarConta}
            rotulo={rotuloConta}
          />
        </div>
        <div className={styles.periodo}>
          <p className={styles.secaoTitulo}>Período</p>
          <div className={styles.periodoCampos}>
            <label className={styles.periodoCampo}>
              De
              <input
                type="date"
                value={de}
                min={primeiro}
                max={ate || ultimo}
                onChange={(e) => aoMudarPeriodo(e.target.value as IsoDate | "", ate)}
              />
            </label>
            <label className={styles.periodoCampo}>
              Até
              <input
                type="date"
                value={ate}
                min={de || primeiro}
                max={ultimo}
                onChange={(e) => aoMudarPeriodo(de, e.target.value as IsoDate | "")}
              />
            </label>
          </div>
        </div>
        {ativos > 0 && (
          <Botao
            variante="fantasma"
            tamanho="pequeno"
            type="button"
            onClick={() => {
              aoMudarCategoria("");
              aoMudarConta("");
              aoMudarPeriodo("", "");
            }}
          >
            Limpar filtros
          </Botao>
        )}
      </FolhaAncorada>
    </>
  );
}
