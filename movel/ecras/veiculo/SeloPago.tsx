import { View } from "react-native";
import { Check, Clock } from "lucide-react-native";
import { alvo, espaco, letra, raio, useTema, peso } from "../../tema";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";

/** O selo Pago ou A pagar de uma fixa. Sem `aoTocar` só mostra o estado (a fixa em débito
 *  automático paga sozinha). Com `aoTocar` (P8c) é o botão que marca ou desmarca como paga: 44 de
 *  alvo, o nome lido com a descrição e o estado, desligado enquanto grava. O ícone e o texto vão
 *  juntos para não depender só da cor. */
export default function SeloPago({
  paga,
  aoTocar,
  nomeLido,
  desativado = false,
}: {
  paga: boolean;
  aoTocar?: () => void;
  /** O nome acessível do botão: «{descrição} — pago» ou «— pendente» (o da web). */
  nomeLido?: string;
  desativado?: boolean;
}) {
  const tema = useTema();
  const cor = paga ? tema.verde : tema.amarelo;
  const Icone = paga ? Check : Clock;
  const selo = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.pequeno,
        paddingHorizontal: espaco.selo,
        paddingVertical: espaco.pequeno,
        borderRadius: raio.capsula,
        backgroundColor: paga ? tema.suaveVerde : tema.suaveAmarelo,
      }}
    >
      <Icone size={letra.rotulo} color={cor} strokeWidth={2.5} />
      <Texto style={{ fontSize: letra.micro, fontWeight: peso.forte, color: cor }}>
        {paga ? "Pago" : "A pagar"}
      </Texto>
    </View>
  );
  if (!aoTocar) return selo;
  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={nomeLido}
      accessibilityState={{ selected: paga, disabled: desativado }}
      disabled={desativado}
      onPress={aoTocar}
      style={{
        minHeight: alvo,
        minWidth: alvo,
        justifyContent: "center",
        alignItems: "center",
        opacity: desativado ? 0.5 : 1,
      }}
    >
      {selo}
    </Toque>
  );
}
