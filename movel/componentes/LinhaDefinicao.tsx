import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { altura, espaco, letra, raio, useTema } from "../tema";
import { useLetraGrande } from "./useLetraGrande";

/** A linha de uma lista de Definições (porte de `SettingsRow`). Dois modos:
 *  - com `aoTocar`: linha tocável que leva a outro sítio (uma folha, outro ecrã), com o `valor`
 *    atual à direita e a seta; o nome acessível é «título, valor» (ou «título, descrição»);
 *  - com `controlo`: linha só de apresentação com um controlo à direita (um `Seletor` inline).
 *  `Icone` e `descricao` (uma segunda linha por baixo do título) são opcionais. O alvo nunca
 *  fica abaixo de 44 e a linha cresce com a letra grande. `desativado`: a linha continua à vista,
 *  apagada e sem tocar (uma opção de um módulo desligado). */
export default function LinhaDefinicao({
  titulo,
  valor,
  descricao,
  Icone,
  aoTocar,
  controlo,
  desativado = false,
}: {
  titulo: string;
  valor?: string;
  descricao?: string;
  Icone?: LucideIcon;
  aoTocar?: () => void;
  controlo?: ReactNode;
  desativado?: boolean;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  // Com letra muito grande o valor não cabe ao lado do título sem o partir a meio da palavra: passa
  // para baixo dele, alinhado à esquerda.
  const valorEmBaixo = letraGrande && !!valor;
  const miolo = (
    <>
      {Icone ? (
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: raio.pequeno,
            backgroundColor: tema.superficie2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icone size={17} strokeWidth={1.75} color={tema.textoSuave} />
        </View>
      ) : null}
      <View style={{ flex: 1, flexShrink: 1 }}>
        <Text style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: "500" }}>
          {titulo}
        </Text>
        {descricao ? (
          <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{descricao}</Text>
        ) : null}
        {valorEmBaixo ? (
          <Text style={{ color: tema.textoSuave, fontSize: letra.corpo, fontWeight: "600" }}>
            {valor}
          </Text>
        ) : null}
      </View>
      {valor && !valorEmBaixo ? (
        // Sem `numberOfLines`: com letra grande o valor («Híbrido») parte-se em duas linhas em vez
        // de ser cortado; o teto de largura deixa sempre espaço ao título.
        <Text
          style={{
            color: tema.textoSuave,
            fontSize: letra.corpo,
            fontWeight: "600",
            flexShrink: 1,
            maxWidth: "50%",
            textAlign: "right",
          }}
        >
          {valor}
        </Text>
      ) : null}
      {controlo}
      {aoTocar ? <ChevronRight size={15} strokeWidth={2} color={tema.textoSuave} /> : null}
    </>
  );
  const estilo = {
    minHeight: altura.linhaLista,
    flexDirection: "row",
    alignItems: "center",
    gap: espaco.bloco,
    paddingVertical: espaco.medio,
  } as const;

  if (!aoTocar) return <View style={estilo}>{miolo}</View>;
  const resto = valor ?? descricao;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={resto ? `${titulo}, ${resto}` : titulo}
      accessibilityState={{ disabled: desativado }}
      disabled={desativado}
      onPress={aoTocar}
      style={({ pressed }) => ({ ...estilo, opacity: desativado ? 0.5 : pressed ? 0.6 : 1 })}
    >
      {miolo}
    </Pressable>
  );
}
