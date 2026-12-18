// As ações rápidas de uma parcela no cartão flutuante de detalhe: faixa horizontal com botões
// circulares (ícone + rótulo curto em baixo). Um só botão primário quando há pagamento disponível;
// apagar usa fundo suave vermelho. Os textos completos ficam no `accessibilityLabel`.
import { View } from "react-native";
import {
  Check,
  CheckCheck,
  Pencil,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Undo2,
  type LucideIcon,
} from "lucide-react-native";
import type { AcoesDaParcela } from "@partilhado/utils/cartoes-e-parcelas/acoesParcela";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { comOpacidade } from "../componentes/base";
import Texto from "../componentes/Texto";
import Toque from "../componentes/Toque";
import { adaptarAoIdioma } from "../idioma/idioma";
import { alvo, espaco, icones, letra, peso, useTema } from "../tema";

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

interface ItemAcao {
  chave: string;
  rotulo: string;
  rotuloCurto?: string;
  Icone: LucideIcon;
  estilo: "primario" | "secundario" | "neutro" | "perigo";
  aoTocar: () => void;
}

function BotaoAcaoCircular({ item }: { item: ItemAcao }) {
  const tema = useTema();
  const cores = {
    primario: { fundo: tema.botao, icone: tema.sobreBotao, texto: tema.texto },
    secundario: {
      fundo: comOpacidade(tema.destaque, 0.14),
      icone: tema.destaqueTexto,
      texto: tema.texto,
    },
    neutro: { fundo: tema.superficie2, icone: tema.texto, texto: tema.texto },
    perigo: {
      fundo: comOpacidade(tema.vermelho, 0.12),
      icone: tema.vermelho,
      texto: tema.vermelho,
    },
  }[item.estilo];

  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={adaptarAoIdioma(item.rotulo)}
      onPress={item.aoTocar}
      style={{
        minWidth: alvo + espaco.margem,
        flexBasis: "22%",
        alignItems: "center",
        gap: espaco.pequeno,
        paddingVertical: espaco.fino,
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: alvo,
          height: alvo,
          borderRadius: alvo / 2,
          backgroundColor: cores.fundo,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <item.Icone size={icones.grande} color={cores.icone} />
      </View>
      <Texto
        numberOfLines={2}
        style={{
          color: cores.texto,
          fontSize: letra.micro,
          fontWeight: peso.medio,
          textAlign: "center",
        }}
      >
        {item.rotuloCurto ?? item.rotulo}
      </Texto>
    </Toque>
  );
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
  const itens: ItemAcao[] = [];
  if (acoes.pagarMes !== null) {
    itens.push({
      chave: "pagar-mes",
      rotulo: `Pagar ${nomeDoMes(acoes.pagarMes)}`,
      Icone: Check,
      estilo: "primario",
      aoTocar: pedidos.aoPagarMes,
    });
  }
  if (acoes.pagarTudo !== null) {
    itens.push({
      chave: "pagar-tudo",
      rotulo: "Pagar tudo",
      Icone: CheckCheck,
      estilo: acoes.pagarMes === null ? "primario" : "secundario",
      aoTocar: pedidos.aoPagarTudo,
    });
  }
  if (acoes.podeAjustar) {
    itens.push({
      chave: "ajustar",
      rotulo: "Ajustar valores por mês",
      rotuloCurto: "Ajustar",
      Icone: SlidersHorizontal,
      estilo: "neutro",
      aoTocar: pedidos.aoAjustar,
    });
  }
  if (acoes.estornar !== null) {
    itens.push({
      chave: "estornar",
      rotulo: `Estornar ${nomeDoMes(acoes.estornar)}`,
      Icone: RotateCcw,
      estilo: "neutro",
      aoTocar: pedidos.aoEstornar,
    });
  }
  if (divisao.dividir) {
    itens.push({
      chave: "dividir",
      rotulo: "Dividir no cartão",
      rotuloCurto: "Dividir",
      Icone: Scissors,
      estilo: "neutro",
      aoTocar: pedidos.aoDividir,
    });
  }
  if (divisao.desfazer) {
    itens.push({
      chave: "desfazer-divisao",
      rotulo: "Desfazer divisão",
      Icone: Undo2,
      estilo: "neutro",
      aoTocar: pedidos.aoDesfazerDivisao,
    });
  }
  if (acoes.desfazerPagarTudo !== null) {
    itens.push({
      chave: "desfazer-tudo",
      rotulo: "Desfazer pagar tudo",
      rotuloCurto: "Desfazer",
      Icone: Undo2,
      estilo: "neutro",
      aoTocar: pedidos.aoDesfazerPagarTudo,
    });
  }
  itens.push({
    chave: "editar",
    rotulo: "Editar",
    Icone: Pencil,
    estilo: "neutro",
    aoTocar: pedidos.aoEditar,
  });
  itens.push({
    chave: "apagar",
    rotulo: "Apagar",
    Icone: Trash2,
    estilo: "perigo",
    aoTocar: pedidos.aoApagar,
  });

  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-around",
        rowGap: espaco.bloco,
        columnGap: espaco.pequeno,
      }}
    >
      {itens.map((item) => (
        <BotaoAcaoCircular key={item.chave} item={item} />
      ))}
    </View>
  );
}
