// Aba Períodos do TVDE: dinheiro real por período de 4 semanas (as semanas de teste contam), do
// primeiro para o último. Só leitura.
import {
  VAZIO_PERIODOS,
  linhasDosPeriodos,
  type Formatadores,
} from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import type { DadosTvde } from "@partilhado/types";
import TabelaTvde from "./TabelaTvde";

export default function SecaoPeriodos({
  dados,
  formatadores,
  carregado,
}: {
  dados: DadosTvde;
  formatadores: Formatadores;
  carregado: boolean;
}) {
  return (
    <TabelaTvde
      testID="tvde-periodos"
      linhas={linhasDosPeriodos(dados, formatadores)}
      vazio={VAZIO_PERIODOS}
      carregado={carregado}
    />
  );
}
