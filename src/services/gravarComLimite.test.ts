// Registo sem rede na app nativa: espera até ao limite; dentro dele o erro volta a quem chama;
// depois dele a gravação fica pendente (guardada no telemóvel) e uma recusa tardia só se regista e
// avisa. Na web (sem caixa) espera sem limite, como sempre.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useToastStore } from "../stores/toastStore";
import { LIMITE_ESPERA_MS } from "../utils/dados/esperarAte";
import { MSG_PENDENTE, MSG_RECUSADO } from "../utils/dados/erroDados";

let comCaixa = true;
let ligado: boolean | null = true;
let sessao: string | null = "u1";

vi.mock("./plataformaOutbox", () => ({ armazem: () => (comCaixa ? {} : null) }));
vi.mock("./outbox", () => ({ estaLigado: () => ligado }));
vi.mock("./firebase", () => ({
  auth: {
    get currentUser() {
      return sessao ? { uid: sessao } : null;
    },
  },
}));
const registrarErro = vi.fn(async () => {});
vi.mock("./erroService", () => ({
  registrarErro: (...a: unknown[]) => registrarErro(...(a as [])),
}));

const { gravarComLimite } = await import("./gravarComLimite");

const mensagem = () => useToastStore.getState().mensagem;
const recusa = () => Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" });
const semRede = () => Object.assign(new Error("UNAVAILABLE"), { code: "UNAVAILABLE" });
const passarOLimite = () => vi.advanceTimersByTimeAsync(LIMITE_ESPERA_MS);

beforeEach(() => {
  vi.useFakeTimers();
  comCaixa = true;
  ligado = true;
  sessao = "u1";
  registrarErro.mockClear();
  useToastStore.setState({ mensagem: "", visivel: false });
});
afterEach(() => vi.useRealTimers());

describe("na nativa (com caixa de saída)", () => {
  test("confirmada a tempo: o aviso de sempre", async () => {
    await gravarComLimite("u1", Promise.resolve(), "Despesa registada");
    expect(mensagem()).toBe("Despesa registada");
    expect(registrarErro).not.toHaveBeenCalled();
  });

  test("recusada a tempo: lança o erro, sem aviso nem registo (a folha trata)", async () => {
    const erro = recusa();
    await expect(gravarComLimite("u1", Promise.reject(erro), "Despesa registada")).rejects.toBe(
      erro,
    );
    expect(mensagem()).toBe("");
    expect(registrarErro).not.toHaveBeenCalled();
  });

  test("sem rede: passado o limite a folha fecha com o aviso de guardado no telemóvel", async () => {
    ligado = false;
    const feito = gravarComLimite("u1", new Promise(() => {}), "Despesa registada");
    await passarOLimite();
    await feito;
    expect(mensagem()).toBe(MSG_PENDENTE);
  });

  test("devagar mas com ligação: passado o limite diz o aviso normal", async () => {
    const feito = gravarComLimite("u1", new Promise(() => {}), "Despesa registada");
    await passarOLimite();
    await feito;
    expect(mensagem()).toBe("Despesa registada");
  });

  test("recusa definitiva depois do limite: regista o erro e avisa", async () => {
    let falhar: (e: Error) => void = () => {};
    const escrita = new Promise<void>((_, rejeitar) => (falhar = rejeitar));
    const feito = gravarComLimite("u1", escrita, "Despesa registada");
    await passarOLimite();
    await feito;
    falhar(recusa());
    await vi.advanceTimersByTimeAsync(0);
    expect(registrarErro).toHaveBeenCalledTimes(1);
    expect(mensagem()).toBe(MSG_RECUSADO);
  });

  test("falha de rede depois do limite: não diz que o servidor recusou", async () => {
    let falhar: (e: Error) => void = () => {};
    const escrita = new Promise<void>((_, rejeitar) => (falhar = rejeitar));
    const feito = gravarComLimite("u1", escrita, "Despesa registada");
    await passarOLimite();
    await feito;
    falhar(semRede());
    await vi.advanceTimersByTimeAsync(0);
    expect(mensagem()).not.toBe(MSG_RECUSADO);
    expect(mensagem()).toContain("guardado no telemóvel");
  });

  test("avisar pode ser outro (com Desfazer)", async () => {
    const avisar = vi.fn();
    await gravarComLimite("u1", Promise.resolve(), "Feito", avisar);
    expect(avisar).toHaveBeenCalledWith("Feito");
  });
});

describe("na web (sem caixa): como sempre", () => {
  beforeEach(() => {
    comCaixa = false;
  });

  test("espera pela escrita SEM limite e só então avisa", async () => {
    let terminar: () => void = () => {};
    const escrita = new Promise<void>((r) => (terminar = r));
    const feito = gravarComLimite("u1", escrita, "Registado");
    await vi.advanceTimersByTimeAsync(LIMITE_ESPERA_MS * 5);
    expect(mensagem()).toBe("");
    terminar();
    await feito;
    expect(mensagem()).toBe("Registado");
  });

  test("a rejeição volta a quem chamou, mesmo depois de muito tempo", async () => {
    let falhar: (e: Error) => void = () => {};
    const escrita = new Promise<void>((_, rejeitar) => (falhar = rejeitar));
    const feito = expect(gravarComLimite("u1", escrita, "Registado")).rejects.toThrow(
      "UNAVAILABLE",
    );
    await vi.advanceTimersByTimeAsync(LIMITE_ESPERA_MS * 5);
    falhar(semRede());
    await feito;
    expect(registrarErro).not.toHaveBeenCalled();
  });
});
