import CategoriaBolha from "./CategoriaBolha";
import Seletor from "./Seletor";

/** Seletor de categoria (porte de `src/components/SeletorCategoria.tsx`): o `Seletor` com o
 *  círculo colorido e o ícone à frente de cada nome. Serve para qualquer lista de nomes
 *  (categorias de despesa, do veículo e fontes de receita): a aparência vem da configuração. */
export default function SeletorCategoria({
  rotulo = "Categoria",
  valor,
  opcoes,
  aoMudar,
  rotuloVazio,
  aviso = "Nenhuma categoria ainda. Crie em Definições.",
}: {
  rotulo?: string;
  valor: string;
  opcoes: string[];
  aoMudar: (valor: string) => void;
  /** Quando definido, a lista ganha uma opção que limpa a escolha (valor ""). */
  rotuloVazio?: string;
  /** O que a lista diz quando está vazia (as fontes de receita não são «categorias»). */
  aviso?: string;
}) {
  return (
    <Seletor
      rotulo={rotulo}
      valor={valor}
      opcoes={opcoes}
      aoMudar={aoMudar}
      rotuloVazio={rotuloVazio}
      colunas={2}
      renderIcone={(c, tamanho) => <CategoriaBolha categoria={c} tamanho={tamanho} />}
      aviso={aviso}
    />
  );
}
