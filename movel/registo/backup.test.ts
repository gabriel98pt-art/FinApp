// Backup na nativa (P9h): exportar e partilhar, ler o ficheiro escolhido, restaurar e repor. O
// `backupService` da web corre a sério (validação, cópia de segurança, `set`) sobre uma árvore em
// memória no lugar do Realtime Database; só se simulam a rede (`exigirRede`), o disco
// (`expo-file-system`), a folha de partilha, o alerta e a pilha do desfazer. A prova de que a
// restauração não deixa rasto na caixa de saída está em `backupSemRede.test.ts`.
import { registrarErro } from "@partilhado/services/erroService";
import { exportarBackup, validarArquivoBackup } from "@partilhado/services/backupService";
import { MSG_FILA_PENDENTE } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { CASOS_ESCRITA } from "@partilhado/testes/casosImportacaoEscrita";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import * as Sharing from "expo-sharing";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import {
  BACKUP_MAX_BYTES,
  escreverBackup,
  exportarEPartilhar,
  lerBackupEscolhido,
  MSG_BACKUP_EM_CURSO,
  MSG_BACKUP_GRANDE,
  MSG_ERRO_EXPORTAR,
  MSG_ERRO_LER_BACKUP,
  MSG_SEM_PARTILHA,
  MSG_SEM_RESPOSTA_EXPORTAR,
  MSG_SEM_RESPOSTA_REPOR,
  MSG_SEM_RESPOSTA_RESTAURAR,
  comAvisoDeQuarentena,
  PERGUNTA_REPOR,
  PERGUNTA_RESTAURAR,
  reporDadosDeAntes,
  restaurar,
} from "./backup";
import { LIMITE_RESPOSTA_MS, limiteDaResposta } from "./registarFaturas";

// --- O disco: uma árvore de ficheiros em memória, com o registo do que se fez e pela ordem. ---
const mockFs = {
  ficheiros: new Map<string, string>(),
  pastas: new Set<string>(),
  eventos: [] as string[],
  tamanhos: new Map<string, number>(),
  falhaAoApagar: false,
  falhaAoEscrever: false,
};
jest.mock("expo-file-system", () => {
  const juntar = (partes: unknown[]) =>
    partes.map((p) => (typeof p === "string" ? p : (p as { uri: string }).uri)).join("/");
  class Directory {
    uri: string;
    constructor(...partes: unknown[]) {
      this.uri = juntar(partes);
    }
    get exists() {
      return mockFs.pastas.has(this.uri);
    }
    create() {
      mockFs.pastas.add(this.uri);
    }
    delete() {
      mockFs.eventos.push("apagar pasta");
      if (mockFs.falhaAoApagar) throw new Error("/caminho/secreto não apagou");
      mockFs.pastas.delete(this.uri);
      for (const k of [...mockFs.ficheiros.keys()]) {
        if (k.startsWith(`${this.uri}/`)) mockFs.ficheiros.delete(k);
      }
    }
  }
  class File {
    uri: string;
    constructor(...partes: unknown[]) {
      this.uri = juntar(partes);
    }
    get size() {
      mockFs.eventos.push("tamanho");
      return mockFs.tamanhos.get(this.uri) ?? mockFs.ficheiros.get(this.uri)?.length ?? 0;
    }
    create() {}
    writeSync(conteudo: string) {
      mockFs.eventos.push("escrever");
      if (mockFs.falhaAoEscrever) throw new Error("disco cheio");
      mockFs.ficheiros.set(this.uri, conteudo);
    }
    async text() {
      mockFs.eventos.push("ler");
      const c = mockFs.ficheiros.get(this.uri);
      if (c === undefined) throw new Error("não existe");
      return c;
    }
    delete() {
      mockFs.eventos.push("apagar ficheiro");
      if (mockFs.falhaAoApagar) throw new Error("/caminho/secreto não apagou");
      mockFs.ficheiros.delete(this.uri);
    }
  }
  return { Directory, File, Paths: { cache: { uri: "file:///cache" } } };
});

