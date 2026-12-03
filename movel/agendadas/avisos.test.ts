import type { Agendada } from "./agendadas";

// Mock novo do módulo nativo, só deste teste (o módulo real precisa do telemóvel).
const mockN = {
  permissao: { granted: true, canAskAgain: true },
  agendados: [] as { identifier: string }[],
  chamadas: [] as string[],
  novos: [] as { identifier: string; content: { title: string; body: string }; trigger: unknown }[],
};
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(async () => mockN.permissao),
  requestPermissionsAsync: jest.fn(async () => {
    mockN.chamadas.push("pedir");
    return { granted: true, canAskAgain: true };
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => mockN.agendados),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockN.chamadas.push(`cancelar ${id}`);
  }),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {
    mockN.chamadas.push("cancelar tudo");
  }),
  scheduleNotificationAsync: jest.fn(
    async (r: {
      identifier: string;
      content: { title: string; body: string };
      trigger: unknown;
    }) => {
      mockN.novos.push(r);
      return r.identifier;
    },
  ),
}));

import {
  cancelarAvisos,
  lerLicenca,
  pedirLicencaSePorDecidir,
  prepararAvisos,
  reconciliarAvisos,
} from "./avisos";

const futura = (id: string, data: string): Agendada => ({
  id,
  tipo: "despesa",
  descricao: `Item ${id}`,
  valor: 2500,
  data,
  etiqueta: "Casa",
  conta: "",
  criadoEm: 1,
});

beforeAll(() =>
  jest.useFakeTimers({ now: new Date(2026, 11, 3, 8, 0), doNotFake: ["nextTick", "setImmediate"] }),
);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mockN.permissao = { granted: true, canAskAgain: true };
  mockN.agendados = [];
  mockN.chamadas = [];
  mockN.novos = [];
});

describe("licença", () => {
  it("lê concedida, por decidir e recusada", async () => {
    expect(await lerLicenca()).toBe("concedida");
    mockN.permissao = { granted: false, canAskAgain: true };
    expect(await lerLicenca()).toBe("por-decidir");
    mockN.permissao = { granted: false, canAskAgain: false };
    expect(await lerLicenca()).toBe("recusada");
  });

  it("só pede quando está por decidir (nunca a quem já recusou ou aceitou)", async () => {
    await pedirLicencaSePorDecidir();
    mockN.permissao = { granted: false, canAskAgain: false };
    await pedirLicencaSePorDecidir();
    expect(mockN.chamadas).toEqual([]);
    mockN.permissao = { granted: false, canAskAgain: true };
    await pedirLicencaSePorDecidir();
    expect(mockN.chamadas).toEqual(["pedir"]);
  });

  it("prepara o aviso com a app aberta uma só vez", async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const N = require("expo-notifications");
    await prepararAvisos();
    await prepararAvisos();
    expect(N.setNotificationHandler).toHaveBeenCalledTimes(1);
  });
});

describe("reconciliarAvisos", () => {
  it("cancela só os `agendada-*` e agenda os futuros às 9h", async () => {
    mockN.agendados = [{ identifier: "agendada-velho" }, { identifier: "outra-coisa" }];
    await reconciliarAvisos([futura("a", "2026-12-20")], "EUR", jest.fn());
    expect(mockN.chamadas).toEqual(["cancelar agendada-velho"]);
    expect(mockN.novos).toHaveLength(1);
    expect(mockN.novos[0].identifier).toBe("agendada-a");
    expect(mockN.novos[0].content.title).toBe("Confirmar lançamento");
    expect(mockN.novos[0].trigger).toEqual({ type: "date", date: new Date(2026, 11, 20, 9, 0, 0) });
  });

  it("sem licença não agenda nem cancela nada: tudo fica só no sino", async () => {
    mockN.permissao = { granted: false, canAskAgain: false };
    await reconciliarAvisos([futura("a", "2026-12-20")], "EUR", jest.fn());
    expect(mockN.novos).toEqual([]);
    expect(mockN.chamadas).toEqual([]);
  });

  it("agenda no máximo 60 mesmo com mais agendados", async () => {
    const lista = Array.from({ length: 70 }, (_, i) =>
      futura(`i${i}`, `2027-0${1 + (i % 9)}-${String((i % 27) + 1).padStart(2, "0")}`),
    );
    await reconciliarAvisos(lista, "EUR", jest.fn());
    expect(mockN.novos).toHaveLength(60);
  });

  it("um erro do sistema vai para quem chamou e nunca lança", async () => {
    mockN.permissao = null as never;
    const aoErro = jest.fn();
    await expect(
      reconciliarAvisos([futura("a", "2026-12-20")], "EUR", aoErro),
    ).resolves.toBeUndefined();
    expect(aoErro).toHaveBeenCalledTimes(1);
  });
});

describe("cancelarAvisos", () => {
  it("sair da conta chama cancelAllScheduledNotificationsAsync", async () => {
    await cancelarAvisos(jest.fn());
    expect(mockN.chamadas).toEqual(["cancelar tudo"]);
  });
});
