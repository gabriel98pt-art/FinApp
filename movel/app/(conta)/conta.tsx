import { useSafeAreaInsets } from "react-native-safe-area-context";
import FundoMesh from "../../componentes/FundoMesh";
import EcraConta from "../../ecras/EcraConta";
import { espaco } from "../../tema";

export default function Rota() {
  const { bottom } = useSafeAreaInsets();
  // Abre-se do cartão da conta nas Definições, por cima das abas (a barra fica por baixo): como as
  // Definições, opaca e com o seu mesh, e o fim da página só tem a zona segura e a margem.
  return (
    <>
      <FundoMesh />
      <EcraConta recuo={bottom + espaco.margem} />
    </>
  );
}