// --- A folha de partilha: guarda o que o ficheiro tinha NO MOMENTO de partilhar. ---
const mockPartilha = {
  disponivel: true,
  falha: false,
  ao: undefined as ((uri: string) => void) | undefined,
};
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => mockPartilha.disponivel),
  shareAsync: jest.fn(async (uri: string) => {
    mockFs.eventos.push("partilhar");
    mockPartilha.ao?.(uri);
    if (mockPartilha.falha) throw new Error("a folha de partilha falhou");
  }),
}));

// --- O banco: uma árvore em memória. `get` e `set` são os do Realtime Database. ---
type Arvore = { [k: string]: unknown };
const mockBanco = {
  arvore: {} as Arvore,
  chamadas: [] as string[],
  /** Os `get` ficam pendentes (sem ligação o SDK não responde nem falha). */
  semResposta: false,
  /** O `set` neste caminho fica pendente / falha. */
  setPendente: null as string | null,
  setFalha: null as string | null,
  libertar: [] as (() => void)[],
  /** Faz falhar, mais tarde, os `get` que ficaram à espera. */
  rejeitarGets: [] as (() => void)[],
};
const noBanco = (caminho: string): unknown =>
  caminho.split("/").reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], mockBanco.arvore);
function mockPoeNoBanco(caminho: string, valor: unknown) {
  const partes = caminho.split("/");
  const ultima = partes.pop()!;
  let no = mockBanco.arvore;
  for (const p of partes) {
    if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
    no = no[p] as Arvore;
  }
  no[ultima] = JSON.parse(JSON.stringify(valor));
}
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  get: (r: { caminho: string }) => {
    mockBanco.chamadas.push(`get ${r.caminho}`);
    if (mockBanco.semResposta) {
      return new Promise<never>((_resolver, rejeitar) => {
        mockBanco.rejeitarGets.push(() => rejeitar(new Error("sem ligação /segredo")));
      });
    }
    const v = noBanco(r.caminho);
    return Promise.resolve({ val: () => (v === undefined ? null : JSON.parse(JSON.stringify(v))) });
  },
  set: (r: { caminho: string }, valor: unknown) => {
    mockBanco.chamadas.push(`set ${r.caminho}`);
    // O SDK pendura um `code` no erro: é o que o distingue de um erro nosso (`mensagemDeErroDados`).
    if (mockBanco.setFalha === r.caminho) {
      return Promise.reject(
        Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" }),
      );
    }
    if (mockBanco.setPendente === r.caminho) {
      return new Promise<void>((resolver) => {
        mockBanco.libertar.push(() => {
          mockPoeNoBanco(r.caminho, valor);
          resolver();
        });
      });
    }
    mockPoeNoBanco(r.caminho, valor);
    return Promise.resolve();
  },
}));

const mockRede = { erro: null as Error | null, quarentena: [] as unknown[] };
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  exigirRede: jest.fn(async () => {
    if (mockRede.erro) throw mockRede.erro;
  }),
  lerQuarentena: jest.fn(() => mockRede.quarentena),
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockIniciar = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  useHistoricoStore: { getState: () => ({ iniciar: mockIniciar }) },
}));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn(async () => true) }));

const UID = "A";
const FIN = `users/${UID}/fin_v5`;
const SEGURANCA = `users/${UID}/_seguranca/snapshotAntesRestauracao`;
const CONTA = {
  cfg: { moeda: "EUR", categoriasDespesa: ["Casa", "Mercado"], nome: "Ana" },
  receitas: { r1: { valor: 1000, data: "2026-11-01" } },
  despesasCorrentes: { d1: { valor: 250, data: "2026-11-02", categoria: "Casa" } },
};
const BACKUP = JSON.stringify({ versao: 1, exportadoEm: "2026-10-01T10:00:00.000Z", dados: CONTA });

