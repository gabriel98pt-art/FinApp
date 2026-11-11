import { afterEach, describe, expect, it, vi } from "vitest";
import { localAtual } from "./localAtual";

describe("localAtual", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sem window devolve vazio", () => {
    vi.stubGlobal("window", undefined);
    expect(localAtual()).toBe("");
  });

  it("window sem location (React Native) devolve vazio", () => {
    vi.stubGlobal("window", {});
    expect(localAtual()).toBe("");
  });

  it("com window devolve o href", () => {
    vi.stubGlobal("window", { location: { href: "https://x.pt/a" } });
    expect(localAtual()).toBe("https://x.pt/a");
  });
});
