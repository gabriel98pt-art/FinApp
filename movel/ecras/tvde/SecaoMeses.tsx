// Aba Meses do TVDE: dinheiro real por mês de pagamento (as semanas de teste contam), do mais antigo
// para o mais recente, com o mês do cabeçalho realçado. Só leitura.
import {
  NOTA_MESES,
  VAZIO_MESES,
  linhasDosMeses,
  type Formatadores,
} from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import type { DadosTvde, YearMonth } from "@partilhado/types";
import TabelaTvde from "./TabelaTvde";

export default function SecaoMeses({
  dados,
  formatadores,
  mesVisivel,
  carregado,
}: {
  dados: DadosTvde;
  formatadores: Formatadores;
  mesVisivel: YearMonth;
  carregado: boolean;
}) {
  return (
    <TabelaTvde
      testID="tvde-meses"
      linhas={linhasDosMeses(dados, formatadores, mesVisivel)}
      vazio={VAZIO_MESES}
      nota={NOTA_MESES}
      carregado={carregado}
    />
  );
}
