import { useLocalSearchParams } from "expo-router";
import EcraDespesas, { type AbaExtrato } from "../../../ecras/EcraDespesas";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

const ABAS_VALIDAS = new Set<string>(["tudo", "despesas", "receitas", "fixas", "correntes"]);

export default function Rota() {
  // O «Ver em Despesas» do extrato passa `aba=fixas`; o Início passa `receitas` ou `despesas`.
  // `pedido` muda a cada toque, para a aba se repetir mesmo que a pessoa a tenha trocado entretanto.
  const { aba, pedido } = useLocalSearchParams<{ aba?: string; pedido?: string }>();
  const abaInicial = aba && ABAS_VALIDAS.has(aba) ? (aba as AbaExtrato | "correntes") : undefined;
  return <EcraDespesas recuo={useRecuoSobBarra()} abaInicial={abaInicial} pedidoDeAba={pedido} />;
}
