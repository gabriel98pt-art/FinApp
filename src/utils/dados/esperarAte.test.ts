import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { esperarAte, LIMITE_ESPERA_MS } from "./esperarAte";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("esperarAte", () => {
  test("resolvida a tempo: ok", async () => {
    await expect(esperarAte(Promise.resolve())).resolves.toBe("ok");
  });

  test("rejeitada a tempo: lança o erro", async () => {
    await expect(esperarAte(Promise.reject(new Error("x")))).rejects.toThrow("x");
  });

  test("passado o limite: pendente, e a promessa continua a correr", async () => {
    let terminar: () => void = () => {};
    const lenta = new Promise<void>((r) => (terminar = r));
    const espera = esperarAte(lenta);
    await vi.advanceTimersByTimeAsync(LIMITE_ESPERA_MS);
    await expect(espera).resolves.toBe("pendente");
    terminar();
    await expect(lenta).resolves.toBeUndefined();
  });

  test("respeita um limite próprio", async () => {
    const espera = esperarAte(new Promise(() => {}), 50);
    await vi.advanceTimersByTimeAsync(50);
    await expect(espera).resolves.toBe("pendente");
  });
});
