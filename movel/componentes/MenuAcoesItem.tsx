import { Fragment, useEffect, useRef } from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { espaco, letra, raio, useTema, peso, icones, alvo } from "../tema";
import BottomSheet from "./BottomSheet";
import Toque from "./Toque";
import Texto from "./Texto";
import { vibrarLeve } from "./vibrar";

export interface AcaoItem {
  rotulo: string;
  Icone: LucideIcon;
  aoTocar: () => void;
  /** Ação destrutiva (Apagar, Remover): o vermelho do app, que é só para isto. */
  tom?: "perigo";
}

/** Menu único de ações por item de lista (porte de `src/components/MenuAcoesItem.tsx`): Editar,
 *  Marcar como pago, Apagar… a lista varia por tipo, quem chama decide. É uma folha com uma linha
 *  de 44 por ação. A ação corre só depois de a folha sair de vez: abrir logo um alerta de
 *  confirmação (Apagar) por cima da folha que ainda está a fechar falha no iOS. */
export default function MenuAcoesItem({
  aberta,
  aoFechar,
  titulo,
  acoes,
}: {
  aberta: boolean;
  aoFechar: () => void;
  /** Nome do menu: normalmente a descrição do item. */
  titulo: string;
  acoes: AcaoItem[];
}) {
  const tema = useTema();
  const pendente = useRef<(() => void) | null>(null);

  // Um toque leve confirma que o menu abriu (só ao abrir, não ao fechar).
  useEffect(() => {
    if (aberta) vibrarLeve();
  }, [aberta]);

  function escolher(acao: AcaoItem) {
    pendente.current = acao.aoTocar;
    aoFechar();
  }

  function aoFicarFechada() {
    const acao = pendente.current;
    pendente.current = null;
    acao?.();
  }

  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={titulo}
      aoFicarFechada={aoFicarFechada}
    >
      <View style={{ gap: espaco.fino, paddingBottom: espaco.medio }}>
        {acoes.map((acao, i) => {
          const perigo = acao.tom === "perigo";
          const cor = perigo ? tema.vermelho : tema.texto;
          // Um fio fino separa a ação destrutiva das outras (só antes da primeira, e nunca no topo).
          const separar = perigo && i > 0 && acoes[i - 1]?.tom !== "perigo";
          return (
            <Fragment key={acao.rotulo}>
              {separar && (
                <View
                  testID="separador-perigo"
                  style={{
                    height: 1,
                    marginVertical: espaco.pequeno,
                    backgroundColor: tema.separador,
                  }}
                />
              )}
              <Toque
                resposta="fundo"
                accessibilityRole="button"
                onPress={() => escolher(acao)}
                style={{
                  minHeight: alvo,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: espaco.bloco,
                  paddingHorizontal: espaco.bloco,
                  borderRadius: raio.pequeno,
                }}
              >
                <acao.Icone size={icones.medio} color={cor} />
                <Texto style={{ color: cor, fontSize: letra.corpo, fontWeight: peso.medio }}>
                  {acao.rotulo}
                </Texto>
              </Toque>
            </Fragment>
          );
        })}
      </View>
    </BottomSheet>
  );
}
