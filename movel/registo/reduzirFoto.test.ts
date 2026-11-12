// Escolher e reduzir a foto de perfil (P9g). O seletor e o manipulador de imagens são simulados (são
// módulos nativos); a lógica partilhada (`recorteQuadrado`, `comprimirAteCaber`, `QUALIDADES`,
// `fotoValida`) corre a sério. Um JPEG «pequeno» cabe nos 30 KB; o «grande» não.
import { registrarErro } from "@partilhado/services/erroService";
import { ORIGEM_MAX_BYTES, QUALIDADES } from "@partilhado/utils/dados/imagem";
import {
  ErroDeFoto,
  escolherEReduzirFoto,
  MSG_IMAGEM_GRANDE,
  MSG_IMAGEM_ILEGIVEL,
  MSG_IMAGEM_PESADA,
} from "./reduzirFoto";

const mockPicker = jest.fn();
const mockManipular = jest.fn();
const mockCortar = jest.fn();
const mockRedimensionar = jest.fn();
const mockRenderizar = jest.fn();
const mockGravar = jest.fn();
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: (...a: unknown[]) => mockPicker(...a),
}));
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: { manipulate: (...a: unknown[]) => mockManipular(...a) },
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));

const UID = "A";
const PEQUENO = "/9j/4AAQSkZJRgABAQ";
// 41 100 caracteres de base64 são ~30 825 bytes: passa dos 30 KB (30 720).
const GRANDE = "A".repeat(41_100);

const escolher = (extra: Record<string, unknown> = {}) =>
  mockPicker.mockResolvedValue({
    canceled: false,
    assets: [{ uri: "file:///cache/escolhida.heic", width: 4000, height: 3000, ...extra }],
  });

/** Um erro de `ErroDeFoto` com a frase certa. */
async function recusa(): Promise<string> {
  try {
    await escolherEReduzirFoto(UID);
  } catch (e) {
    expect(e).toBeInstanceOf(ErroDeFoto);
    return (e as ErroDeFoto).message;
  }
  throw new Error("devia ter recusado");
}

beforeEach(() => {
  jest.clearAllMocks();
  const contexto = { crop: mockCortar, resize: mockRedimensionar, renderAsync: mockRenderizar };
  mockManipular.mockReturnValue(contexto);
  mockCortar.mockReturnValue(contexto);
  mockRedimensionar.mockReturnValue(contexto);
  mockRenderizar.mockResolvedValue({ saveAsync: mockGravar });
  mockGravar.mockResolvedValue({ uri: "file:///cache/nova.jpg", base64: PEQUENO });
  escolher();
});

