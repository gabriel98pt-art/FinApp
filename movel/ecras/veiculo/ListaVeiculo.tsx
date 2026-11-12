// A lista de uma aba do Veículo (P8a, só leitura): um cartão de vidro com as linhas, ou o estado
// vazio com as frases da web, ou o esqueleto enquanto a conta carrega. Cada linha é um
// `ItemComMenu` em modo só leitura (sem toque, sem menu): o leitor de ecrã diz o título, a linha de
// baixo, o valor (ou «valor oculto») e, nas fixas, se está paga.
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import type { LinhaVeiculo, Vazio } from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { estiloVidro } from "../../componentes/base";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoLista } from "../../componentes/Esqueleto";
import ItemComMenu from "../../componentes/ItemComMenu";
import { espaco, useTema } from "../../tema";
import SeloPago from "./SeloPago";

/** O que o leitor de ecrã diz de uma linha. */
export function rotuloDaLinha(l: LinhaVeiculo): string {
  const selo = l.paga === undefined ? null : l.paga ? "pago" : "a pagar";
  return [l.nome, l.detalheLido, l.valorLido, selo].filter(Boolean).join(", ");
}

export default function ListaVeiculo({
  linhas,
  vazio,
  Icone,
  carregado,
}: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  Icone: LucideIcon;
  carregado: boolean;
}) {
  const tema = useTema();
  if (linhas.length === 0) {
    // Antes de a conta chegar não se diz «vazio»: afirmaria algo sobre dados que ainda não vieram.
    return carregado ? (
      <EstadoVazio Icone={Icone} mensagem={vazio.mensagem} sub={vazio.sub} />
    ) : (
      <EsqueletoLista />
    );
  }
  return (
    <View
      testID="lista-veiculo"
      style={[estiloVidro(tema), { paddingHorizontal: espaco.lista, paddingVertical: 2 }]}
    >
      {linhas.map((l, i) => (
        <ItemComMenu
          key={l.id}
          somenteLeitura
          fio={i > 0}
          nome={l.nome}
          detalhe={l.detalhe}
          valor={l.valor}
          rotuloLido={rotuloDaLinha(l)}
          extra={l.paga === undefined ? undefined : <SeloPago paga={l.paga} />}
        />
      ))}
    </View>
  );
}
