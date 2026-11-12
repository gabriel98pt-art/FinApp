// A lista de uma aba do Veículo: um cartão de vidro com as linhas, ou o estado vazio com as frases
// da web, ou o esqueleto enquanto a conta carrega. Desde a P8c, cada abastecimento, despesa e km é
// um `ItemComMenu` com Editar e Apagar (os dois handlers são obrigatórios, ver `ItemComMenu`); o
// leitor de ecrã diz o título, a linha de baixo e o valor (ou «valor oculto»). As fixas ainda só se
// leem (criar, editar e encerrar são da P8d), mas o selo Pago ou A pagar é um botão que marca e
// desmarca como paga, exceto na fixa em débito automático, onde só mostra o estado.
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import type { LinhaVeiculo, Vazio } from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { estiloVidro } from "../../componentes/base";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoLista } from "../../componentes/Esqueleto";
import ItemComMenu from "../../componentes/ItemComMenu";
import { espaco, useTema } from "../../tema";
import SeloPago from "./SeloPago";

/** O que o leitor de ecrã diz de uma linha. O selo só entra quando não é um botão (o botão diz o
 *  seu estado sozinho). */
export function rotuloDaLinha(l: LinhaVeiculo, comSelo = true): string {
  const selo = !comSelo || l.paga === undefined ? null : l.paga ? "pago" : "a pagar";
  return [l.nome, l.detalheLido, l.valorLido, selo].filter(Boolean).join(", ");
}

/** O nome do botão do selo (o da web): a descrição e o estado. */
export function nomeDoSelo(l: LinhaVeiculo): string {
  return `${l.nome} — ${l.paga ? "pago" : "pendente"}`;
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
      style={[estiloVidro(tema), { paddingHorizontal: espaco.lista, paddingVertical: 2 }]}
    >
      {linhas.map((l, i) =>
        l.tipo === "fixa" ? (
          <ItemComMenu
            key={l.id}
            somenteLeitura
            fio={i > 0}
            nome={l.nome}
            detalhe={l.detalhe}
            valor={l.valor}
            // Em débito automático o selo só se lê e vai no bloco lido; senão é um botão à parte.
            extraTocavel={!l.autoDebit}
            rotuloLido={rotuloDaLinha(l, l.autoDebit === true)}
            extra={
              l.paga === undefined ? undefined : l.autoDebit ? (
                <SeloPago paga={l.paga} />
              ) : (
                <SeloPago
                  paga={l.paga}
                  nomeLido={nomeDoSelo(l)}
                  desativado={!acoes.podeAlternar || acoes.alternarEmCurso}
                  aoTocar={() => acoes.aoAlternarPago(l)}
                />
              )
            }
          />
        ) : (
          <ItemComMenu
            key={l.id}
            fio={i > 0}
            nome={l.nome}
            detalhe={l.detalhe}
            valor={l.valor}
            rotuloLido={rotuloDaLinha(l)}
            aoEditar={() => acoes.aoEditar(l)}
            aoExcluir={() => acoes.aoApagar(l)}
          />
        ),
      )}
    </View>
  );
}
