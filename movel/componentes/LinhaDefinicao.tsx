import type { ReactNode } from "react";
import { View } from "react-native";
import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { altura, espaco, letra, raio, useTema, peso, icones } from "../tema";
import { useIdioma } from "../idioma/idioma";
import Texto from "./Texto";
import { useLetraGrande } from "./useLetraGrande";
import Toque from "./Toque";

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
  const { adaptar } = useIdioma();
  const letraGrande = useLetraGrande();
  // Com letra muito grande o valor não cabe ao lado do título sem o partir a meio da palavra: passa
  // para baixo dele, alinhado à esquerda.
  const valorEmBaixo = letraGrande && !!valor;
  const miolo = (
    <>
      {Icone ? (
        <View
          style={{
            width: icones.quadrado,
            height: icones.quadrado,
            borderRadius: raio.pequeno,
            backgroundColor: tema.superficie2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icone size={icones.medio} color={tema.textoSuave} />
        </View>
      ) : null}
      <View style={{ flex: 1, flexShrink: 1, gap: espaco.fino }}>
        <Texto style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}>
          {titulo}
        </Texto>
        {descricao ? (
          <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{descricao}</Texto>
        ) : null}
        {valorEmBaixo ? (
          <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo, fontWeight: peso.medio }}>
            {valor}
          </Texto>
        ) : null}
      </View>
      {valor && !valorEmBaixo ? (
        // Sem `numberOfLines`: com letra grande o valor («Híbrido») parte-se em duas linhas em vez
        // de ser cortado; o teto de largura deixa sempre espaço ao título.
        <Texto
          style={{
            color: tema.textoSuave,
            fontSize: letra.corpo,
            fontWeight: peso.medio,
            flexShrink: 1,
            maxWidth: "50%",
            textAlign: "right",
          }}
        >
          {valor}
        </Texto>
      ) : null}
      {controlo}
      {aoTocar ? <ChevronRight size={icones.pequeno} color={tema.textoSuave} /> : null}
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
    <Toque
      resposta="fundo"
      accessibilityRole="button"
      accessibilityLabel={adaptar(resto ? `${titulo}, ${resto}` : titulo)}
      accessibilityState={{ disabled: desativado }}
      disabled={desativado}
      onPress={aoTocar}
      style={{ ...estilo, opacity: desativado ? 0.5 : 1 }}
    >
      {miolo}
    </Toque>
  );
}
