// Planeamento: as três abas da web (Orçamento, Metas e Calendário). Desde a P7b o Orçamento e as
// Metas mostram-se; a P7c ligou a escrita do Orçamento (tetos e total) e a P7d a dos Fundos (registar,
// contribuir e apagar). Abre no Orçamento, como a web. O Calendário é a aba da P3.
import { useState } from "react";
import Pagina from "../componentes/Pagina";
import Segmentado from "../componentes/Segmentado";
import SecaoCalendario from "./SecaoCalendario";
import SecaoMetas from "./planeamento/SecaoMetas";
import SecaoOrcamento from "./planeamento/SecaoOrcamento";

export type AbaPlaneamento = "orcamento" | "metas" | "calendario";
type Aba = AbaPlaneamento;
const ABAS = [
  { valor: "orcamento", rotulo: "Orçamento" },
  { valor: "metas", rotulo: "Metas" },
  { valor: "calendario", rotulo: "Calendário" },
] as const;

export default function EcraPlaneamento({
  recuo = 0,
  abaInicial,
  pedidoDeAba,
}: {
  recuo?: number;
  /** A aba em que abrir (o Ver todos de A pagar este mês do Início abre no Calendário, como a web). */
  abaInicial?: Aba;
  /** Muda a cada pedido novo: com o ecrã já montado, repete a mesma aba. */
  pedidoDeAba?: string;
}) {
  const [aba, setAba] = useState<Aba>(abaInicial ?? "orcamento");
  // Um pedido novo de aba (ecrã já montado) muda a aba na hora ("ajustar durante o render").
  const [pedidoVisto, setPedidoVisto] = useState(pedidoDeAba);
  if (pedidoDeAba !== pedidoVisto) {
    setPedidoVisto(pedidoDeAba);
    if (abaInicial) setAba(abaInicial);
  }
  return (
    <Pagina titulo="Planear" style={{ paddingBottom: recuo }}>
      <Segmentado rotulo="Planear" opcoes={ABAS} valor={aba} aoMudar={setAba} />
      {aba === "orcamento" ? (
        <SecaoOrcamento />
      ) : aba === "metas" ? (
        <SecaoMetas />
      ) : (
        <SecaoCalendario />
      )}
    </Pagina>
  );
}
