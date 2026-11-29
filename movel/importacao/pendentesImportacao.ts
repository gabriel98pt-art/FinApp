// Os movimentos desmarcados numa importação que a pessoa quis guardar para rever depois.
// Ficam SÓ no telemóvel (MMKV), separados por conta: não são dados da conta, são um lembrete, e
// voltam de qualquer forma se se reimportar o mesmo extrato. Por isso não há nó no RTDB, nem
// mexida no `syncService`, no backup ou nas regras. Sair da conta limpa-os com os espelhos
// (`sessao/espelhos.ts`).
// shortcut: perdem-se se a app for apagada ou se se mudar de telemóvel; passar para a conta
// (`fin_v5`) se o Gabriel quiser que sobrevivam a isso.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { IsoDate, LinhaAnalisada, LinhaExtrato } from "@partilhado/types";
import { persistenciaAdiada } from "../substitutos/persistenciaAdiada.native";

export interface Pendente {
  data: IsoDate;
  /** A descrição como vinha no extrato. */
  descricao: string;
  /** Cêntimos com sinal (negativo = saída). */
  valor: number;
  guardadoEm: number;
}

/** As linhas desmarcadas que valem guardar: as prováveis duplicatas já estão registadas, e as dos
 *  carregamentos da Meu TVDE voltam ao reimportar o ficheiro (guardadas perdiam os kWh). */
export function desmarcadosParaGuardar(linhas: readonly LinhaAnalisada[]): LinhaAnalisada[] {
  return linhas.filter(
    (l) => l.acao === "skip" && l.decisao !== "duplicata_provavel" && !l.idExterno,
  );
}

const mesmo = (a: LinhaExtrato, b: LinhaExtrato) =>
  a.data === b.data && a.valor === b.valor && a.descricao === b.descricao;

/** Junta os novos aos atuais sem repetir (mesma data, valor e descrição). */
export function juntarPendentes(
  atuais: readonly Pendente[],
  novos: readonly Pendente[],
): Pendente[] {
  const juntos = [...atuais];
  for (const n of novos) if (!juntos.some((a) => mesmo(a, n))) juntos.push(n);
  return juntos;
}

/** Tira os pendentes tratados nesta importação: cada linha do rascunho leva no máximo UM pendente
 *  com a mesma data e valor (duas compras iguais no mesmo dia são duas). */
export function tirarTratados(
  atuais: readonly Pendente[],
  linhas: readonly LinhaExtrato[],
): Pendente[] {
  const resto = [...atuais];
  for (const l of linhas) {
    const i = resto.findIndex((p) => p.data === l.data && p.valor === l.valor);
    if (i >= 0) resto.splice(i, 1);
  }
  return resto;
}

interface EstadoPendentes {
  porConta: Record<string, Pendente[]>;
  /** Guarda as linhas (já filtradas por `desmarcadosParaGuardar`). */
  guardar: (uid: string, linhas: readonly LinhaExtrato[]) => void;
  /** Tira os pendentes que estas linhas do rascunho trataram. */
  tirar: (uid: string, linhas: readonly LinhaExtrato[]) => void;
  descartarTodos: (uid: string) => void;
}

export const usePendentesImportacao = create<EstadoPendentes>()(
  persist(
    (set) => {
      const mudar = (uid: string, f: (atuais: Pendente[]) => Pendente[]) =>
        set((s) => ({ porConta: { ...s.porConta, [uid]: f(s.porConta[uid] ?? []) } }));
      return {
        porConta: {},
        guardar: (uid, linhas) => {
          const agora = Date.now();
          const novos = linhas.map((l) => ({
            data: l.data,
            descricao: l.descricao,
            valor: l.valor,
            guardadoEm: agora,
          }));
          mudar(uid, (atuais) => juntarPendentes(atuais, novos));
        },
        tirar: (uid, linhas) => mudar(uid, (atuais) => tirarTratados(atuais, linhas)),
        descartarTodos: (uid) =>
          set((s) => {
            const resto = { ...s.porConta };
            delete resto[uid];
            return { porConta: resto };
          }),
      };
    },
    { name: "finapp-importacao-pendentes", version: 1, storage: persistenciaAdiada },
  ),
);

const NENHUM: Pendente[] = [];
/** Os pendentes da conta (sempre o mesmo array vazio sem nenhum, para o seletor não re-renderizar). */
export const pendentesDe = (s: EstadoPendentes, uid: string | undefined): Pendente[] =>
  (uid ? s.porConta[uid] : undefined) ?? NENHUM;
