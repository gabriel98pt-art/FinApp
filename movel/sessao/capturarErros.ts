// O equivalente nativo de `useCapturarErros` da web: apanha os erros que ninguém tratou (exceções
// soltas e promessas rejeitadas sem `catch`) e entrega-os a `gravar`, que os escreve na conta
// (`users/{uid}/erros_app`). O `ErrorBoundary` só vê o que rebenta durante o render.

type ManipuladorGlobal = (erro: Error, fatal?: boolean) => void;

/** O que usamos do `ErrorUtils` do React Native. */
export interface GestorDeErros {
  getGlobalHandler(): ManipuladorGlobal;
  setGlobalHandler(manipulador: ManipuladorGlobal): void;
}

/** O que usamos do `HermesInternal`: avisa das promessas rejeitadas que ninguém tratou. */
export interface RastreioDePromessas {
  enablePromiseRejectionTracker?: (opcoes: {
    allRejections: boolean;
    onUnhandled: (id: number, erro: unknown) => void;
  }) => void;
}

const texto = (erro: unknown) => (erro instanceof Error ? erro.message : String(erro));
const pilha = (erro: unknown) => (erro instanceof Error ? erro.stack : undefined);

/** Liga a captura e devolve a função que a desliga. `gravar` nunca pode lançar (é o
 *  `registrarErro`). O rastreio de promessas só se liga fora do desenvolvimento (lá o React Native
 *  já tem o seu, para o aviso vermelho) e não tem forma de se desligar: depois de `desligar` o que
 *  ele apanhar é ignorado. */
export function capturarErros(
  gravar: (mensagem: string, pilha?: string) => void,
  opcoes: { gestor: GestorDeErros; hermes?: RastreioDePromessas; emDesenvolvimento: boolean },
): () => void {
  const { gestor, hermes, emDesenvolvimento } = opcoes;
  let ativo = true;
  const anterior = gestor.getGlobalHandler();
  gestor.setGlobalHandler((erro, fatal) => {
    if (ativo) gravar(texto(erro) || "Erro sem mensagem", pilha(erro));
    // O comportamento de sempre (relatório do sistema, ecrã de erro) segue por baixo.
    anterior(erro, fatal);
  });
  if (!emDesenvolvimento) {
    hermes?.enablePromiseRejectionTracker?.({
      allRejections: true,
      onUnhandled: (_id, erro) => {
        if (ativo) gravar(texto(erro), pilha(erro));
      },
    });
  }
  return () => {
    ativo = false;
    gestor.setGlobalHandler(anterior);
  };
}
