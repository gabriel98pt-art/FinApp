// «Pagar {mês}» de uma parcela (plano `docs/planos/dividir-prestacao-no-cartao.md`, passo 3): com a
// SeQura ou a Klarna cada prestação sai do cartão que se escolher, por isso pagar um mês pergunta
// com quê. Feita com base em `componentes/CartaoDoPagamento.tsx` (o mesmo seletor de cartões). Vem
// escolhido o cartão da compra. A folha só escolhe: quem a abre grava (`pagarMes`) depois de ela
// sair, com a parcela lida da conta nesse momento.
import { useState } from "react";
import { View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { Cents } from "@partilhado/types";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import Botao from "../componentes/Botao";
import PainelFlutuante from "../componentes/PainelFlutuante";
import Seletor from "../componentes/Seletor";
import Texto from "../componentes/Texto";
import { espaco, letra, useTema } from "../tema";

export interface PagamentoDoMes {
  /** O título da folha e do botão de quem a abre: «Pagar julho». */
  titulo: string;
  /** O que se paga: «Frigorífico · 1ª de 3». */
  descricao: string;
  valor: Cents;
  /** O cartão da compra; vazio sem cartão. */
  cartaoDaCompra: string;
}

export default function FolhaPagarMes({
  aberta,
  pagamento,
  aoVoltar,
  aoFechar,
  aoPagar,
  aoFicarFechada,
}: {
  aberta: boolean;
  pagamento: PagamentoDoMes | null;
  aoVoltar?: () => void;
  aoFechar: () => void;
  /** O cartão escolhido (vazio: sem cartão). Quem abre fecha a folha e grava depois. */
  aoPagar: (cartao: string) => void;
  aoFicarFechada?: () => void;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const [cartao, setCartao] = useState("");
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) setCartao(pagamento?.cartaoDaCompra ?? "");
  }

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoVoltar={aoVoltar}
      aoFechar={aoFechar}
      titulo={pagamento?.titulo ?? ""}
      aoFicarFechada={aoFicarFechada}
    >
      {pagamento && (
        <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
          <Texto literal style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            {`${pagamento.descricao} · ${formatMoney(pagamento.valor, cfg.currency)}`}
          </Texto>
          <Seletor
            rotulo="Pagar com"
            valor={cartao}
            opcoes={cfg.contasCartoes}
            aoMudar={setCartao}
            rotuloOpcao={(c) => rotuloContaComTipo(cfg, c)}
            // Sem cartão só quando a compra também não tem: com cartão, o vazio volta ao da compra.
            rotuloVazio={pagamento.cartaoDaCompra ? undefined : "Sem cartão"}
          />
          <Botao variante="primario" tamanho="grande" aoTocar={() => aoPagar(cartao)}>
            Pagar
          </Botao>
        </View>
      )}
    </PainelFlutuante>
  );
}
