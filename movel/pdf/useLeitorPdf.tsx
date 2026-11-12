// Lê um PDF numa WebView escondida com o pdf.js (ver `htmlLeitorPdf.ts`). A WebView SÓ existe
// enquanto há uma leitura: monta-se ao pedir e desmonta-se no fim (sucesso, erro, cancelamento,
// tempo esgotado ou processo morto), para um PDF pesado nunca deixar o processo da página vivo.
// A leitura seguinte volta a montar uma WebView nova. Ver `docs/movel.md`, «Leitura de PDF».
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ItemTexto } from "@partilhado/utils/importacao/extrairExtratoPdf";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import { ErroLeitorPdf } from "./erroLeitor";
import { criarHtmlLeitorPdf } from "./htmlLeitorPdf";
import { lerMensagem } from "./mensagemLeitor";
import { carregarCodigoPdfjs } from "./recursos";

/** Pedaço do PDF em base64 enviado de cada vez (~1 MB; múltiplo de 4, para descodificar sozinho). */
export const PEDACO_BASE64 = 1024 * 1024;
/** Se a página não avisar «pronto» neste tempo, o leitor não arrancou. */
export const MS_ARRANQUE = 20000;

export interface ProgressoPdf {
  pagina: number;
  total: number;
}

export interface LeitorPdf {
  /** A WebView escondida: tem de estar na árvore do ecrã que lê; só existe durante uma leitura. */
  vista: ReactElement | null;
  /** Lê um PDF (em base64) e devolve o texto de cada página, pronto para `linhasDoPdf`. Recusa com
   *  `ErroLeitorPdf` (ver `erroLeitor.ts`). */
  ler: (base64: string, aoProgresso?: (p: ProgressoPdf) => void) => Promise<ItemTexto[][]>;
  /** Cancela a leitura em curso (a promessa recusa com `cancelado`) e desmonta a WebView. */
  cancelar: () => void;
}

interface Leitura {
  id: number;
  base64: string;
  aoProgresso?: (p: ProgressoPdf) => void;
  fase: "a_arrancar" | "a_enviar" | "a_ler";
  resolver: (paginas: ItemTexto[][]) => void;
  recusar: (erro: Error) => void;
  tempoTotal: ReturnType<typeof setTimeout>;
  tempoArranque?: ReturnType<typeof setTimeout>;
}

/** Só base64 (com o enchimento no fim) entra no texto injetado na página: o ficheiro é lido pelo
 *  sistema, mas o que vai dentro de `"..."` nunca se confia por origem. */
export const RE_BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** Os bytes que o base64 descodifica (para a página reservar o `Uint8Array` de uma vez). */
export function bytesDoBase64(base64: string): number {
  const enchimento = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - enchimento;
}

/** Deixa o JavaScript respirar entre pedaços (e dá lugar a um cancelamento). */
const pausa = () => new Promise<void>((r) => setTimeout(r, 0));

