import { createContext } from "react";

/** Cada folha nativa (`BottomSheet`) diz aos seletores e painéis abertos dentro dela onde contar-se
 *  e que precisam de subir acima da folha do sistema. Vive aqui (fora de `BottomSheet.tsx`) para os
 *  testes que substituem `BottomSheet` por um mock simples continuarem a ter o contexto válido. */
export const ContextoFolhaMae = createContext<((mais: number) => void) | null>(null);

// Quantas folhas nativas (`BottomSheet`) estão no ecrã agora, de qualquer parte da app (perfil, sino,
// mês, menus das linhas, registo...). Uma folha nativa não se apresenta sobre outra a meio no iOS (o
// ecrã pode ficar preso), por isso quem abre uma folha SEM o toque da pessoa (o link do registo)
// pergunta aqui primeiro. Não cobre os alertas de confirmação (`Alert`): ver `docs/movel.md`.
let abertas = 0;

/** Chamar ao montar uma folha; devolve o que a regista como fechada (usar como cleanup de um effect,
 *  que também corre se a folha for desmontada com a folha ainda aberta). */
export function registarFolhaAberta(): () => void {
  abertas += 1;
  return () => {
    abertas = Math.max(0, abertas - 1);
  };
}

export const haFolhaAberta = (): boolean => abertas > 0;
