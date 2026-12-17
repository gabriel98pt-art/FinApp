// A fila de pagamentos do Atalho (Apple Pay), lado JS (P12b, lote 1). A automação «Transação» do
// Atalhos chama uma ação em Swift (lote seguinte) que grava UM ficheiro JSON por compra em
// `PASTA_FILA_ATALHO`, dentro de `Documents` da própria app. Aqui lê-se essa pasta, valida-se cada
// pedido com `drenarFilaAtalho` (lógica partilhada) e grava-se pela caixa de saída.
//
// Ordem que não perde nada: (1) a despesa entra na caixa de saída (guardada em disco, síncrono) ou o
// pedido entra na lista «a rever» (MMKV, síncrono); (2) só DEPOIS se apaga o ficheiro. Se a app
// fechar entre (1) e (2), o ficheiro volta a ser lido: o id da despesa vem da compra (grava no mesmo
// caminho) e a lista «a rever» não repete o mesmo ficheiro (chave = nome do ficheiro).
import type {
  Cents,
  ConfigConta,
  DespesaCorrente,
  ExistenteParaDedup,
  Id,
  IsoDate,
} from "@partilhado/types";
import { drenarFilaAtalho, type PatchAtalho } from "@partilhado/utils/importacao/pagamentoAtalho";
import { sugerirCategoriaAtalho, type DespesaHistoricoAtalho } from "./categoriaDoAtalho";

/** Pasta (dentro de `Documents`) onde o Swift deixa os pedidos: `fila-atalho/<qualquer nome>.json`.
 *  Cada ficheiro é um objeto `{ valor, comerciante, cartao, data }`, tudo texto (ver P12a). */
export const PASTA_FILA_ATALHO = "fila-atalho";

/** Um ficheiro da fila; `ler` e `apagar` podem lançar (o disco falha). */
export interface FicheiroFila {
  nome: string;
  ler(): string;
  apagar(): void;
}

export interface ItemARever {
  /** O nome do ficheiro: é a chave (o mesmo ficheiro lido duas vezes não repete). */
  nome: string;
  motivo: string;
  resumo: string;
  /** O texto do ficheiro (cortado), para a pessoa poder resolver depois. */
  bruto: string;
  recebidoEm: number;
}

export interface ArmazemSimples {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
}

const MAX_BRUTO = 2000;
const chaveARever = (uid: string) => `finapp-atalho-a-rever:${uid}`;

const ehTexto = (v: unknown): v is string => typeof v === "string";

/** A lista «a rever» da conta. Dados do disco não são de confiança: o que não tiver a forma certa
 *  fica de fora. */
export function lerARever(armazem: ArmazemSimples, uid: string): ItemARever[] {
  const cru = armazem.getItem(chaveARever(uid));
  if (cru === null) return [];
  let analisado: unknown;
  try {
    analisado = JSON.parse(cru);
  } catch {
    // Ilegível: não se apaga (a próxima gravação é que a substitui); aparece vazia.
    return [];
  }
  if (!Array.isArray(analisado)) return [];
  return analisado.filter(
    (i): i is ItemARever =>
      i !== null &&
      typeof i === "object" &&
      ehTexto((i as ItemARever).nome) &&
      ehTexto((i as ItemARever).motivo) &&
      ehTexto((i as ItemARever).resumo) &&
      ehTexto((i as ItemARever).bruto) &&
      typeof (i as ItemARever).recebidoEm === "number",
  );
}

/** Junta itens à lista, sem repetir o mesmo ficheiro. Grava de imediato. */
export function juntarARever(armazem: ArmazemSimples, uid: string, novos: ItemARever[]): void {
  const lista = lerARever(armazem, uid);
  const nomes = new Set(lista.map((i) => i.nome));
  for (const n of novos) if (!nomes.has(n.nome)) lista.push(n);
  armazem.setItem(chaveARever(uid), JSON.stringify(lista));
}

/** Tira um item (quando a pessoa o resolve ou descarta; a UI é o lote 3). */
export function descartarARever(armazem: ArmazemSimples, uid: string, nome: string): void {
  const lista = lerARever(armazem, uid).filter((i) => i.nome !== nome);
  armazem.setItem(chaveARever(uid), JSON.stringify(lista));
}

