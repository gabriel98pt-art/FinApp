// As ações de uma parcela no detalhe (P5c): pagar o mês, pagar tudo, ajustar os valores, estornar,
// editar e apagar. É o menu da linha da web (`LinhaParcela`), com as mesmas condições (vêm de
// `acoesDaParcela`) e o estorno e o desfazer pagar tudo a mais. Um só botão primário: o pagamento que a parcela deixa
// fazer (o mês, ou tudo se a parcela é em débito direto); vermelho só para apagar. Quem usa fecha
// a folha primeiro e só então corre a ação (um alerta por cima de uma folha a sair falha no iOS).
// «Dividir no cartão» e «Desfazer divisão» vêm de `registo/divisaoParcela.ts` (só a nativa).
import { View } from "react-native";
import type { AcoesDaParcela } from "@partilhado/utils/cartoes-e-parcelas/acoesParcela";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../componentes/Botao";
import { espaco } from "../tema";

const nomeDoMes = (mes: string) => rotuloMes(mes).split(" ")[0];

export interface PedidosDaParcela {
  aoPagarMes: () => void;
  aoPagarTudo: () => void;
  aoAjustar: () => void;
  aoEstornar: () => void;
  aoDesfazerPagarTudo: () => void;
  aoEditar: () => void;
  aoApagar: () => void;
  aoDividir: () => void;
  aoDesfazerDivisao: () => void;
}

/** O que a parcela deixa fazer com a divisão no cartão: dividir o mês pago (na original) ou
 *  desfazer (na fatia sem meses pagos). */
export interface DivisaoDaParcela {
  dividir: boolean;
  desfazer: boolean;
}

export default function AcoesDaParcelaBotoes({
  acoes,
  divisao,
  pedidos,
}: {
  acoes: AcoesDaParcela;
  divisao: DivisaoDaParcela;
  pedidos: PedidosDaParcela;
}) {
  const largo = { alignSelf: "stretch" } as const;
  return (
    <View style={{ gap: espaco.medio }}>
      {acoes.pagarMes !== null && (
        <Botao variante="primario" style={largo} aoTocar={pedidos.aoPagarMes}>
          {`Pagar ${nomeDoMes(acoes.pagarMes)}`}
        </Botao>
      )}
      {acoes.pagarTudo !== null && (
        <Botao
          variante={acoes.pagarMes === null ? "primario" : "secundario"}
          style={largo}
          aoTocar={pedidos.aoPagarTudo}
        >
          Pagar tudo
        </Botao>
      )}
      {acoes.podeAjustar && (
        <Botao variante="neutro" style={largo} aoTocar={pedidos.aoAjustar}>
          Ajustar valores por mês
        </Botao>
      )}
      {acoes.estornar !== null && (
        <Botao variante="neutro" style={largo} aoTocar={pedidos.aoEstornar}>
          {`Estornar ${nomeDoMes(acoes.estornar)}`}
        </Botao>
      )}
      {divisao.dividir && (
        <Botao variante="neutro" style={largo} aoTocar={pedidos.aoDividir}>
          Dividir no cartão
        </Botao>
      )}
      {divisao.desfazer && (
        <Botao variante="neutro" style={largo} aoTocar={pedidos.aoDesfazerDivisao}>
          Desfazer divisão
        </Botao>
      )}
      {acoes.desfazerPagarTudo !== null && (
        <Botao variante="neutro" style={largo} aoTocar={pedidos.aoDesfazerPagarTudo}>
          Desfazer pagar tudo
        </Botao>
      )}
      <Botao variante="neutro" style={largo} aoTocar={pedidos.aoEditar}>
        Editar
      </Botao>
      <Botao variante="perigo" style={largo} aoTocar={pedidos.aoApagar}>
        Apagar
      </Botao>
    </View>
  );
}
