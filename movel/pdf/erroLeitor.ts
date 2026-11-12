// Os motivos por que a leitura de um PDF pode falhar. O ecrã escolhe a frase pelo `codigo`
// (`ecras/textosImportacao.ts`); o texto que a página da WebView enviar nunca chega à pessoa nem
// ao registo de erros (pode trazer pedaços do PDF).

export type CodigoErroLeitor =
  /** O PDF está estragado ou não se consegue ler. */
  | "invalido"
  /** Mais páginas do que o limite. */
  | "paginas"
  /** Mais itens de texto do que o limite. */
  | "itens"
  /** Passou o tempo máximo. */
  | "tempo"
  /** O sistema matou o processo da WebView (memória). */
  | "processo"
  /** A página do leitor não arrancou. */
  | "arranque"
  /** A pessoa cancelou, ou saiu do ecrã. */
  | "cancelado"
  /** O base64 recebido tem caracteres que não são base64 (nunca se injeta na página). */
  | "entrada"
  /** Já há uma leitura a decorrer. */
  | "ocupado";

export class ErroLeitorPdf extends Error {
  readonly codigo: CodigoErroLeitor;
  constructor(codigo: CodigoErroLeitor, detalhe?: string) {
    super(detalhe ?? codigo);
    this.codigo = codigo;
    // O nome é o que vai para `erros_app`: diz o motivo e nada mais.
    this.name = `ErroLeitorPdf_${codigo}`;
  }
}