// Só o relógio (a data de hoje) é falso: parado, o `exportadoEm` do ficheiro sai igual ao do serviço.
// Os temporizadores são os verdadeiros (depois de `useRealTimers` o jest-expo fica sem
// `setTimeout`); o «sem resposta» encurta o limite em vez de avançar o relógio.
beforeAll(() =>
  jest.useFakeTimers({
    now: new Date("2026-11-12T12:00:00+01:00"),
    doNotFake: [
      "setTimeout",
      "setInterval",
      "setImmediate",
      "clearTimeout",
      "clearInterval",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  }),
);
afterAll(() => jest.useRealTimers());

/** O limite de espera de uma resposta, encurtado para o teste não demorar 15 s. */
const COM_LIMITE_CURTO = 40;

beforeEach(() => {
  jest.clearAllMocks();
  mockFs.ficheiros.clear();
  mockFs.pastas.clear();
  mockFs.eventos = [];
  mockFs.tamanhos.clear();
  mockFs.falhaAoApagar = false;
  mockFs.falhaAoEscrever = false;
  mockPartilha.disponivel = true;
  mockPartilha.falha = false;
  mockPartilha.ao = undefined;
  mockBanco.arvore = {};
  mockPoeNoBanco(FIN, CONTA);
  mockBanco.chamadas = [];
  mockBanco.semResposta = false;
  mockBanco.setPendente = null;
  mockBanco.setFalha = null;
  mockBanco.libertar = [];
  mockBanco.rejeitarGets = [];
  mockRede.erro = null;
  mockRede.quarentena = [];
  limiteDaResposta.ms = 15_000;
  jest.mocked(confirmarAcao).mockImplementation(async () => true);
  useAuthStore.setState({ status: "autenticado", sessao: { uid: UID, email: null } });
});

afterEach(() => {
  jest.restoreAllMocks();
});

const ficheiroDoBackup = "file:///cache/backup/control-fin-backup-2026-11-12.json";

describe("exportar e partilhar", () => {
  it("escreve o JSON de `exportarBackup` num ficheiro com a data de hoje, partilha-o e apaga a pasta", async () => {
    let lido: string | undefined;
    let uri = "";
    mockPartilha.ao = (u) => {
      uri = u;
      lido = mockFs.ficheiros.get(u);
    };
    await exportarEPartilhar(UID);
    // O mesmo texto, byte a byte, que o serviço da web dá (o relógio está parado).
    expect(lido).toBe(await exportarBackup(UID));
    expect(uri).toBe(ficheiroDoBackup);
    expect(JSON.parse(lido ?? "")).toEqual({
      versao: 1,
      exportadoEm: "2026-11-12T11:00:00.000Z",
      dados: CONTA,
    });
    expect(Sharing.shareAsync).toHaveBeenCalledWith(ficheiroDoBackup, {
      mimeType: "application/json",
      UTI: "public.json",
      dialogTitle: "Backup da Control Fin",
    });
    // Escreve, partilha e apaga a pasta no fim (sem sobras antes, não há nada a apagar à entrada).
    expect(mockFs.eventos).toEqual(["escrever", "partilhar", "apagar pasta"]);
    expect(mockFs.ficheiros.size).toBe(0);
    expect(mockFs.pastas.size).toBe(0);
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("a sobra de uma partilha anterior interrompida apaga-se ANTES de escrever", async () => {
    mockFs.pastas.add("file:///cache/backup");
    mockFs.ficheiros.set("file:///cache/backup/control-fin-backup-2026-01-01.json", "{velho}");
    let sobrou = true;
    mockPartilha.ao = () => {
      sobrou = mockFs.ficheiros.has("file:///cache/backup/control-fin-backup-2026-01-01.json");
    };
    await exportarEPartilhar(UID);
    expect(sobrou).toBe(false);
    expect(mockFs.eventos.slice(0, 2)).toEqual(["apagar pasta", "escrever"]);
  });

  it.each([
    ["sem rede", MSG_SEM_REDE],
    ["com a fila por enviar", MSG_FILA_PENDENTE],
  ])(
    "%s: a frase, nada lido, nada escrito, nada partilhado, nada em erros_app",
    async (_n, frase) => {
      mockRede.erro = new Error(frase);
      await exportarEPartilhar(UID);
      expect(mostrarToast).toHaveBeenCalledWith(frase);
      expect(mockBanco.chamadas).toEqual([]);
      expect(mockFs.eventos).toEqual([]);
      expect(Sharing.shareAsync).not.toHaveBeenCalled();
      expect(registrarErro).not.toHaveBeenCalled();
    },
  );

  it("o servidor sem resposta: passado o limite (15 s) diz-o, não escreve nem partilha, e a trava sai", async () => {
    // Sem ligação o `get` não falha: fica à espera para sempre. O limite é de 15 s.
    expect(LIMITE_RESPOSTA_MS).toBe(15_000);
    expect(limiteDaResposta.ms).toBe(15_000);
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.semResposta = true;
    await exportarEPartilhar(UID);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA_EXPORTAR);
    expect(mockFs.eventos).toEqual([]);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    // Nada ficou preso: a próxima tentativa corre.
    mockBanco.semResposta = false;
    await exportarEPartilhar(UID);
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });

  it("uma leitura que falha DEPOIS do limite não deixa erro solto: regista só o tipo", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.semResposta = true;
    await exportarEPartilhar(UID);
    expect(registrarErro).not.toHaveBeenCalled();
    mockBanco.rejeitarGets.forEach((r) => r());
    await new Promise((r) => setTimeout(r, 10));
    expect(jest.mocked(registrarErro).mock.calls[0][1].mensagem).toBe(
      "Backup: exportar falhou (Error)",
    );
    expect(JSON.stringify(jest.mocked(registrarErro).mock.calls)).not.toMatch(/segredo/);
    // Nada foi escrito nem partilhado por uma resposta que já ninguém esperava.
    expect(mockFs.eventos).toEqual([]);
  });

  it("a pasta apaga-se também quando a partilha lança, e o erro vai só com o tipo", async () => {
    mockPartilha.falha = true;
    await exportarEPartilhar(UID);
    expect(mockFs.pastas.size).toBe(0);
    expect(mockFs.ficheiros.size).toBe(0);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_ERRO_EXPORTAR);
    const erro = jest.mocked(registrarErro).mock.calls[0][1];
    expect(erro.mensagem).toBe("Backup: exportar falhou (Error)");
    expect(JSON.stringify(jest.mocked(registrarErro).mock.calls)).not.toMatch(
      /folha de partilha|Casa|control-fin-backup/,
    );
  });

  it("a pasta apaga-se também quando escrever lança", async () => {
    mockFs.falhaAoEscrever = true;
    await exportarEPartilhar(UID);
    expect(mockFs.eventos.at(-1)).toBe("apagar pasta");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_ERRO_EXPORTAR);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    expect(JSON.stringify(jest.mocked(registrarErro).mock.calls)).not.toMatch(/disco cheio/);
  });

  it("um aparelho que não partilha diz-o e não deixa o ficheiro", async () => {
    mockPartilha.disponivel = false;
    await exportarEPartilhar(UID);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_PARTILHA);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    expect(mockFs.ficheiros.size).toBe(0);
    expect(mockFs.pastas.size).toBe(0);
  });

  it("falhar a apagar a pasta avisa sem nome nem conteúdo e não rebenta nem esconde a partilha", async () => {
    mockFs.falhaAoApagar = true;
    const aviso = jest.spyOn(console, "warn").mockImplementation(() => {});
    await exportarEPartilhar(UID);
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
    expect(aviso).toHaveBeenCalled();
    expect(JSON.stringify(aviso.mock.calls)).not.toMatch(/secreto|control-fin-backup|Casa/);
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("um segundo toque durante a exportação não faz outra", async () => {
    let largar: () => void = () => {};
    jest
      .mocked(Sharing.shareAsync)
      .mockImplementationOnce(() => new Promise<void>((r) => (largar = r)));
    const primeiro = exportarEPartilhar(UID);
    await new Promise((r) => setTimeout(r, 10));
    await exportarEPartilhar(UID);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_BACKUP_EM_CURSO);
    largar();
    await primeiro;
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });

  it("`escreverBackup` devolve o ficheiro, sem partilhar", () => {
    const f = escreverBackup('{"a":1}');
    expect(f.uri).toBe(ficheiroDoBackup);
    expect(mockFs.ficheiros.get(f.uri)).toBe('{"a":1}');
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });
});

