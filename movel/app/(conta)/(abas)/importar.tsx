import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import EcraImportar from "../../../ecras/EcraImportar";
import { useRecuoSobBarra } from "../../../componentes/BarraAbas";

export default function Rota() {
  // A aba fica montada quando se sai dela: quem lê um PDF tem de saber que já não está à frente.
  const [ativo, setAtivo] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setAtivo(true);
      return () => setAtivo(false);
    }, []),
  );
  return <EcraImportar recuo={useRecuoSobBarra()} ativo={ativo} />;
}
