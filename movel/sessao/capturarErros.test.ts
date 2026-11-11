import { capturarErros, type GestorDeErros, type RastreioDePromessas } from "./capturarErros";

function gestorFalso() {
  const original = jest.fn();
  let atual: (erro: Error, fatal?: boolean) => void = original;
  const gestor: GestorDeErros = {
    getGlobalHandler: () => atual,
    setGlobalHandler: (m) => {
      atual = m;
    },
  };
  return { gestor, original, disparar: (e: Error, fatal?: boolean) => atual(e, fatal) };
}

function hermesFalso() {
  let onUnhandled: (id: number, erro: unknown) => void = () => {};
  const hermes: RastreioDePromessas = {
    enablePromiseRejectionTracker: (o) => {
      onUnhandled = o.onUnhandled;
    },
  };
  return { hermes, rejeitar: (e: unknown) => onUnhandled(1, e) };
}

describe("capturarErros", () => {
  it("grava a exceção solta com a pilha e deixa o manipulador de baixo fazer o que fazia", () => {
    const { gestor, original, disparar } = gestorFalso();
    const gravar = jest.fn();
    capturarErros(gravar, { gestor, emDesenvolvimento: false });
    const erro = new Error("rebentou");
    disparar(erro, true);
    expect(gravar).toHaveBeenCalledWith("rebentou", erro.stack);
    expect(original).toHaveBeenCalledWith(erro, true);
  });

  it("promessa rejeitada sem catch é gravada (texto, se não for um Error)", () => {
    const { gestor } = gestorFalso();
    const { hermes, rejeitar } = hermesFalso();
    const gravar = jest.fn();
    capturarErros(gravar, { gestor, hermes, emDesenvolvimento: false });
    rejeitar("só texto");
    expect(gravar).toHaveBeenCalledWith("só texto", undefined);
  });

  it("em desenvolvimento não mexe no rastreio de promessas do React Native", () => {
    const { gestor } = gestorFalso();
    const enable = jest.fn();
    capturarErros(jest.fn(), {
      gestor,
      hermes: { enablePromiseRejectionTracker: enable },
      emDesenvolvimento: true,
    });
    expect(enable).not.toHaveBeenCalled();
  });

  it("sem rastreio no motor (HermesInternal ausente) não rebenta", () => {
    const { gestor } = gestorFalso();
    expect(() => capturarErros(jest.fn(), { gestor, emDesenvolvimento: false })).not.toThrow();
  });

  it("depois de desligar repõe o manipulador e ignora o que o rastreio ainda apanhe", () => {
    const { gestor, original, disparar } = gestorFalso();
    const { hermes, rejeitar } = hermesFalso();
    const gravar = jest.fn();
    const desligar = capturarErros(gravar, { gestor, hermes, emDesenvolvimento: false });
    desligar();
    disparar(new Error("depois"));
    rejeitar(new Error("tarde"));
    expect(gravar).not.toHaveBeenCalled();
    expect(original).toHaveBeenCalledTimes(1);
  });
});
