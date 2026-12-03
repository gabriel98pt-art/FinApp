// A folha nativa substituída nos testes dos ecrãs: desenha o conteúdo quando aberta, com um botão
// «Fechar {título}», e chama `aoFicarFechada` quando passa a fechada (o sistema só o faz no iOS).
// Regista também que folhas estão abertas ao mesmo tempo (`instantaneos`), para provar que duas
// folhas nativas nunca se sobrepõem a meio.
// Uso: `jest.mock("../componentes/BottomSheet", () => ({ __esModule: true,
//   default: jest.requireActual("./folhaDeTeste").default }));`
import { useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";

const abertas = new Set<string>();
/** Cada vez que uma folha abre ou fecha, quais estão abertas nesse instante. */
export const instantaneos: string[][] = [];
export function esquecerFolhas() {
  abertas.clear();
  instantaneos.length = 0;
}

export default function FolhaDeTeste(props: {
  aberta: boolean;
  aoFechar: () => void;
  aoFicarFechada?: () => void;
  titulo: string;
  /** Seta de voltar, quando a folha a tem (passo dentro de um menu). */
  aoVoltar?: () => void;
  rotuloVoltar?: string;
  children: unknown;
}) {
  const estavaAberta = useRef(props.aberta);
  useEffect(() => {
    if (props.aberta) abertas.add(props.titulo);
    else abertas.delete(props.titulo);
    instantaneos.push([...abertas]);
    if (estavaAberta.current && !props.aberta) props.aoFicarFechada?.();
    estavaAberta.current = props.aberta;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.aberta]);
  return props.aberta ? (
    <View accessibilityLabel={`Folha ${props.titulo}`}>
      <Text accessibilityRole="header">{props.titulo}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Fechar ${props.titulo}`}
        onPress={props.aoFechar}
      />
      {props.aoVoltar ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.rotuloVoltar ?? "Voltar"}
          onPress={props.aoVoltar}
        />
      ) : null}
      {props.children as never}
    </View>
  ) : null;
}
