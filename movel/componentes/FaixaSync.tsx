import { Text, View } from "react-native";
import { CloudOff } from "lucide-react-native";
import { useEstadoSync, useSyncEstadoStore } from "../sessao/syncEstado";
import { espaco, letra, raio, useTema } from "../tema";
import Botao from "./Botao";
import { comOpacidade } from "./base";

/** Aviso de sincronização (porte de `layout/FaixaErroSync`): amarelo, nunca vermelho, e não
 *  bloqueia nada. Erro da subscrição pede «Tentar novamente»; sem ligação só avisa que os dados
 *  são os do último acesso (voltam a atualizar sozinhos com a rede). */
export default function FaixaSync() {
  const tema = useTema();
  const estado = useEstadoSync();
  const tentarNovamente = useSyncEstadoStore((s) => s.tentarNovamente);
  if (estado !== "erro" && estado !== "offline") return null;

  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: espaco.medio,
        paddingVertical: espaco.medio,
        paddingHorizontal: espaco.bloco,
        borderRadius: raio.pequeno,
        borderWidth: 1,
        borderColor: comOpacidade(tema.amarelo, 0.3),
        backgroundColor: comOpacidade(tema.amarelo, 0.14),
      }}
    >
      <CloudOff size={16} color={tema.amarelo} />
      <Text style={{ flex: 1, color: tema.texto, fontSize: letra.corpo, fontWeight: "600" }}>
        {estado === "erro"
          ? "Não foi possível sincronizar."
          : "Sem ligação. Os dados são os do último acesso."}
      </Text>
      {estado === "erro" && (
        <Botao variante="neutro" tamanho="pequeno" aoTocar={tentarNovamente}>
          Tentar novamente
        </Botao>
      )}
    </View>
  );
}