export interface CompraGravadaAtalho {
  id: Id;
  descricao: string;
  valor: Cents;
  data: IsoDate;
  categoria: string;
  /** O registo completo acabado de gravar (serve de respaldo se a store ainda não ecoou sem rede). */
  dados: Omit<DespesaCorrente, "id">;
  /** `false` quando caiu em «Outros» por não haver histórico nem regra para o comerciante. */
  reconhecida: boolean;
}

export interface DepsFila {
  uid: string;
  ficheiros: FicheiroFila[];
  cfg: ConfigConta;
  existentes: ExistenteParaDedup[];
  /** Histórico de despesas da conta para sugerir a categoria habitual de cada comerciante. */
  despesasHistorico?: DespesaHistoricoAtalho[];
  /** Avisado por cada despesa gravada com sucesso (para toast ou pedido rápido de categoria). */
  aoGravar?(compra: CompraGravadaAtalho): void;
  /** Entra o pacote na caixa de saída (síncrono até ficar guardado); lança se for recusado. O envio
   *  ao servidor é problema da caixa, não daqui. */
  gravar(patch: PatchAtalho): void;
  armazem: ArmazemSimples;
  agora(): number;
  aoErro(e: unknown): void;
}

export interface ResumoFila {
  gravados: number;
  aRever: number;
  ignorados: number;
}

/** Esvazia a pasta uma vez. Nunca lança: o que falhar fica no ficheiro para a próxima leitura. */
export function drenarPastaAtalho(d: DepsFila): ResumoFila {
  const resumo: ResumoFila = { gravados: 0, aRever: 0, ignorados: 0 };
  const lidos: { f: FicheiroFila; texto: string }[] = [];
  for (const f of d.ficheiros) {
    try {
      lidos.push({ f, texto: f.ler() });
    } catch (e) {
      d.aoErro(e); // fica na pasta, lê-se na próxima
    }
  }
  const itens = lidos.map(({ texto }): unknown => {
    try {
      return JSON.parse(texto);
    } catch {
      return null; // «Pedido ilegível» vai para «a rever»
    }
  });
  const r = drenarFilaAtalho(itens, { cfg: d.cfg, existentes: d.existentes });

  const apagar = (f: FicheiroFila) => {
    try {
      f.apagar();
    } catch (e) {
      d.aoErro(e); // volta a ser lido: id igual, nada duplica
    }
  };
  const rever = (indice: number, motivo: string, resumoTexto: string) => {
    const { f, texto } = lidos[indice];
    try {
      juntarARever(d.armazem, d.uid, [
        {
          nome: f.nome,
          motivo,
          resumo: resumoTexto,
          bruto: texto.slice(0, MAX_BRUTO),
          recebidoEm: d.agora(),
        },
      ]);
    } catch (e) {
      d.aoErro(e);
      return; // sem a lista guardada, o ficheiro fica
    }
    resumo.aRever++;
    apagar(f);
  };

  for (const reg of r.registos) {
    const caminho = `despesasCorrentes/${reg.id}`;
    const base = reg.patch[caminho] as Omit<DespesaCorrente, "id"> | undefined;
    const sugestao = base
      ? sugerirCategoriaAtalho(base.descricao, d.cfg.categoriasDespesa, d.despesasHistorico)
      : null;
    const dados = base && sugestao ? { ...base, categoria: sugestao.categoria } : base;
    const patch = dados ? { [caminho]: dados } : reg.patch;
    try {
      d.gravar(patch);
    } catch (e) {
      d.aoErro(e);
      rever(reg.indice, "Não foi possível guardar este pagamento.", "Pedido recusado ao gravar");
      continue;
    }
    resumo.gravados++;
    apagar(lidos[reg.indice].f);
    if (dados && sugestao) {
      d.aoGravar?.({
        id: reg.id,
        descricao: dados.descricao,
        valor: dados.valor,
        data: dados.data,
        categoria: dados.categoria,
        dados,
        reconhecida: sugestao.reconhecida,
      });
    }
  }
  for (const a of r.aRever) rever(a.indice, a.motivo, a.resumo);
  for (const i of r.ignorados) {
    resumo.ignorados++;
    apagar(lidos[i.indice].f);
  }
  return resumo;
}
