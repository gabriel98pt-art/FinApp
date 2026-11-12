import { act, render } from "@testing-library/react-native";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import { ErroLeitorPdf } from "./erroLeitor";
import { controle } from "./webviewFalso";
import {
  bytesDoBase64,
  MS_ARRANQUE,
  PEDACO_BASE64,
  RE_BASE64,
  useLeitorPdf,
  type LeitorPdf,
} from "./useLeitorPdf";

jest.mock("react-native-webview", () => jest.requireActual("./webviewFalso"));
const mockCodigo = jest.fn();
jest.mock("./recursos", () => ({ carregarCodigoPdfjs: () => mockCodigo() }));

function Sonda({ aoMontar }: { aoMontar: (l: LeitorPdf) => void }) {
  const leitor = useLeitorPdf();
  aoMontar(leitor);
  return leitor.vista;
}

const enviar = (m: object) => act(() => controle.atual?.enviar(m));
const injetado = controle.injetado;
const pagina = [[{ str: "x", transform: [0, 0, 0, 0, 1, 2] }]];

/** Monta o hook e deixa a promessa da leitura à vista, com o resultado já "apanhado". */
async function preparar() {
  let leitor!: LeitorPdf;
  const ecra = await render(<Sonda aoMontar={(l) => (leitor = l)} />);
  return { ecra, leitor: () => leitor };
}

/** Pede uma leitura e espera que a WebView se monte. */
async function pedir(l: () => LeitorPdf, base64 = "QUJD", aoProgresso?: () => void) {
  const resultado = l().ler(base64, aoProgresso);
  // Evita "rejeição não tratada" enquanto o teste ainda não chegou ao `expect`.
  resultado.catch(() => {});
  await act(async () => {});
  // Dentro de um objeto: devolver a promessa a uma função `async` esperaria pelo fim da leitura.
  return { r: resultado };
}

