// O topo da app: o cabeçalho e os avisos de sincronização e da caixa de saída, flutuando por cima do
// conteúdo (que começa por baixo, ver `Pagina`). Em repouso é transparente; passados 12 px de
// rolagem ganha vidro e um fio fino, como na web.
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { espaco, useTema } from "../tema";
import { comOpacidade } from "./base";
import CabecalhoApp from "./CabecalhoApp";
import FaixaSync from "./FaixaSync";
import FundoVidro from "./FundoVidro";
import { useTopoStore } from "./topoEstado";

export default function TopoApp({
  rota,
  aoVoltar,
  irPara,
}: {
  rota: string;
  aoVoltar: () => void;
  irPara: (rota: string) => void;
}) {
  const tema = useTema();
  const rolado = useTopoStore((s) => s.rolado);
  const definirAltura = useTopoStore((s) => s.definirAltura);
  const definirRolado = useTopoStore((s) => s.definirRolado);
  // Cada ecrã começa no topo: o vidro volta a desligar ao trocar de ecrã.
  useEffect(() => definirRolado(false), [rota, definirRolado]);

  return (
    <View
      onLayout={(e) => definirAltura(e.nativeEvent.layout.height)}
      style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 }}
    >
      {rolado && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { overflow: "hidden", borderBottomWidth: 1, borderBottomColor: tema.separador },
          ]}
        >
          {/* 85% do fundo sobre o desfoque; sólido com «Reduzir transparência». */}
          <FundoVidro corVidro={comOpacidade(tema.fundo, 0.85)} corSolida={tema.fundo} />
        </View>
      )}
      <CabecalhoApp rota={rota} aoVoltar={aoVoltar} irPara={irPara} />
      <FaixaSync style={{ marginHorizontal: espaco.margem, marginBottom: espaco.medio }} />
    </View>
  );
}
