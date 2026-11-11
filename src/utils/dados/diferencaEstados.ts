// Desfazer e refazer na app nativa passam pela caixa de saída (`outbox.ts`) e podem ser
// reenviados horas depois. Reescrever domínios inteiros nessa altura apagaria o que outro
// aparelho tenha gravado entretanto; por isso o desfazer envia só as folhas que mudaram, como
// qualquer edição normal. Cada valor é absoluto, logo reenviar dá sempre o mesmo resultado.

/** Caminhos relativos à raiz da conta; `null` apaga. */
export type MapaDeCaminhos = Record<string, unknown>;

const ehObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** O RTDB não distingue «sem valor», `null`, `{}` e `[]`: todos são «não existe». */
const vazio = (v: unknown): boolean =>
  v === undefined ||
  v === null ||
  (Array.isArray(v) && v.length === 0) ||
  (ehObjeto(v) && Object.keys(v).length === 0);

function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => iguais(x, b[i]));
  if (ehObjeto(a) && ehObjeto(b)) {
    const chaves = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...chaves].every((k) => iguais(a[k], b[k]));
  }
  return false;
}

/** O que gravar para a árvore `atual` passar a ser `alvo`: um caminho por folha que mudou.
 *  Objetos comparam-se chave a chave; listas e valores simples contam como uma folha.
 *  No nível de cima manda o `alvo`: um domínio que ele não traz não se toca (como o `update` por
 *  domínios da web, que deixa intocado o que não vem na árvore). */
export function diferencaDeEstados(
  atual: Record<string, unknown>,
  alvo: Record<string, unknown>,
): MapaDeCaminhos {
  const patch: MapaDeCaminhos = {};
  const visitar = (caminho: string, a: unknown, b: unknown) => {
    if (vazio(a) && vazio(b)) return;
    if (ehObjeto(a) && ehObjeto(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        visitar(`${caminho}/${k}`, a[k], b[k]);
      }
      return;
    }
    if (!iguais(a, b)) patch[caminho.slice(1)] = vazio(b) ? null : b;
  };
  for (const dominio of Object.keys(alvo)) visitar(`/${dominio}`, atual[dominio], alvo[dominio]);
  return patch;
}
