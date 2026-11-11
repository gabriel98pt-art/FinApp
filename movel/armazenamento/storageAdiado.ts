// Lógica de `substitutos/persistenciaAdiada.native.ts`, sem zustand para se
// poder testar em separado. O MMKV é síncrono e rápido, por isso a fila existe
// só para juntar várias mudanças seguidas numa escrita por chave.

export interface ArmazemSincrono {
  set(chave: string, valor: string): void;
  getString(chave: string): string | undefined;
  remove(chave: string): boolean;
}

/** Igual ao `StateStorage` do zustand. */
export interface StorageAdiado {
  getItem(nome: string): string | null;
  setItem(nome: string, valor: string): void;
  removeItem(nome: string): void;
}

export function criarStorageAdiado(armazem: ArmazemSincrono) {
  const fila = new Map<string, string>();
  let agendado: ReturnType<typeof setTimeout> | undefined;

  /** Aplica já o que está em fila (o espelho não pode ficar a meio ao sair da conta). */
  function flush() {
    if (agendado !== undefined) clearTimeout(agendado);
    agendado = undefined;
    for (const [nome, valor] of fila) armazem.set(nome, valor);
    fila.clear();
  }

  const storage: StorageAdiado = {
    // Uma escrita ainda na fila é mais recente que o que está em disco.
    getItem: (nome) => fila.get(nome) ?? armazem.getString(nome) ?? null,
    setItem: (nome, valor) => {
      fila.set(nome, valor);
      agendado ??= setTimeout(flush, 0);
    },
    removeItem: (nome) => {
      fila.delete(nome);
      armazem.remove(nome);
    },
  };
  return { storage, flush };
}
