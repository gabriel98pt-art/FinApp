import { useSafeAreaInsets } from "react-native-safe-area-context";
import FundoMesh from "../../componentes/FundoMesh";
import EcraDefinicoes from "../../ecras/EcraDefinicoes";
import { espaco } from "../../tema";

export default function Rota() {
  const { bottom } = useSafeAreaInsets();
  // Abre-se pelo avatar, por cima das abas (a barra fica por baixo): como a Caixa, opaca e com o
  // seu mesh, e o fim da página só tem a zona segura e a margem.
  return (
    <>
      <FundoMesh />
      <EcraDefinicoes recuo={bottom + espaco.margem} />
    </>
  );
}
