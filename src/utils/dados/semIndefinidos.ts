/** RTDB rejeita `undefined` — remove chaves opcionais vazias antes de gravar.
 *  Só o nível de cima: os registos de dentro têm de passar por aqui um a um. */
export function semIndefinidos<T extends object>(dados: T): T {
  return Object.fromEntries(Object.entries(dados).filter(([, v]) => v !== undefined)) as T;
}
