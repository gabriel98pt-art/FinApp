// A lista de uma aba do Veículo: um cartão de vidro com as linhas, ou o estado vazio com as frases
// da web, ou o esqueleto enquanto a conta carrega. Desde a P8c, cada abastecimento, despesa e km é
// um `ItemComMenu` com Editar e Apagar (os dois handlers são obrigatórios, ver `ItemComMenu`); o
// leitor de ecrã diz o título, a linha de baixo e o valor (ou «valor oculto»). Desde a P8d as fixas
// também (Editar e Apagar, que só as encerra), e o selo Pago ou A pagar, fora da área do menu, é um
// botão que marca e desmarca como paga, exceto na fixa em débito automático, onde só mostra o estado.
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import type { LinhaVeiculo, Vazio } from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { estiloVidro } from "../../componentes/base";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoLista } from "../../componentes/Esqueleto";
import ItemComMenu from "../../componentes/ItemComMenu";
import { espaco, useTema } from "../../tema";
import SeloPago from "./SeloPago";

/** O que o leitor de ecrã diz de uma linha: o título, a linha de baixo e o valor. O selo das fixas
 *  não entra: é um botão (diz o seu estado sozinho) ou, em débito automático, um texto à parte. */
export function rotuloDaLinha(l: LinhaVeiculo): string {
  return [l.nome, l.detalheLido, l.valorLido].filter(Boolean).join(", ");
}

/** O nome do botão do selo (o da web): a descrição e o estado. */
export function nomeDoSelo(l: LinhaVeiculo): string {
  return `${l.nome}: ${l.paga ? "pago" : "pendente"}`;
}

/** Ações das linhas. Sem elas a lista só se lê. */
export interface AcoesDaLista {
  aoEditar: (l: LinhaVeiculo) => void;
  aoApagar: (l: LinhaVeiculo) => void;
  /** Marcar ou desmarcar uma fixa como paga. */
  aoAlternarPago: (l: LinhaVeiculo) => void;
  /** O selo só se toca com a lista do veículo carregada e sem erro. */
  podeAlternar: boolean;
  /** Um pedido de marcar ou desmarcar a correr: o selo fica desligado. */
  alternarEmCurso: boolean;
}

export default function ListaVeiculo({
  linhas,
  vazio,
  Icone,
  carregado,
  acoes,
}: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  Icone: LucideIcon;
  carregado: boolean;
  acoes: AcoesDaLista;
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
      style={[
        estiloVidro(tema),
        { paddingHorizontal: espaco.margem, paddingVertical: espaco.fino },
      ]}
    >
      {linhas.map((l, i) => {
        // O selo Pago ou A pagar das fixas fica fora da área tocável da linha (o menu): é um botão
        // próprio que marca e desmarca como paga. Em débito automático só mostra o estado, que o
        // leitor de ecrã lê a seguir à linha, como na web.
        const extra =
          l.tipo !== "fixa" || l.paga === undefined ? undefined : l.autoDebit ? (
            <SeloPago paga={l.paga} />
          ) : (
            <SeloPago
              paga={l.paga}
              nomeLido={nomeDoSelo(l)}
              desativado={!acoes.podeAlternar || acoes.alternarEmCurso}
              aoTocar={() => acoes.aoAlternarPago(l)}
            />
          );
        return (
          <ItemComMenu
            key={l.id}
            fio={i > 0}
            edicaoDireta
            nome={l.nome}
            detalhe={l.detalhe}
            valor={l.valor}
            extra={extra}
            rotuloLido={rotuloDaLinha(l)}
            aoEditar={() => acoes.aoEditar(l)}
            aoExcluir={() => acoes.aoApagar(l)}
          />
        );
      })}
    </View>
  );
}