describe("useLeitorPdf", () => {
  beforeEach(() => {
    // Só `setTimeout` e `clearTimeout` são falsos: o `act` do React espera por `setImmediate`.
    jest.useFakeTimers({
      doNotFake: [
        "setImmediate",
        "clearImmediate",
        "setInterval",
        "clearInterval",
        "nextTick",
        "queueMicrotask",
        "performance",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "requestIdleCallback",
        "cancelIdleCallback",
        "Date",
      ],
    });
    injetado.length = 0;
    controle.montagens = 0;
    mockCodigo.mockReset();
    mockCodigo.mockResolvedValue({ leitor: "a", trabalhador: "b" });
  });
  afterEach(() => jest.useRealTimers());

  it("a WebView só existe durante a leitura: monta ao pedir e desmonta no fim", async () => {
    const { leitor } = await preparar();
    expect(controle.atual).toBeNull();
    expect(leitor().vista).toBeNull();

    const { r: resultado } = await pedir(leitor);
    expect(controle.atual).not.toBeNull();
    await enviar({ tipo: "pronto" });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
    });
    await enviar({ tipo: "itens", id: 1, paginas: pagina });
    await expect(resultado).resolves.toEqual(pagina);
    expect(controle.atual).toBeNull();
    expect(leitor().vista).toBeNull();
  });

  it("espera pelo «pronto», depois envia o PDF em pedaços e manda ler", async () => {
    const { leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    expect(injetado).toEqual([]);
    await enviar({ tipo: "pronto" });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
    });
    expect(injetado).toEqual([
      "window.iniciarPdf(1, 3); true;",
      'window.pedacoPdf(1, "QUJD"); true;',
      "window.lerPdf(1); true;",
    ]);
    await enviar({ tipo: "itens", id: 1, paginas: pagina });
    await expect(resultado).resolves.toEqual(pagina);
  });

  it("parte um PDF grande em pedaços de ~1 MB que descodificam sozinhos", async () => {
    const { leitor } = await preparar();
    // 2,5 MB de base64 (múltiplo de 4): 3 pedaços.
    const base64 = "QUJD".repeat((2.5 * 1024 * 1024) / 4);
    await pedir(leitor, base64);
    await enviar({ tipo: "pronto" });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
    const pedacos = injetado.filter((c) => c.startsWith("window.pedacoPdf"));
    expect(pedacos).toHaveLength(3);
    const tamanhos = pedacos.map((c) => /"(.*)"/.exec(c)![1].length);
    expect(tamanhos).toEqual([PEDACO_BASE64, PEDACO_BASE64, base64.length - 2 * PEDACO_BASE64]);
    expect(PEDACO_BASE64 % 4).toBe(0);
    expect(injetado[0]).toBe(`window.iniciarPdf(1, ${bytesDoBase64(base64)}); true;`);
    expect(injetado.at(-1)).toBe("window.lerPdf(1); true;");
    await act(async () => leitor().cancelar());
  });

  it("recusa o que não é base64 SEM montar a WebView nem injetar nada", async () => {
    const { leitor } = await preparar();
    for (const mau of [
      'QUJD"); alert(1); ("',
      "QUJD</script><script>x()",
      "QUJD\\",
      "QU JD",
      "QUJD\n",
      "QQ=A",
      "QUJD===",
      "QUJD'",
      "é",
    ]) {
      await expect(leitor().ler(mau)).rejects.toMatchObject({ codigo: "entrada" });
    }
    expect(controle.montagens).toBe(0);
    expect(injetado).toEqual([]);
  });

  it("aceita base64 válido: com enchimento, vazio e com + e /", async () => {
    expect(RE_BASE64.test("QUJD")).toBe(true);
    expect(RE_BASE64.test("QUI=")).toBe(true);
    expect(RE_BASE64.test("QQ==")).toBe(true);
    expect(RE_BASE64.test("")).toBe(true);
    expect(RE_BASE64.test("a+b/c+d/")).toBe(true);
  });

  it("os bytes do base64 contam o enchimento", () => {
    expect(bytesDoBase64("QUJD")).toBe(3);
    expect(bytesDoBase64("QUI=")).toBe(2);
    expect(bytesDoBase64("QQ==")).toBe(1);
    expect(bytesDoBase64("")).toBe(0);
  });

  it("avisa o progresso de cada página e ignora mensagens de uma leitura antiga", async () => {
    const { leitor } = await preparar();
    const aoProgresso = jest.fn();
    const { r: resultado } = await pedir(leitor, "QUJD", aoProgresso);
    await enviar({ tipo: "pronto" });
    await enviar({ tipo: "progresso", id: 1, pagina: 3, total: 13 });
    await enviar({ tipo: "progresso", id: 99, pagina: 5, total: 13 });
    await enviar({ tipo: "itens", id: 99, paginas: [] });
    expect(aoProgresso).toHaveBeenCalledTimes(1);
    expect(aoProgresso).toHaveBeenCalledWith({ pagina: 3, total: 13 });
    expect(controle.atual).not.toBeNull(); // o resultado de outro id não fechou nada
    await enviar({ tipo: "itens", id: 1, paginas: pagina });
    await expect(resultado).resolves.toEqual(pagina);
  });

  it("recusa com o código da página e desmonta", async () => {
    const { leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    await enviar({ tipo: "pronto" });
    await enviar({ tipo: "erro", id: 1, codigo: "paginas", mensagem: "paginas" });
    await expect(resultado).rejects.toMatchObject({ codigo: "paginas" });
    await expect(resultado).rejects.toBeInstanceOf(ErroLeitorPdf);
    expect(controle.atual).toBeNull();
  });

  it("um erro sem código é um PDF inválido; o nome do erro diz só o motivo", async () => {
    const { leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    await enviar({ tipo: "pronto" });
    await enviar({ tipo: "erro", id: 1, mensagem: "InvalidPDFException: texto do PDF" });
    const erro = await resultado.catch((e: unknown) => e);
    expect(erro).toMatchObject({ codigo: "invalido", name: "ErroLeitorPdf_invalido" });
  });

  it("passados 90 s recusa com «tempo» e desmonta", async () => {
    const { leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    await enviar({ tipo: "pronto" });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(LIMITES_IMPORTACAO.msPdf + 1);
    });
    await expect(resultado).rejects.toMatchObject({ codigo: "tempo" });
    expect(controle.atual).toBeNull();
  });

  it("sem «pronto» a tempo, o leitor não arrancou", async () => {
    const { leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(MS_ARRANQUE + 1);
    });
    await expect(resultado).rejects.toMatchObject({ codigo: "arranque" });
    expect(controle.atual).toBeNull();
    expect(injetado).toEqual([]);
  });

  it("erro com id 0 (o pdf.js não carregou) é «arranque»", async () => {
    const { leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    await enviar({ tipo: "erro", id: 0, mensagem: "falhou" });
    await expect(resultado).rejects.toMatchObject({ codigo: "arranque" });
    expect(controle.atual).toBeNull();
  });

  it("o código do pdf.js que não carrega é «arranque» e a leitura seguinte tenta de novo", async () => {
    mockCodigo.mockRejectedValueOnce(new Error("sem recurso"));
    const { leitor } = await preparar();
    await expect(leitor().ler("QUJD")).rejects.toMatchObject({ codigo: "arranque" });
    expect(controle.montagens).toBe(0);
    await pedir(leitor);
    expect(controle.atual).not.toBeNull();
    await act(async () => leitor().cancelar());
  });

  it("o processo da WebView morto recusa com «processo»; a leitura seguinte volta a montar", async () => {
    const { leitor } = await preparar();
    const { r: primeira } = await pedir(leitor);
    await enviar({ tipo: "pronto" });
    await act(async () => controle.atual?.props.onContentProcessDidTerminate?.());
    await expect(primeira).rejects.toMatchObject({ codigo: "processo" });
    expect(controle.atual).toBeNull();

    injetado.length = 0;
    const { r: segunda } = await pedir(leitor);
    expect(controle.montagens).toBe(2);
    await enviar({ tipo: "pronto" });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
    });
    // O id da segunda leitura é outro, e as mensagens da primeira já não valem.
    await enviar({ tipo: "itens", id: 1, paginas: [] });
    expect(controle.atual).not.toBeNull();
    await enviar({ tipo: "itens", id: 2, paginas: pagina });
    await expect(segunda).resolves.toEqual(pagina);
  });

  it("cancelar() recusa com «cancelado», desmonta e deixa ler outra vez", async () => {
    const { leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    await act(async () => leitor().cancelar());
    await expect(resultado).rejects.toMatchObject({ codigo: "cancelado" });
    expect(controle.atual).toBeNull();
    // Nada se envia depois de cancelar, mesmo que o «pronto» chegue tarde.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(injetado).toEqual([]);
    await pedir(leitor);
    expect(controle.atual).not.toBeNull();
    await act(async () => leitor().cancelar());
  });

  it("cancelar a meio do envio pára os pedaços", async () => {
    const { leitor } = await preparar();
    const base64 = "QUJD".repeat((2.5 * 1024 * 1024) / 4);
    const { r: resultado } = await pedir(leitor, base64);
    await enviar({ tipo: "pronto" });
    // Só o primeiro pedaço saiu; a pausa entre pedaços deixa cancelar.
    expect(injetado.filter((c) => c.startsWith("window.pedacoPdf"))).toHaveLength(1);
    await act(async () => leitor().cancelar());
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(injetado.filter((c) => c.startsWith("window.pedacoPdf"))).toHaveLength(1);
    expect(injetado.some((c) => c.startsWith("window.lerPdf"))).toBe(false);
    await expect(resultado).rejects.toMatchObject({ codigo: "cancelado" });
  });

  it("desmontar o ecrã cancela a leitura", async () => {
    const { ecra, leitor } = await preparar();
    const { r: resultado } = await pedir(leitor);
    await ecra.unmount();
    await expect(resultado).rejects.toMatchObject({ codigo: "cancelado" });
  });

  it("uma segunda leitura enquanto há uma em curso é recusada («ocupado»)", async () => {
    const { leitor } = await preparar();
    await pedir(leitor);
    await expect(leitor().ler("QUJD")).rejects.toMatchObject({ codigo: "ocupado" });
    expect(controle.atual).not.toBeNull(); // a primeira continua
    await act(async () => leitor().cancelar());
  });

  it("a WebView leva as props fechadas: só about:blank, sem ficheiros, sem janelas, sem cache", async () => {
    const { leitor } = await preparar();
    await pedir(leitor);
    const p: Record<string, unknown> = controle.atual?.props ?? {};
    expect(p.originWhitelist).toEqual(["about:*"]);
    expect(p.allowFileAccess).toBe(false);
    expect(p.allowFileAccessFromFileURLs).toBe(false);
    expect(p.allowUniversalAccessFromFileURLs).toBe(false);
    expect(p.javaScriptCanOpenWindowsAutomatically).toBe(false);
    expect(p.cacheEnabled).toBe(false);
    expect(p.incognito).toBe(true);
    const deixa = p.onShouldStartLoadWithRequest as (r: { url: string }) => boolean;
    expect(deixa({ url: "about:blank" })).toBe(true);
    for (const url of [
      "https://exemplo.pt",
      "http://exemplo.pt",
      "file:///etc/passwd",
      "about:srcdoc",
      "blob:https://x/1",
      "data:text/html,x",
      "finapp-dev://registo/despesa",
    ]) {
      expect([url, deixa({ url })]).toEqual([url, false]);
    }
    await act(async () => leitor().cancelar());
  });
});
