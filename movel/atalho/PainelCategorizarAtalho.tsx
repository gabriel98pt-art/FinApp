// Painel rápido que surge quando uma compra do Apple Wallet entra sem categoria reconhecida:
// mostra o comerciante, o valor e a grelha de categorias para classificar num só toque (ensinando a
// app para a próxima vez). Tocar fora ou fechar deixa a compra gravada em «Outros».
import { useState } from "react";
import { Text, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { numeros } from "../componentes/base";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import PainelFlutuante from "../componentes/PainelFlutuante";
import { GrelhaCategorias } from "../componentes/SeletorCategoria";
import Texto from "../componentes/Texto";
import { mudarCategoriaDespesa } from "../registo/acoesLancamento";
import { espaco, letra, peso, useTema } from "../tema";
import { useCategorizarAtalhoStore } from "./categorizarAtalhoStore";
import type { CompraGravadaAtalho } from "./filaAtalho";

export default function PainelCategorizarAtalho() {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const fila = useCategorizarAtalhoStore((s) => s.fila);
  const concluir = useCategorizarAtalhoStore((s) => s.concluir);
  const limpar = useCategorizarAtalhoStore((s) => s.limpar);

  const atual = fila[0] ?? null;
  // Mantém a última compra visível durante os 150 ms da animação de saída do painel.
  const [ultima, setUltima] = useState<CompraGravadaAtalho | null>(atual);
  if (atual && atual.id !== ultima?.id) setUltima(atual);

  const mostrada = atual ?? ultima;
  const valorTexto = mostrada
    ? cfg.modoDiscreto
      ? VALOR_DISCRETO
      : formatMoney(mostrada.valor, cfg.currency)
    : "";

  return (
    <PainelFlutuante
      aberta={atual !== null}
      aoFechar={limpar}
      titulo="Categorizar compra"
      tituloFixo
    >
      {mostrada && (
        <View style={{ gap: espaco.bloco }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: espaco.bloco,
            }}
          >
            <View style={{ flex: 1, gap: espaco.fino }}>
              <Texto
                literal
                numberOfLines={2}
                style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
              >
                {mostrada.descricao}
              </Texto>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                {fila.length > 1
                  ? `Apple Wallet · ${fila.length} por categorizar`
                  : "Apple Wallet · toque numa categoria"}
              </Texto>
            </View>
            <Text
              style={{
                color: tema.texto,
                fontSize: letra.titulo,
                fontWeight: peso.forte,
                ...numeros,
              }}
            >
              {valorTexto}
            </Text>
          </View>
          <GrelhaCategorias
            valor={mostrada.categoria}
            opcoes={cfg.categoriasDespesa}
            aoEscolher={(nova) => {
              concluir(mostrada.id);
              void mudarCategoriaDespesa(mostrada.id, nova, {
                id: mostrada.id,
                ...mostrada.dados,
              });
            }}
          />
        </View>
      )}
    </PainelFlutuante>
  );
}