describe("ler o ficheiro escolhido", () => {
  const poe = (texto: string, tamanho?: number) => {
    const uri = "file:///cache/DocumentPicker/escolhido.json";
    mockFs.ficheiros.set(uri, texto);
    if (tamanho !== undefined) mockFs.tamanhos.set(uri, tamanho);
    return { uri };
  };

  it("um ficheiro válido dá o texto e o resumo do serviço, e a cópia apaga-se", async () => {
    const etapa = await lerBackupEscolhido(poe(BACKUP));
    const esperado = validarArquivoBackup(BACKUP);
    expect(esperado.ok).toBe(true);
    expect(etapa).toEqual({
      tipo: "valido",
      json: BACKUP,
      resumo: esperado.ok ? esperado.resumo : null,
    });
    expect(mockFs.ficheiros.size).toBe(0);
  });

  it("20 MB + 1 byte recusa SEM ler; a cópia apaga-se", async () => {
    const etapa = await lerBackupEscolhido(poe(BACKUP, BACKUP_MAX_BYTES + 1));
    expect(etapa).toEqual({ tipo: "invalido", erro: MSG_BACKUP_GRANDE });
    expect(MSG_BACKUP_GRANDE).toBe("O ficheiro é grande demais para um backup (máximo 20 MB).");
    expect(mockFs.eventos).toEqual(["tamanho", "apagar ficheiro"]);
  });

  it("20 MB certos ainda se leem", async () => {
    const etapa = await lerBackupEscolhido(poe(BACKUP, BACKUP_MAX_BYTES));
    expect(etapa.tipo).toBe("valido");
    expect(mockFs.eventos).toEqual(["tamanho", "ler", "apagar ficheiro"]);
  });

  it.each([
    ["JSON inválido", "{isto não é json", "Ficheiro não é um JSON válido."],
    ["`dados: null`", '{"versao":1,"dados":null}', "Formato de backup não reconhecido."],
    [
      "`versao: 2`",
      '{"versao":2,"dados":{}}',
      "Versão de backup não suportada (2). Este app só lê a versão 1.",
    ],
    [
      "`receitas` em lista",
      '{"versao":1,"dados":{"receitas":[1,2]}}',
      "O ficheiro tem “receitas” num formato inesperado (deveria ser um mapa de itens por id).",
    ],
  ])("%s: a frase do serviço, e a cópia apaga-se", async (_n, texto, frase) => {
    const etapa = await lerBackupEscolhido(poe(texto));
    expect(etapa).toEqual({ tipo: "invalido", erro: frase });
    // A mesma que a web mostra.
    const r = validarArquivoBackup(texto);
    expect(r.ok ? null : r.erro).toBe(frase);
    expect(mockFs.ficheiros.size).toBe(0);
  });

  it("não conseguir ler diz a frase, regista só o tipo e apaga a cópia", async () => {
    const etapa = await lerBackupEscolhido({ uri: "file:///cache/nao-existe.json" });
    expect(etapa).toEqual({ tipo: "invalido", erro: MSG_ERRO_LER_BACKUP });
    expect(jest.mocked(registrarErro).mock.calls[0][1].mensagem).toBe("Backup: ler falhou (Error)");
    expect(mockFs.eventos.at(-1)).toBe("apagar ficheiro");
  });

  it("falhar a apagar a cópia avisa sem nome nem conteúdo e não muda o resultado", async () => {
    mockFs.falhaAoApagar = true;
    const aviso = jest.spyOn(console, "warn").mockImplementation(() => {});
    const etapa = await lerBackupEscolhido(poe(BACKUP));
    expect(etapa.tipo).toBe("valido");
    expect(JSON.stringify(aviso.mock.calls)).not.toMatch(/secreto|escolhido|Casa/);
  });
});

