import { useRef, useState } from "react";

/** Um só pedido de cada vez por formulário: um segundo toque antes de o primeiro acabar não pede
 *  outra vez (o botão fica a carregar). Devolve `undefined` se já havia um a correr. */
export function usePedidoUnico() {
  const ocupado = useRef(false);
  const [emCurso, setEmCurso] = useState(false);

  async function correr<T>(pedido: () => Promise<T>): Promise<T | undefined> {
    if (ocupado.current) return undefined;
    ocupado.current = true;
    setEmCurso(true);
    try {
      return await pedido();
    } finally {
      ocupado.current = false;
      setEmCurso(false);
    }
  }

  return { emCurso, correr };
}
