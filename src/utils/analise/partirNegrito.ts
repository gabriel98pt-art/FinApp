// Lê uma resposta do Copiloto («HTML» só com `<b>`) e devolve texto e negrito, sem nunca usar HTML.
// A app nativa desenha cada segmento num `Text`; a web continua a pôr a mesma string no `innerHTML`.
//
// Só reconhece `<b>` e `</b>` (minúsculas, sem atributos). Tudo o resto fica texto literal: outra
// etiqueta, uma entidade desconhecida. `<b>` sem fecho dá negrito até ao fim; `<b>` dentro de `<b>`
// achata-se (conta a profundidade, como o navegador); um `</b>` a mais ignora-se, como o navegador.
// As entidades que `escaparHtml` produz descodificam-se por esta ordem: `&lt; &gt; &quot;` e, por
// ÚLTIMO, `&amp;` (assim `&amp;lt;` fica `&lt;` e não `<`).

export interface SegmentoTexto {
  texto: string;
  negrito: boolean;
}

function descodificar(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

export function partirNegrito(s: string): SegmentoTexto[] {
  const segmentos: SegmentoTexto[] = [];
  let profundidade = 0;
  for (const parte of s.split(/(<\/?b>)/)) {
    if (parte === "<b>") profundidade += 1;
    else if (parte === "</b>") profundidade = Math.max(0, profundidade - 1);
    else if (parte !== "") {
      const texto = descodificar(parte);
      const negrito = profundidade > 0;
      const ultimo = segmentos[segmentos.length - 1];
      // Junta vizinhos com o mesmo estilo: o resultado não depende de onde estavam as etiquetas
      // ignoradas.
      if (ultimo && ultimo.negrito === negrito) ultimo.texto += texto;
      else segmentos.push({ texto, negrito });
    }
  }
  return segmentos;
}

/** O texto da resposta sem negrito, para o leitor de ecrã. */
export const textoSimples = (segmentos: readonly SegmentoTexto[]): string =>
  segmentos.map((x) => x.texto).join("");