describe("restaurar", () => {
  it("cancelar o alerta não chama nada", async () => {
    jest.mocked(confirmarAcao).mockImplementation(async () => false);
    expect(await restaurar(UID, BACKUP)).toBe(false);
    expect(mockBanco.chamadas).toEqual([]);
    expect(mockIniciar).not.toHaveBeenCalled();
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("pergunta com o texto e o verbo certos, a vermelho", async () => {
    await restaurar(UID, BACKUP);
    expect(confirmarAcao).toHaveBeenCalledWith(PERGUNTA_RESTAURAR, {
      verbo: "Restaurar",
      perigo: true,
    });
    expect(PERGUNTA_RESTAURAR).toBe(
      "Restaurar este backup?\nOs dados atuais desta conta são substituídos. Fica uma cópia de segurança dos dados atuais, que pode repor a seguir.",
    );
  });

  it("sem rede: a frase e nada gravado, nem a cópia de segurança", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    expect(await restaurar(UID, BACKUP)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE);
    expect(mockBanco.chamadas).toEqual([]);
    expect(mockIniciar).not.toHaveBeenCalled();
  });

  it("a ordem é fixa: lê os dados atuais, grava a cópia de segurança e só então substitui a raiz", async () => {
    const nova = { cfg: { moeda: "USD" }, receitas: { x: { valor: 5, data: "2026-01-01" } } };
    const json = JSON.stringify({
      versao: 1,
      exportadoEm: "2026-10-01T10:00:00.000Z",
      dados: nova,
    });
    expect(await restaurar(UID, json)).toBe(true);
    expect(mockBanco.chamadas).toEqual([`get ${FIN}`, `set ${SEGURANCA}`, `set ${FIN}`]);
    expect(noBanco(FIN)).toEqual(nova);
    expect(noBanco(`${SEGURANCA}/dados`)).toEqual(CONTA);
    expect(mostrarToast).toHaveBeenCalledWith("Backup restaurado");
    expect(mockIniciar).toHaveBeenCalledWith(UID);
  });

  it("a cópia de segurança a falhar não chega ao `set` da raiz", async () => {
    mockBanco.setFalha = SEGURANCA;
    expect(await restaurar(UID, BACKUP)).toBe(false);
    expect(mockBanco.chamadas).not.toContain(`set ${FIN}`);
    expect(noBanco(FIN)).toEqual(CONTA);
    expect(mostrarToast).toHaveBeenCalledWith(
      "Não foi possível criar a cópia de segurança dos dados atuais. Nada foi alterado.",
    );
    expect(mockIniciar).not.toHaveBeenCalled();
  });

  it("um ficheiro inválido que passou à frente é recusado outra vez pelo serviço, sem gravar nada", async () => {
    expect(await restaurar(UID, '{"versao":1,"dados":null}')).toBe(false);
    expect(mockBanco.chamadas).toEqual([]);
    expect(mostrarToast).toHaveBeenCalledWith("Formato de backup não reconhecido.");
  });

  it("o servidor a recusar o `set` diz a frase genérica e não reinicia o desfazer", async () => {
    mockBanco.setFalha = FIN;
    expect(await restaurar(UID, BACKUP)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith("Não foi possível restaurar o backup.");
    expect(mockIniciar).not.toHaveBeenCalled();
  });

  it("sem resposta em 15 s: a frase, a trava só sai no fim e um segundo toque diz «Há um pedido…»", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.setPendente = FIN;
    expect(await restaurar(UID, BACKUP)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA_RESTAURAR);
    expect(mockIniciar).not.toHaveBeenCalled();
    jest.mocked(confirmarAcao).mockClear();
    expect(await restaurar(UID, BACKUP)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_BACKUP_EM_CURSO);
    // Nem a pergunta se faz com a trava presa.
    expect(confirmarAcao).not.toHaveBeenCalled();
    // A resposta chega tarde: a trava sai, o aviso diz-se e o desfazer recomeça.
    mockBanco.setPendente = null;
    mockBanco.libertar.forEach((l) => l());
    await new Promise((r) => setTimeout(r, 10));
    expect(mostrarToast).toHaveBeenCalledWith("Backup restaurado");
    expect(mockIniciar).toHaveBeenCalledWith(UID);
    expect(await restaurar(UID, BACKUP)).toBe(true);
  });
});

describe("repor os dados de antes", () => {
  it("cancelar o alerta não chama nada", async () => {
    jest.mocked(confirmarAcao).mockImplementation(async () => false);
    expect(await reporDadosDeAntes(UID)).toBe(false);
    expect(mockBanco.chamadas).toEqual([]);
  });

  it("pergunta com o texto certo, a vermelho, e repõe o que havia antes de restaurar", async () => {
    await restaurar(UID, JSON.stringify({ versao: 1, dados: { cfg: { moeda: "USD" } } }));
    mockIniciar.mockClear();
    expect(await reporDadosDeAntes(UID)).toBe(true);
    expect(confirmarAcao).toHaveBeenLastCalledWith(PERGUNTA_REPOR, {
      verbo: "Repor",
      perigo: true,
    });
    expect(PERGUNTA_REPOR).toBe(
      "Repor os dados de antes da última restauração?\nOs dados atuais desta conta são substituídos pelos que havia antes de restaurar.",
    );
    expect(noBanco(FIN)).toEqual(CONTA);
    expect(mostrarToast).toHaveBeenCalledWith("Dados de antes repostos");
    expect(mockIniciar).toHaveBeenCalledWith(UID);
  });

  it("sem cópia de segurança a frase do serviço passa tal e qual e nada muda", async () => {
    expect(await reporDadosDeAntes(UID)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith("Não há cópia de segurança para restaurar.");
    expect(mockBanco.chamadas).not.toContain(`set ${FIN}`);
    expect(mockIniciar).not.toHaveBeenCalled();
  });

  it("sem rede: a frase e nada lido nem gravado", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    expect(await reporDadosDeAntes(UID)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE);
    expect(mockBanco.chamadas).toEqual([]);
  });

  it("sem resposta em 15 s: a frase própria e a trava presa até à resposta", async () => {
    await restaurar(UID, BACKUP);
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.setPendente = FIN;
    expect(await reporDadosDeAntes(UID)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA_REPOR);
    expect(await reporDadosDeAntes(UID)).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_BACKUP_EM_CURSO);
    mockBanco.setPendente = null;
    mockBanco.libertar.forEach((l) => l());
    await new Promise((r) => setTimeout(r, 10));
    // Libertada a trava, repor volta a andar.
    expect(await reporDadosDeAntes(UID)).toBe(true);
  });
});

