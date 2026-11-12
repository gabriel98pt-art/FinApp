// Segurança do Copiloto LOCAL (P7e): a pergunta é dado da pessoa e a resposta sai só da conta que já
// está no aparelho. Provas:
//  - `fetch` nunca é chamado (nenhuma pergunta vai para a rede, nem a que o Copiloto não sabe);
//  - nada em `movel/` importa o serviço da IA da web (a IA é a fase P7f);
//  - os ficheiros do Copiloto não usam HTML, WebView, fetch nem armazenamento próprio;
//  - a pergunta não chega ao toast, a `erros_app` nem ao disco (MMKV), mesmo com um erro a responder
//    e com a app a ir para segundo plano (o momento em que as stores se gravam).
import fs from "node:fs";
import path from "node:path";
import { AppState } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { fixarRelogio } from "./dadosDeTeste";
import { carregarContaExemplo } from "./dadosDeTeste";
import FolhaCopiloto from "./FolhaCopiloto";
import { useConversaCopiloto } from "./useConversaCopiloto";

// Os discos (um por armazém MMKV) vivem na `globalThis`: o MMKV abre-se ao importar os módulos, antes
// de qualquer variável deste ficheiro existir.
type Discos = Map<string, Map<string, string>>;
const discos = (): Discos => {
  const g = globalThis as unknown as { __discosMmkv?: Discos };
  return (g.__discosMmkv ??= new Map());
};
jest.mock("react-native-mmkv", () => ({
  createMMKV: ({ id }: { id: string }) => {
    const g = globalThis as unknown as { __discosMmkv?: Discos };
    const todos = (g.__discosMmkv ??= new Map());
    if (!todos.has(id)) todos.set(id, new Map());
    const d = todos.get(id)!;
    return {
      set: (k: string, v: string) => void d.set(k, String(v)),
      getString: (k: string) => d.get(k),
      remove: (k: string) => d.delete(k),
      clearAll: () => d.clear(),
    };
  },
}));
const mockRegistarErro = jest.fn<Promise<void>, unknown[]>(async () => {});
jest.mock("@partilhado/services/erroService", () => ({
  registrarErro: (...a: unknown[]) => mockRegistarErro(...a),
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockResponder = jest.fn<unknown, unknown[]>();
jest.mock("@partilhado/utils/analise/respostaLocal", () => {
  const real = jest.requireActual("@partilhado/utils/analise/respostaLocal");
  return { ...real, responderLocal: (...a: unknown[]) => mockResponder(...a) };
});
jest.mock("../componentes/BottomSheet", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; children: unknown }) =>
      props.aberta ? <View>{props.children as never}</View> : null,
  };
});

function Folha() {
  const conversa = useConversaCopiloto();
  return <FolhaCopiloto aberta aoFechar={() => {}} conversa={conversa} />;
}

const PERGUNTA_SECRETA = "quanto devo ao banco zqsegredo9?";

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  discos().forEach((d) => d.clear());
  mockResponder.mockImplementation(
    jest.requireActual("@partilhado/utils/analise/respostaLocal").responderLocal,
  );
  carregarContaExemplo();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("o Copiloto local nunca usa a rede", () => {
  it("fetch não é chamado, nem para uma pergunta que a camada local não sabe", async () => {
    const fetchFalso = jest.fn();
    const original = global.fetch;
    global.fetch = fetchFalso as unknown as typeof fetch;
    try {
      await render(<Folha />);
      for (const p of ["qual meu saldo?", "o que eu devo fazer?", PERGUNTA_SECRETA, "xyzzy"]) {
        await fireEvent.changeText(screen.getByLabelText("Pergunta ao Copiloto"), p);
        await fireEvent.press(screen.getByRole("button", { name: "Perguntar" }));
      }
      expect(screen.getAllByTestId(/^resposta-/)).toHaveLength(4);
      expect(fetchFalso).not.toHaveBeenCalled();
    } finally {
      global.fetch = original;
    }
  });
});

/** Todos os ficheiros de código de `movel/` (fora dos gerados e das dependências). */
function ficheirosDeCodigo(pasta: string): string[] {
  const ignorados = new Set(["node_modules", "build", "ios", "android", "dist", ".expo", "assets"]);
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
    const caminho = path.join(pasta, e.name);
    if (e.isDirectory()) return ignorados.has(e.name) ? [] : ficheirosDeCodigo(caminho);
    return /\.(ts|tsx)$/.test(e.name) ? [caminho] : [];
  });
}

describe("o código do Copiloto na app nativa", () => {
  const raiz = path.resolve(__dirname, "..");

  it("nada em movel/ importa o serviço da IA (é a fase P7f)", () => {
    // O nome parte-se para este ficheiro não se achar a si próprio.
    const servico = ["copiloto", "IA"].join("");
    const achados = ficheirosDeCodigo(raiz).filter((f) =>
      fs.readFileSync(f, "utf8").includes(`services/${servico}`),
    );
    expect(achados).toEqual([]);
  });

  it("a folha, a conversa e a ação não usam HTML, WebView, fetch nem armazenamento", () => {
    const proibidos = [
      "dangerouslySetInnerHTML",
      "WebView",
      "fetch(",
      "mmkv",
      "AsyncStorage",
      "localStorage",
    ];
    for (const f of [
      "ecras/FolhaCopiloto.tsx",
      "ecras/useConversaCopiloto.ts",
      "registo/acoesCopiloto.ts",
    ]) {
      const codigo = fs
        .readFileSync(path.join(raiz, f), "utf8")
        .split("\n")
        .filter((l) => !l.trim().startsWith("//"))
        .join("\n");
      for (const p of proibidos)
        expect({ f, p, achado: codigo.toLowerCase().includes(p.toLowerCase()) }).toEqual({
          f,
          p,
          achado: false,
        });
    }
  });
});

describe("a pergunta não sai da conversa", () => {
  it("não chega ao toast, a erros_app nem ao disco, mesmo com um erro e com a app em segundo plano", async () => {
    await render(<Folha />);
    const perguntar = async (p: string) => {
      await fireEvent.changeText(screen.getByLabelText("Pergunta ao Copiloto"), p);
      await fireEvent.press(screen.getByRole("button", { name: "Perguntar" }));
    };
    await perguntar(PERGUNTA_SECRETA);
    mockResponder.mockImplementationOnce(() => {
      throw new Error(`rebentou com ${PERGUNTA_SECRETA}`);
    });
    await perguntar(PERGUNTA_SECRETA);
    expect(screen.getAllByTestId(/^resposta-/)).toHaveLength(2);

    // A app vai para segundo plano: é quando as stores se gravam no MMKV.
    await act(async () => {
      (AppState as unknown as { emit?: (e: string, v: string) => void }).emit?.(
        "change",
        "background",
      );
    });
    useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });

    expect(mockRegistarErro).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockRegistarErro.mock.calls)).not.toContain("zqsegredo9");
    expect(JSON.stringify((mostrarToast as jest.Mock).mock.calls)).not.toContain("zqsegredo9");
    const disco = [...discos().values()].flatMap((d) => [...d.entries()]);
    // O teste só vale se a gravação aconteceu: as stores da conta chegaram ao disco.
    expect(disco.length).toBeGreaterThan(0);
    expect(JSON.stringify(disco)).not.toContain("zqsegredo9");
  });
});
