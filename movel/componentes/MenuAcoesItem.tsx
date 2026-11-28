import { useRef } from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { espaco, letra, raio, useTema, peso, icones, alvo } from "../tema";
import BottomSheet from "./BottomSheet";
import Toque from "./Toque";
import Texto from "./Texto";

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
        {acoes.map((acao) => {
          const cor = acao.tom === "perigo" ? tema.vermelho : tema.texto;
          return (
            <Toque
              resposta="fundo"
              key={acao.rotulo}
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
          );
        })}
      </View>
    </BottomSheet>
  );
}
