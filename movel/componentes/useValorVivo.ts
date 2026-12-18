import { useEffect, useRef, useState } from "react";
import { useReduzirMovimento } from "./base";
import { interpolarValorTexto } from "./valorVivo";

/** Duração da contagem de «números vivos» quando um valor muda (350–500 ms). */
export const DURACAO_VALOR_VIVO_MS = 400;

/** Anima suavemente a transição numérica de `texto` quando muda de valor (ex.: troca de mês,
 *  registo ou mudança de filtro). No primeiro desenho mostra o valor final direto; com modo
 *  discreto ou «Reduzir movimento» devolve `texto` sem contagem intermédia. */
export function useValorVivo(texto: string, discreto = false): string {
  const reduzir = useReduzirMovimento();
  const anteriorRef = useRef(texto);
  const [exibido, setExibido] = useState(texto);

  useEffect(() => {
    const de = anteriorRef.current;
    if (de === texto) return undefined;
    anteriorRef.current = texto;

    if (discreto || reduzir || typeof requestAnimationFrame !== "function") {
      return undefined;
    }

    let quadro = 0;
    const inicio = Date.now();
    const passo = () => {
      const t = Math.min(1, (Date.now() - inicio) / DURACAO_VALOR_VIVO_MS);
      setExibido(interpolarValorTexto(de, texto, t));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [texto, discreto, reduzir]);

  return discreto || reduzir ? texto : exibido;
}