// O rascunho da importação guarda duplicatas calculadas contra a conta ANTIGA, contas escolhidas e,
// se selado, ids que o backup pode não ter: depois de substituir a conta recomeça (o texto fica).
describe("o rascunho da importação depois de substituir a conta", () => {
  const TEXTO = "data;descrição;valor\n2026-07-14;Café;-2,50";
  /** Um rascunho selado e marcado como importado, com texto colado. */
  const rascunhoSelado = () => {
    const r = useImportacaoStore.getState();
    r.resetar();
    r.setTexto(TEXTO);
    r.setLinhas(CASOS_ESCRITA[1].linhas);
    r.selarConfirmacao(["IDA"], [], ["despesasCorrentes/IDA"]);
    r.marcarImportado(1, 0);
  };
  const tudoLimpo = () => {
    const r = useImportacaoStore.getState();
    expect(r.linhas).toBeNull();
    expect(r.idsDaConfirmacao).toBeNull();
    expect(r.apagarDaConfirmacao).toBeNull();
    expect(r.caminhosDaConfirmacao).toBeNull();
    expect(r.importadoEm).toBeNull();
    expect(r.totalImportado).toBeNull();
    expect(r.indiceAoImportar).toBeNull();
    expect(r.texto).toBe(TEXTO);
  };
  beforeEach(() => rascunhoSelado());
  afterAll(() => useImportacaoStore.getState().resetar());

  it("restaurar: sem linhas nem selo, o texto fica", async () => {
    expect(await restaurar(UID, BACKUP)).toBe(true);
    tudoLimpo();
  });

  it("repor: o mesmo", async () => {
    await restaurar(UID, BACKUP);
    rascunhoSelado();
    expect(await reporDadosDeAntes(UID)).toBe(true);
    tudoLimpo();
  });

  it("a resposta que chega tarde limpa-o também, e só quando chega", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.setPendente = FIN;
    expect(await restaurar(UID, BACKUP)).toBe(false);
    expect(useImportacaoStore.getState().linhas).not.toBeNull();
    mockBanco.setPendente = null;
    mockBanco.libertar.forEach((l) => l());
    await new Promise((r) => setTimeout(r, 10));
    tudoLimpo();
  });

  it.each([
    ["cancelar o alerta", () => jest.mocked(confirmarAcao).mockImplementation(async () => false)],
    ["sem rede", () => (mockRede.erro = new Error(MSG_SEM_REDE))],
    ["o servidor recusar", () => (mockBanco.setFalha = FIN)],
    ["a cópia de segurança falhar", () => (mockBanco.setFalha = SEGURANCA)],
  ])("%s: o rascunho fica como estava", async (_n, preparar) => {
    preparar();
    expect(await restaurar(UID, BACKUP)).toBe(false);
    const r = useImportacaoStore.getState();
    expect(r.linhas).toEqual(CASOS_ESCRITA[1].linhas);
    expect(r.idsDaConfirmacao).toEqual(["IDA"]);
    expect(r.importadoEm).not.toBeNull();
    expect(r.texto).toBe(TEXTO);
  });
});

