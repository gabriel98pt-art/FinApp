import type { ComponentRef, Ref } from "react";
import { TextInput, type StyleProp, type TextStyle } from "react-native";
import type { Cents } from "@partilhado/types";
import { formatCents } from "@partilhado/utils/dinheiro/money";
import { fontePorPeso, letra, useTema, alvo } from "../tema";
import { useAcessorioConcluir } from "./AcessorioConcluir";
import { valorAposEntrada } from "./entradaCampo";

/** Campo de dinheiro (porte de `src/components/CampoMoeda.tsx`). O valor é sempre CÊNTIMOS:
 *  cada dígito entra pela direita e empurra os outros ("1", "2", "3" dá 0,01, 0,12, 1,23) e o
 *  campo formata-se sozinho (1.234,56). A entrada vem do `onChangeText`, comparada com o texto
 *  mostrado (`valorAposEntrada`); colar interpreta o texto com `parseMoney`. */
export default function CampoMoeda({
  valor,
  aoMudar,
  placeholder = "0,00",
  disabled,
  aoSairDoCampo,
  zeroVisivel,
  estilo,
  escalaMaxima,
  ref,
  accessibilityLabel,
  testID,
}: {
  /** `null` = campo vazio (só onde ficar por preencher significa algo). */
  valor: Cents | null;
  aoMudar: (v: Cents | null) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Para quem grava ao sair do campo, em vez de num botão. */
  aoSairDoCampo?: () => void;
  /** Mostra sempre «0,00» em vez do placeholder; `null` continua a ser vazio. */
  zeroVisivel?: boolean;
  estilo?: StyleProp<TextStyle>;
  /** Teto da escala de letra do sistema (para o número grande de `CampoValorDestaque`). */
  escalaMaxima?: number;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const tema = useTema();
  const { propsCampo, acessorio } = useAcessorioConcluir();
  const vazio = valor === null;
  const mostrado = vazio && !zeroVisivel ? "" : formatCents(valor ?? 0);

  function aoTexto(texto: string) {
    const novo = valorAposEntrada(valor, mostrado, texto);
    if (novo !== undefined) aoMudar(novo);
  }

  return (
    <>
      <TextInput
        {...propsCampo}
        ref={ref}
        testID={testID}
        value={mostrado}
        onChangeText={aoTexto}
        // O cursor nunca fica no meio do número: os dígitos entram pela direita.
        selection={{ start: mostrado.length, end: mostrado.length }}
        // «number-pad»: o teclado não mostra a vírgula, que aqui não faz nada.
        keyboardType="number-pad"
        placeholder={placeholder}
        placeholderTextColor={tema.textoSuave}
        editable={!disabled}
        maxFontSizeMultiplier={escalaMaxima}
        onBlur={aoSairDoCampo}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !!disabled }}
        style={[
          {
            color: zeroVisivel && vazio ? tema.textoSuave : tema.texto,
            fontSize: letra.cabecalho,
            fontFamily: fontePorPeso(),
            minHeight: alvo,
          },
          estilo,
        ]}
      />
      {acessorio}
    </>
  );
}
