import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EcraCaixaDeSaida } from "../../ecras/EcraCaixaDeSaida";
import { espaco } from "../../tema";

export default function Rota() {
  const { bottom } = useSafeAreaInsets();
  // A barra de abas fica por baixo deste ecrã: o fim da página só tem a zona segura e a margem.
  return <EcraCaixaDeSaida recuo={bottom + espaco.margem} />;
}