describe("registos recusados de antes na Caixa de saída", () => {
  const LINHA = (n: string) =>
    `\nHá ${n} na Caixa de saída, de antes: descarte-os depois de restaurar.`;

  it("a frase com 0, 1 e 3", () => {
    expect(comAvisoDeQuarentena("P", 0)).toBe("P");
    expect(comAvisoDeQuarentena("P", 1)).toBe(`P${LINHA("1 registo recusado")}`);
    expect(comAvisoDeQuarentena("P", 3)).toBe(`P${LINHA("3 registos recusados")}`);
  });

  it("a pergunta de restaurar e a de repor levam a linha; sem recusados ficam iguais", async () => {
    await restaurar(UID, BACKUP);
    expect(confirmarAcao).toHaveBeenLastCalledWith(PERGUNTA_RESTAURAR, expect.anything());
    mockRede.quarentena = [{}, {}, {}];
    await restaurar(UID, BACKUP);
    expect(confirmarAcao).toHaveBeenLastCalledWith(
      `${PERGUNTA_RESTAURAR}${LINHA("3 registos recusados")}`,
      { verbo: "Restaurar", perigo: true },
    );
    mockRede.quarentena = [{}];
    await reporDadosDeAntes(UID);
    expect(confirmarAcao).toHaveBeenLastCalledWith(
      `${PERGUNTA_REPOR}${LINHA("1 registo recusado")}`,
      { verbo: "Repor", perigo: true },
    );
  });
});
