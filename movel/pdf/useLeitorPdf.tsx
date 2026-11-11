import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ItemTexto } from "@partilhado/utils/importacao/extrairExtratoPdf";
import { criarHtmlLeitorPdf } from "./htmlLeitorPdf";
import { lerMensagem } from "./mensagemLeitor";
import { carregarCodigoPdfjs } from "./recursos";

interface Pedido {
  resolver: (paginas: ItemTexto[][]) => void;
  recusar: (erro: Error) => void;
}

export interface LeitorPdf {
  /** A WebView escondida: tem de estar montada no ecrã que lê. */
  vista: ReactElement | null;
  /** Lê um PDF (em base64) e devolve o texto de cada página, pronto para os leitores por banco. */
  ler: (base64: string) => Promise<ItemTexto[][]>;
  /** Texto do erro se o pdf.js não chegou a carregar. */
  erro: string | null;
}

type Fase =
  | { tipo: "a_carregar"; esperas: { resolver: () => void; recusar: (e: Error) => void }[] }
  | { tipo: "pronto" }
  | { tipo: "erro"; erro: Error };

export function useLeitorPdf(): LeitorPdf {
  const [html, setHtml] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const webview = useRef<WebView<object>>(null);
  const pedidos = useRef(new Map<number, Pedido>());
  const proximoId = useRef(1);
  const fase = useRef<Fase>({ tipo: "a_carregar", esperas: [] });

  const concluirFase = useCallback((nova: { tipo: "pronto" } | { tipo: "erro"; erro: Error }) => {
    const antes = fase.current;
    if (antes.tipo !== "a_carregar") return;
    fase.current = nova;
    for (const espera of antes.esperas) {
      if (nova.tipo === "pronto") espera.resolver();
      else espera.recusar(nova.erro);
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    carregarCodigoPdfjs().then(
      (codigo) => {
        if (ativo) setHtml(criarHtmlLeitorPdf(codigo));
      },
      (causa: unknown) => {
        const e = causa instanceof Error ? causa : new Error(String(causa));
        if (ativo) setErro(e.message);
        concluirFase({ tipo: "erro", erro: e });
      },
    );
    return () => {
      ativo = false;
    };
  }, [concluirFase]);

  const aoReceber = useCallback(
    (evento: WebViewMessageEvent) => {
      const mensagem = lerMensagem(evento.nativeEvent.data);
      if (!mensagem) return;
      if (mensagem.tipo === "pronto") return concluirFase({ tipo: "pronto" });
      // id 0: o pdf.js não chegou a carregar dentro da página.
      if (mensagem.tipo === "erro" && mensagem.id === 0) {
        setErro(mensagem.mensagem);
        return concluirFase({ tipo: "erro", erro: new Error(mensagem.mensagem) });
      }
      const pedido = pedidos.current.get(mensagem.id);
      if (!pedido) return;
      pedidos.current.delete(mensagem.id);
      if (mensagem.tipo === "itens") pedido.resolver(mensagem.paginas);
      else pedido.recusar(new Error(mensagem.mensagem));
    },
    [concluirFase],
  );

  const ler = useCallback(async (base64: string) => {
    await new Promise<void>((resolver, recusar) => {
      const atual = fase.current;
      if (atual.tipo === "pronto") resolver();
      else if (atual.tipo === "erro") recusar(atual.erro);
      else atual.esperas.push({ resolver, recusar });
    });
    const id = proximoId.current++;
    return new Promise<ItemTexto[][]>((resolver, recusar) => {
      pedidos.current.set(id, { resolver, recusar });
      webview.current?.injectJavaScript(`window.lerPdf(${id}, ${JSON.stringify(base64)}); true;`);
    });
  }, []);

  const vista = html ? (
    // `<object>`: o tipo da biblioteca (`P = undefined`) torna as props `never` em modo estrito.
    <WebView<object>
      ref={webview}
      source={{ html }}
      originWhitelist={["*"]}
      onMessage={aoReceber}
      javaScriptEnabled
      // Escondida: nunca desenha nada, só calcula.
      style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
      pointerEvents="none"
      accessible={false}
    />
  ) : null;

  return { vista, ler, erro };
}