export function useLeitorPdf(): LeitorPdf {
  const [montada, setMontada] = useState<{ id: number; html: string } | null>(null);
  const webview = useRef<WebView<object>>(null);
  const atual = useRef<Leitura | null>(null);
  const proximoId = useRef(1);
  // O HTML (com os ~1,7 MB do pdf.js) calcula-se uma vez por ecrã; uma falha não fica guardada.
  const htmlEmCache = useRef<Promise<string> | null>(null);
  const carregarHtml = useCallback(() => {
    htmlEmCache.current ??= carregarCodigoPdfjs()
      .then(criarHtmlLeitorPdf)
      .catch((e: unknown) => {
        htmlEmCache.current = null;
        throw e;
      });
    return htmlEmCache.current;
  }, []);

  /** Fecha a leitura: pára os relógios, desmonta a WebView e resolve ou recusa a promessa. */
  const terminar = useCallback((leitura: Leitura, resultado: ItemTexto[][] | ErroLeitorPdf) => {
    if (atual.current !== leitura) return;
    atual.current = null;
    clearTimeout(leitura.tempoTotal);
    clearTimeout(leitura.tempoArranque);
    setMontada(null);
    if (resultado instanceof Error) leitura.recusar(resultado);
    else leitura.resolver(resultado);
  }, []);

  const enviarPdf = useCallback(async (leitura: Leitura) => {
    const { id, base64 } = leitura;
    const injetar = (codigo: string) => webview.current?.injectJavaScript(`${codigo}; true;`);
    leitura.fase = "a_enviar";
    injetar(`window.iniciarPdf(${id}, ${bytesDoBase64(base64)})`);
    for (let i = 0; i < base64.length; i += PEDACO_BASE64) {
      if (atual.current !== leitura) return; // cancelada ou terminada entretanto
      injetar(`window.pedacoPdf(${id}, "${base64.slice(i, i + PEDACO_BASE64)}")`);
      await pausa();
    }
    if (atual.current !== leitura) return;
    leitura.fase = "a_ler";
    injetar(`window.lerPdf(${id})`);
  }, []);

  const aoReceber = useCallback(
    (evento: WebViewMessageEvent) => {
      const mensagem = lerMensagem(evento.nativeEvent.data);
      const leitura = atual.current;
      if (!mensagem || !leitura) return;
      if (mensagem.tipo === "pronto") {
        if (leitura.fase !== "a_arrancar") return;
        clearTimeout(leitura.tempoArranque);
        enviarPdf(leitura).catch(() => terminar(leitura, new ErroLeitorPdf("arranque")));
        return;
      }
      // id 0: o pdf.js não chegou a carregar dentro da página.
      if (mensagem.tipo === "erro" && mensagem.id === 0) {
        return terminar(leitura, new ErroLeitorPdf("arranque", mensagem.mensagem));
      }
      // Uma mensagem de uma leitura antiga ignora-se.
      if (mensagem.id !== leitura.id) return;
      if (mensagem.tipo === "progresso") {
        leitura.aoProgresso?.({ pagina: mensagem.pagina, total: mensagem.total });
      } else if (mensagem.tipo === "itens") {
        terminar(leitura, mensagem.paginas);
      } else if (mensagem.tipo === "erro") {
        terminar(leitura, new ErroLeitorPdf(mensagem.codigo ?? "invalido", mensagem.mensagem));
      }
    },
    [enviarPdf, terminar],
  );

  const ler = useCallback(
    (base64: string, aoProgresso?: (p: ProgressoPdf) => void) =>
      new Promise<ItemTexto[][]>((resolver, recusar) => {
        if (atual.current) {
          recusar(new ErroLeitorPdf("ocupado"));
          return;
        }
        if (!RE_BASE64.test(base64)) {
          recusar(new ErroLeitorPdf("entrada"));
          return;
        }
        const id = proximoId.current++;
        const leitura: Leitura = {
          id,
          base64,
          aoProgresso,
          fase: "a_arrancar",
          resolver,
          recusar,
          tempoTotal: setTimeout(
            () => terminar(leitura, new ErroLeitorPdf("tempo")),
            LIMITES_IMPORTACAO.msPdf,
          ),
        };
        atual.current = leitura;
        carregarHtml().then(
          (html) => {
            if (atual.current !== leitura) return;
            leitura.tempoArranque = setTimeout(
              () => terminar(leitura, new ErroLeitorPdf("arranque")),
              MS_ARRANQUE,
            );
            setMontada({ id, html });
          },
          (causa: unknown) =>
            terminar(
              leitura,
              new ErroLeitorPdf("arranque", causa instanceof Error ? causa.message : String(causa)),
            ),
        );
      }),
    [carregarHtml, terminar],
  );

  const cancelar = useCallback(() => {
    if (atual.current) terminar(atual.current, new ErroLeitorPdf("cancelado"));
  }, [terminar]);

  // Sair do ecrã (ou desmontar o hook) cancela a leitura em curso.
  useEffect(() => cancelar, [cancelar]);

  const processoMorto = useCallback(() => {
    if (atual.current) terminar(atual.current, new ErroLeitorPdf("processo"));
  }, [terminar]);

  const vista = montada ? (
    // `<object>`: o tipo da biblioteca (`P = undefined`) torna as props `never` em modo estrito.
    // Props neutras (servem o iOS e o Android): só a carga inicial `about:blank` é permitida, nada
    // sai da página (sem rede, sem ficheiros, sem janelas) e nada fica guardado.
    <WebView<object>
      key={montada.id}
      ref={webview}
      source={{ html: montada.html }}
      originWhitelist={["about:*"]}
      onShouldStartLoadWithRequest={(pedido) => pedido.url === "about:blank"}
      onMessage={aoReceber}
      onContentProcessDidTerminate={processoMorto}
      onRenderProcessGone={processoMorto}
      javaScriptEnabled
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      javaScriptCanOpenWindowsAutomatically={false}
      cacheEnabled={false}
      incognito
      // Escondida: nunca desenha nada, só calcula.
      style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
      pointerEvents="none"
      accessible={false}
    />
  ) : null;

  return { vista, ler, cancelar };
}
