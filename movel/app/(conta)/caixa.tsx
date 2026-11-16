import { useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EcraCaixaDeSaida } from "../../ecras/EcraCaixaDeSaida";
import { useTopoStore } from "../../componentes/topoEstado";
import { espaco } from "../../tema";

export default function Rota() {
  const { bottom } = useSafeAreaInsets();
  // Ao sair, o vidro do cabeçalho desliga: as Definições por baixo partilham o mesmo estado.
  useEffect(() => () => useTopoStore.getState().definirRolado(false), []);
  // A barra de abas fica por baixo deste ecrã: o fim da página só tem a zona segura e a margem.
  return <EcraCaixaDeSaida recuo={bottom + espaco.margem} />;
}
