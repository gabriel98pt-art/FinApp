// Exportar a Caixa de saída (P9d) com o outbox VERDADEIRO sobre um MMKV simulado que regista tudo o
// que se lê: prova que a exportação só toca nas chaves da quarentena e das cópias da conta com
// sessão (nunca na sessão do Firebase, que guarda tokens), que a cópia de uma caixa ilegível sai
// com a origem certa (confirma o formato das chaves do outbox) e que nada do que há no disco muda.
import { Share } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type * as AuthStore from "@partilhado/stores/authStore";
import type * as ConfirmarAcao from "../componentes/ConfirmarAcao";
import type * as Ecra from "./EcraCaixaDeSaida";

const mockDiscos = new Map<string, Map<string, string>>();
const mockLeituras: string[] = [];
const mockDisco = (id: string) => {
  if (!mockDiscos.has(id)) mockDiscos.set(id, new Map());
  return mockDiscos.get(id)!;
};
jest.mock("react-native-mmkv", () => ({
  createMMKV: ({ id }: { id: string }) => {
    const d = mockDisco(id);
    return {
      set: (k: string, v: string) => void d.set(k, String(v)),
      getString: (k: string) => {
        mockLeituras.push(`${id}:${k}`);
        return d.get(k);
      },
      remove: (k: string) => d.delete(k),
      clearAll: () => d.clear(),
    };
  },
}));
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "conta-1" } },
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("firebase/database", () => ({
  ref: () => ({}),
  update: () => new Promise<void>(() => {}),
  onValue: () => () => {},
  goOffline: jest.fn(),
  goOnline: jest.fn(),
}));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));

// Os módulos importam-se depois dos armazéns simulados (o outbox abre o MMKV ao carregar).
let useAuthStore: typeof AuthStore.useAuthStore;
let confirmarAcao: typeof ConfirmarAcao.confirmarAcao;
let EcraCaixaDeSaida: typeof Ecra.EcraCaixaDeSaida;
beforeAll(() => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  useAuthStore = require("@partilhado/stores/authStore").useAuthStore;
  confirmarAcao = require("../componentes/ConfirmarAcao").confirmarAcao;
  EcraCaixaDeSaida = require("./EcraCaixaDeSaida").EcraCaixaDeSaida;
  /* eslint-enable @typescript-eslint/no-require-imports */
});

const AGORA = Date.UTC(2026, 6, 17, 10, 0);
const QUARENTENA = [
  {
    id: "q1",
    criadoEm: Date.UTC(2026, 6, 15, 9, 30),
    patch: { "despesasCorrentes/k1": { descricao: "Café", valor: 250 } },
  },
];
const FILA_ILEGIVEL = "{nao json";
const SESSAO_FIREBASE = '{"uid":"conta-1","stsTokenManager":{"accessToken":"token-secreto"}}';

const instantaneo = () =>
  JSON.stringify(
    [...mockDiscos].map(([id, d]) => [id, [...d].sort(([a], [b]) => a.localeCompare(b))]),
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockDiscos.forEach((d) => d.clear()); // os armazéns já abertos guardam o seu mapa
  mockLeituras.length = 0;
  mockDisco("finapp-outbox").set("finapp_outbox_quarentena_conta-1", JSON.stringify(QUARENTENA));
  mockDisco("finapp-outbox").set("finapp_outbox_conta-1", FILA_ILEGIVEL);
  mockDisco("finapp-auth").set("firebase:authUser:chave:[DEFAULT]", SESSAO_FIREBASE);
  mockDisco("finapp-stores").set("finapp-cfg", '{"currency":"EUR"}');
  useAuthStore.setState({
    status: "autenticado",
    sessao: { uid: "conta-1", email: "ana@exemplo.pt" },
  });
  jest.spyOn(Date, "now").mockReturnValue(AGORA);
});
afterEach(() => jest.restoreAllMocks());

describe("Exportar a Caixa de saída com o outbox verdadeiro", () => {
  it("lê só a quarentena e as cópias, não toca em nada e não deixa sair uid, e-mail nem tokens", async () => {
    const partilhar = jest
      .spyOn(Share, "share")
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    jest.mocked(confirmarAcao).mockResolvedValueOnce(true);
    await render(<EcraCaixaDeSaida />);
    const disco = instantaneo();
    mockLeituras.length = 0;

    await fireEvent.press(screen.getByText("Exportar"));
    await act(async () => {});

    // Só chaves da caixa de saída desta conta (a fila é lida pelo contador do ecrã, que se redesenha),
    // nunca a sessão do Firebase nem os espelhos.
    const lidas = [...new Set(mockLeituras)].sort();
    expect(lidas).toEqual([
      "finapp-outbox:finapp_outbox_conta-1",
      "finapp-outbox:finapp_outbox_copias_conta-1",
      "finapp-outbox:finapp_outbox_quarentena_conta-1",
    ]);
    expect(instantaneo()).toBe(disco);

    expect(partilhar).toHaveBeenCalledTimes(1);
    const { message } = partilhar.mock.calls[0][0];
    const obj = JSON.parse(message ?? "") as {
      quarentena: { descricao: string[] }[];
      copiasBrutas: { origem: string; guardadoEm: string; bruto: string }[];
    };
    expect(obj.quarentena.map((q) => q.descricao)).toEqual([["Despesa: Café (€ 2,50)"]]);
    expect(obj.copiasBrutas).toEqual([
      { origem: "fila", guardadoEm: "2026-07-17T10:00:00.000Z", bruto: FILA_ILEGIVEL },
    ]);
    for (const proibido of [
      "conta-1",
      "ana@exemplo.pt",
      "finapp_outbox_",
      "token",
      "firebase:",
      "chave",
    ]) {
      expect(message).not.toContain(proibido);
    }
  });
});
