import { useSafeAreaInsets } from "react-native-safe-area-context";
import FundoMesh from "../../componentes/FundoMesh";
import { EcraCaixaDeSaida } from "../../ecras/EcraCaixaDeSaida";
import { espaco } from "../../tema";

export default function Rota() {
  const { bottom } = useSafeAreaInsets();
  // A barra de abas fica por baixo deste ecrã: o fim da página só tem a zona segura e a margem.
  // Fica por cima das abas (opaca, para elas não transparecerem), por isso leva o seu mesh.
  return (
    <>
      <FundoMesh />
      <EcraCaixaDeSaida recuo={bottom + espaco.margem} />
    </>
  );
}