describe("escolherEReduzirFoto", () => {
  it("abre só a galeria de imagens, quadrada, e cancelar dá null sem tocar no manipulador", async () => {
    mockPicker.mockResolvedValue({ canceled: true, assets: null });
    expect(await escolherEReduzirFoto(UID)).toBeNull();
    expect(mockPicker).toHaveBeenCalledWith({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    expect(mockManipular).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("4000×3000 recorta o quadrado do meio e reduz para 200×200, renderizando uma só vez", async () => {
    await escolherEReduzirFoto(UID);
    expect(mockManipular).toHaveBeenCalledWith("file:///cache/escolhida.heic");
    expect(mockCortar).toHaveBeenCalledWith({
      originX: 500,
      originY: 0,
      width: 3000,
      height: 3000,
    });
    expect(mockRedimensionar).toHaveBeenCalledWith({ width: 200, height: 200 });
    expect(mockRenderizar).toHaveBeenCalledTimes(1);
  });

  it("3000×4000 corta em cima e em baixo; uma fração arredonda-se para baixo", async () => {
    escolher({ width: 3000, height: 4000 });
    await escolherEReduzirFoto(UID);
    expect(mockCortar).toHaveBeenLastCalledWith({
      originX: 0,
      originY: 500,
      width: 3000,
      height: 3000,
    });
    escolher({ width: 3001, height: 3000 });
    await escolherEReduzirFoto(UID);
    expect(mockCortar).toHaveBeenLastCalledWith({
      originX: 0,
      originY: 0,
      width: 3000,
      height: 3000,
    });
  });

  it("devolve o JPEG como data URL quando cabe à primeira", async () => {
    expect(await escolherEReduzirFoto(UID)).toBe(`data:image/jpeg;base64,${PEQUENO}`);
    expect(mockGravar).toHaveBeenCalledTimes(1);
    expect(mockGravar).toHaveBeenCalledWith({ format: "jpeg", compress: 0.85, base64: true });
  });

  it("as duas primeiras grandes demais e a terceira cabe: devolve a terceira, pedidas 0.85, 0.75, 0.65", async () => {
    mockGravar
      .mockResolvedValueOnce({ uri: "a", base64: GRANDE })
      .mockResolvedValueOnce({ uri: "b", base64: GRANDE })
      .mockResolvedValueOnce({ uri: "c", base64: PEQUENO });
    expect(await escolherEReduzirFoto(UID)).toBe(`data:image/jpeg;base64,${PEQUENO}`);
    expect(mockGravar.mock.calls.map(([o]) => o.compress)).toEqual([0.85, 0.75, 0.65]);
    expect(mockRenderizar).toHaveBeenCalledTimes(1);
  });

  it("usa as MESMAS qualidades da web, na mesma ordem", async () => {
    expect(QUALIDADES).toEqual([0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25]);
    mockGravar.mockResolvedValue({ uri: "a", base64: GRANDE });
    await recusa();
    expect(mockGravar.mock.calls.map(([o]) => o.compress)).toEqual([
      0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25,
    ]);
  });

  it("nenhuma qualidade cabe: a frase certa, sem erros_app", async () => {
    mockGravar.mockResolvedValue({ uri: "a", base64: GRANDE });
    expect(await recusa()).toBe(MSG_IMAGEM_PESADA);
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("o resultado que não passa a validação final (não é base64) é recusado", async () => {
    mockGravar.mockResolvedValue({ uri: "a", base64: "@@@@" });
    expect(await recusa()).toBe(MSG_IMAGEM_PESADA);
  });

  it("tira quebras de linha ao base64", async () => {
    mockGravar.mockResolvedValue({
      uri: "a",
      base64: `${PEQUENO.slice(0, 8)}\n${PEQUENO.slice(8)}`,
    });
    expect(await escolherEReduzirFoto(UID)).toBe(`data:image/jpeg;base64,${PEQUENO}`);
  });

  it("16 MB de origem recusa ANTES de manipular; o limite exato e o tamanho desconhecido passam", async () => {
    escolher({ fileSize: 16 * 1024 * 1024 });
    expect(await recusa()).toBe(MSG_IMAGEM_GRANDE);
    expect(mockManipular).not.toHaveBeenCalled();
    escolher({ fileSize: ORIGEM_MAX_BYTES });
    expect(await escolherEReduzirFoto(UID)).not.toBeNull();
    escolher({ fileSize: undefined });
    expect(await escolherEReduzirFoto(UID)).not.toBeNull();
  });

  it("o manipulador a lançar: a frase, e o TIPO do erro (não o caminho) vai para erros_app", async () => {
    mockRenderizar.mockRejectedValue(new TypeError("falhou file:///cache/escolhida.heic"));
    expect(await recusa()).toBe(MSG_IMAGEM_ILEGIVEL);
    expect(registrarErro).toHaveBeenCalledTimes(1);
    const [uid, erro] = jest.mocked(registrarErro).mock.calls[0];
    expect(uid).toBe(UID);
    expect(erro.mensagem).toBe("Foto: ler a imagem falhou (TypeError)");
  });

  it("guardar o JPEG a falhar, sem base64, ou o seletor a lançar: a mesma frase e erros_app", async () => {
    mockGravar.mockRejectedValue(new Error("disco cheio"));
    expect(await recusa()).toBe(MSG_IMAGEM_ILEGIVEL);
    mockGravar.mockResolvedValue({ uri: "a" });
    expect(await recusa()).toBe(MSG_IMAGEM_ILEGIVEL);
    mockPicker.mockRejectedValue(new Error("sem acesso"));
    expect(await recusa()).toBe(MSG_IMAGEM_ILEGIVEL);
    expect(registrarErro).toHaveBeenCalledTimes(3);
  });
});
