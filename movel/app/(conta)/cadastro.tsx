import { SafeAreaView } from "react-native-safe-area-context";
import FundoMesh from "../../componentes/FundoMesh";
import EcraCadastro from "../../ecras/EcraCadastro";

/** O cadastro do perfil, uma vez depois da entrada (ver `ecras/EcraCadastro.tsx`). Sem barra de
 *  abas e sem gesto de voltar (`_layout.tsx`). Leva o seu mesh: a pilha é opaca por cima das abas. */
export default function Rota() {
  return (
    <>
      <FundoMesh />
      <SafeAreaView style={{ flex: 1 }}>
        <EcraCadastro />
      </SafeAreaView>
    </>
  );
}
