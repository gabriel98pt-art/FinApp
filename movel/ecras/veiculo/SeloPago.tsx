import { Text, View } from "react-native";
import { Check, Clock } from "lucide-react-native";
import { espaco, letra, raio, useTema } from "../../tema";

/** O selo Pago ou A pagar de uma fixa. Só mostra o estado: não é tocável (a P8 só lê). O ícone e o
 *  texto vão juntos para não depender só da cor. */
export default function SeloPago({ paga }: { paga: boolean }) {
  const tema = useTema();
  const cor = paga ? tema.verde : tema.amarelo;
  const Icone = paga ? Check : Clock;
  return (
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
      <Text style={{ fontSize: letra.micro, fontWeight: "700", color: cor }}>
        {paga ? "Pago" : "A pagar"}
      </Text>
    </View>
  );
}
