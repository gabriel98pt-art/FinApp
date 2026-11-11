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
}: {
  rotulo?: string;
  valor: string;
  opcoes: string[];
  aoMudar: (valor: string) => void;
  /** Quando definido, a lista ganha uma opção que limpa a escolha (valor ""). */
  rotuloVazio?: string;
}) {
  return (
    <Seletor
      rotulo={rotulo}
      valor={valor}
      opcoes={opcoes}
      aoMudar={aoMudar}
      rotuloVazio={rotuloVazio}
      renderIcone={(c, tamanho) => <CategoriaBolha categoria={c} tamanho={tamanho} />}
      aviso="Nenhuma categoria ainda — crie em Definições."
    />
  );
}
