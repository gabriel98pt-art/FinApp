import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistenciaAdiada } from "./persistenciaAdiada";
import type { ExistenteParaDedup, LinhaAnalisada } from "../types";

type AtualizadorLinhas =
  LinhaAnalisada[] | null | ((atual: LinhaAnalisada[] | null) => LinhaAnalisada[] | null);

interface ImportacaoState {
  /** Extrato colado/carregado, ainda por analisar — sobrevive à troca de aba
   *  como o resto deste rascunho. */
  texto: string;
  /** Linhas já analisadas, ainda por confirmar. `null` = nenhum extrato em
   *  andamento. */
  linhas: LinhaAnalisada[] | null;
  /** Timestamp de quando `linhas` foi confirmado com sucesso, ou `null` se
   *  ainda não foi (ou já foi limpo). Enquanto isto tem valor, a tela mostra
   *  "importado" em vez do formulário de revisão — as marcações continuam
   *  aqui, então se o usuário desfizer (↩) por engano ter confirmado, a
   *  revisão volta exatamente como estava, sem reanalisar o extrato do zero. */
  importadoEm: number | null;
  /** Quantos lançamentos a última confirmação gravou de facto — o número que
   *  a tela "importado" mostra. `linhas.length` contava também as puladas. */
  totalImportado: number | null;
  /** Posição da pilha de undo no momento da confirmação, para saber se um
   *  "Desfazer" já passou por cima dela. Fica aqui (e não num useState da
   *  página) para sobreviver a sair da aba Importar e voltar. Campo novo e
   *  opcional na persistência: um rascunho antigo sem ele cai no `null` do
   *  estado inicial, por isso não precisou de subir a `version`. */
  indiceAoImportar: number | null;
  /** Só a app nativa (P6c): os ids que a confirmação pediu (`push().key`), pela ordem em que foram
   *  pedidos. Com eles guardados o rascunho está «selado»: as linhas ficam só de leitura e um novo
   *  «Importar» volta a montar EXATAMENTE o mesmo pacote (os mesmos ids), por isso repetir nunca
   *  duplica. A web não os usa e fica sempre `null`. Campo novo e opcional na persistência (como
   *  `indiceAoImportar`): não subiu a `version`. */
  idsDaConfirmacao: string[] | null;
  /** Os registos já existentes que a confirmação selada manda apagar (a escolha da folha de
   *  duplicatas), para o mesmo pacote sair igual depois de fechar a app. Anda sempre com
   *  `idsDaConfirmacao`. */
  apagarDaConfirmacao: ExistenteParaDedup[] | null;
  /** Só a app nativa (P6d): as chaves do pacote da confirmação (relativas a `fin_v5`). O «Desfazer
   *  importação» só desfaz se a diferença para o ponto de desfazer estiver toda dentro delas: outra
   *  alteração entretanto (noutro aparelho) recusa-o. Anda com `idsDaConfirmacao`; campo opcional,
   *  sem subir a `version`. */
  caminhosDaConfirmacao: string[] | null;
  /** Só a app nativa (P6d): o ponto de desfazer desta importação já foi tirado. Repetir o «Importar»
   *  de um rascunho selado não tira outro (seriam dois passos de desfazer para uma importação). */
  snapshotTirado: boolean;
  setTexto: (texto: string) => void;
  setLinhas: (valor: AtualizadorLinhas) => void;
  setImportadoEm: (valor: number | null) => void;
  /** Sela o rascunho com os ids da confirmação, os existentes a apagar e as chaves do pacote (só a
   *  nativa). */
  selarConfirmacao: (
    ids: string[],
    apagar: ExistenteParaDedup[],
    caminhos?: string[] | null,
  ) => void;
  /** Regista que o ponto de desfazer desta importação já foi tirado. */
  marcarSnapshotTirado: () => void;
  /** Tira o selo (a gravação não chegou a sair). */
  tirarSelo: () => void;
  /** A importação foi desfeita: o selo sai e a revisão volta a ser editável, tudo num só `set`. */
  desfeita: () => void;
  /** Marca a confirmação: quando, quantos entraram e onde estava a pilha de
   *  undo. Os três andam sempre juntos. */
  marcarImportado: (totalImportado: number, indiceAoImportar: number) => void;
  /** Escape hatch: limpa o rascunho inteiro, mesmo que algo tenha ficado num
   *  estado estranho. Sem isto, um extrato mal analisado ficava preso na tela
   *  para sempre — persistido, sobrevivia até a um refresh da página. */
  resetar: () => void;
}

/** O rascunho sem selo: nenhuma confirmação pedida. */
const SEM_SELO = {
  idsDaConfirmacao: null,
  apagarDaConfirmacao: null,
  caminhosDaConfirmacao: null,
  snapshotTirado: false,
} as const;

/** Rascunho da importação de extrato (seção "Importar"), persistido no
 *  aparelho — nada aqui é dado gravado, é só o que o usuário ainda não
 *  confirmou. Antes vivia em `useState` dentro da página e desaparecia ao
 *  trocar de aba (o componente desmonta); agora atravessa a navegação e até
 *  um refresh, exatamente como o extrato ficou na tela antes de sair. */
export const useImportacaoStore = create<ImportacaoState>()(
  persist(
    (set) => ({
      texto: "",
      linhas: null,
      importadoEm: null,
      totalImportado: null,
      indiceAoImportar: null,
      idsDaConfirmacao: null,
      apagarDaConfirmacao: null,
      caminhosDaConfirmacao: null,
      snapshotTirado: false,
      setTexto: (texto) => set({ texto }),
      // Uma análise nova (um array) ou limpar (`null`) deita fora o selo; editar linhas (uma função
      // sobre as atuais) não lhe toca.
      setLinhas: (valor) =>
        set((s) => ({
          linhas: typeof valor === "function" ? valor(s.linhas) : valor,
          ...(typeof valor === "function" ? {} : SEM_SELO),
        })),
      selarConfirmacao: (idsDaConfirmacao, apagarDaConfirmacao, caminhos = null) =>
        set({ idsDaConfirmacao, apagarDaConfirmacao, caminhosDaConfirmacao: caminhos }),
      marcarSnapshotTirado: () => set({ snapshotTirado: true }),
      tirarSelo: () => set(SEM_SELO),
      desfeita: () =>
        set({ ...SEM_SELO, importadoEm: null, totalImportado: null, indiceAoImportar: null }),
      setImportadoEm: (importadoEm) =>
        set(
          importadoEm === null
            ? { importadoEm, totalImportado: null, indiceAoImportar: null }
            : { importadoEm },
        ),
      marcarImportado: (totalImportado, indiceAoImportar) =>
        set({ importadoEm: Date.now(), totalImportado, indiceAoImportar }),
      resetar: () =>
        set({
          texto: "",
          linhas: null,
          importadoEm: null,
          totalImportado: null,
          indiceAoImportar: null,
          ...SEM_SELO,
        }),
    }),
    { name: "finapp-importacao-rascunho", version: 1, storage: persistenciaAdiada },
  ),
);
