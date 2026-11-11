import { ATRASO_SEM_LIGACAO_MS, observarLigacao } from "./ligacao";

type Sucesso = (snap: { val: () => unknown }) => void;
const mockObservadores = new Map<string, { sucesso: Sucesso; erro?: (e: Error) => void }>();

jest.mock("@partilhado/services/firebase", () => ({ db: {} }));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  onValue: (r: { caminho: string }, sucesso: Sucesso, erro?: (e: Error) => void) => {
    mockObservadores.set(r.caminho, { sucesso, erro });
    return () => mockObservadores.delete(r.caminho);
  },
}));

const emitir = (valor: unknown) =>
  mockObservadores.get(".info/connected")!.sucesso({ val: () => valor });

describe("observarLigacao", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockObservadores.clear();
  });
  afterEach(() => jest.useRealTimers());

  it("lê só `.info/connected` e avisa logo quando há ligação", () => {
    const aoMudar = jest.fn();
    observarLigacao(aoMudar);
    expect([...mockObservadores.keys()]).toEqual([".info/connected"]);
    emitir(true);
    expect(aoMudar).toHaveBeenCalledWith(true);
  });

  it("só diz que não há ligação depois do atraso (o arranque não pisca)", () => {
    const aoMudar = jest.fn();
    observarLigacao(aoMudar);
    emitir(false);
    jest.advanceTimersByTime(ATRASO_SEM_LIGACAO_MS - 1);
    expect(aoMudar).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(aoMudar).toHaveBeenCalledWith(false);
  });

  it("a ligação que volta dentro do atraso cancela o aviso", () => {
    const aoMudar = jest.fn();
    observarLigacao(aoMudar);
    emitir(false);
    jest.advanceTimersByTime(1000);
    emitir(true);
    jest.advanceTimersByTime(ATRASO_SEM_LIGACAO_MS);
    expect(aoMudar).toHaveBeenCalledTimes(1);
    expect(aoMudar).toHaveBeenCalledWith(true);
  });

  it("um erro conta como sem ligação e parar cancela tudo", () => {
    const aoMudar = jest.fn();
    const parar = observarLigacao(aoMudar);
    mockObservadores.get(".info/connected")!.erro!(new Error("recusado"));
    parar();
    jest.advanceTimersByTime(ATRASO_SEM_LIGACAO_MS);
    expect(aoMudar).not.toHaveBeenCalled();
    expect(mockObservadores.size).toBe(0);
  });
});
