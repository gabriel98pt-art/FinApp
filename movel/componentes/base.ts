// Peças comuns dos componentes do RN: movimento reduzido, cor com opacidade e o vidro dos cartões.
import { useReducedMotion } from "react-native-reanimated";
import type { ViewStyle } from "react-native";
import { raio, type Tema } from "../tema";

/** Reduzir movimento do sistema: sem escalas nem deslizes, só fades. */
export const useReduzirMovimento = useReducedMotion;

/** Opacidade de um controlo desativado: o `Botao` e as linhas bloqueadas do cadastro. */
export const OPACIDADE_DESATIVADO = 0.5;

/** `#rrggbb` com opacidade 0 a 1 (`color-mix(in srgb, cor N%, transparent)` do CSS).
 *  Qualquer outro formato (rgba, nome) volta igual, sem opacidade. */
export function comOpacidade(cor: string, opacidade: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(cor);
  if (!m) return cor;
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16));
  return `rgba(${r}, ${g}, ${b}, ${opacidade})`;
}

/** O cartão de vidro (`vidro.module.css`): fundo translúcido, contorno claro, sombra e canto 22.
 *  Sem desfoque: abaixo de 768 px a web também não o usa. */
export function estiloVidro(tema: Tema): ViewStyle {
  return {
    backgroundColor: tema.vidro,
    borderWidth: 1,
    borderColor: tema.vidroContorno,
    borderRadius: raio.cartao,
    ...tema.sombraCartao,
  };
}

/** Algarismos de largura igual, para valores em coluna. */
export const numeros = { fontVariant: ["tabular-nums"] } as const;
