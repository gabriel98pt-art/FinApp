// @vitest-environment jsdom

// Paridade da ESCRITA das Cores do aplicativo (fase P9c), lado da web: o `PainelCoresApp` de
// verdade, os serviços a sério e só o ponto de escrita simulado. O pacote que chega tem de ser,
// byte a byte, o de `testes/casosCoresApp.ts`, escrito à mão e igual ao que a app nativa grava com
// os mesmos casos (`movel/ecras/EcraCoresApp.test.tsx`) e ao que os serviços dão sozinhos
// (`services/coresApp.test.ts`). Os casos `forcado` pedem um valor que o painel nunca oferece: a
// web não os consegue pedir; confere-se que nada se grava e que a cor que reprova o contraste fica
// desligada («contraste insuficiente»).

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CORES_CATEGORIA } from "../constants/aparenciaCategoria";
import { canonico } from "../testes/casosParcelasEscrita";
import { CASOS_ESCRITA_CORES_APP, type CasoEscritaCoresApp } from "../testes/casosCoresApp";
import type { ConfigConta, TokenCorApp } from "../types";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import { ROTULO_TOKEN } from "../hooks/useAplicarCoresPersonalizadas";
import { useThemeStore } from "../stores/themeStore";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({ onValue: vi.fn(), ref: () => ({}), update: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
const snapshotHistorico = vi.hoisted(() => vi.fn());
vi.mock("../stores/historicoStore", async (original) => ({
  ...(await original<typeof import("../stores/historicoStore")>()),
  snapshotHistorico,
}));
vi.mock("../services/outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub = "") => {
    pacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
    );
  },
}));
const mostrarToast = vi.hoisted(() => vi.fn());
vi.mock("../stores/toastStore", async (original) => ({
  ...(await original<typeof import("../stores/toastStore")>()),
  mostrarToast,
}));

const PainelCoresApp = (await import("./PainelCoresApp")).default;

// Os fundos dos cartões de cada tema (`--s1` e `--s2` de `tokens.css`): o painel mede o contraste
// contra o que lê do `<html>`, e o jsdom não carrega o CSS.
const FUNDOS = { dark: ["#2a201a", "#332820"], light: ["#fffaf5", "#f4eadf"] } as const;

beforeEach(() => {
  pacotes.length = 0;
  mostrarToast.mockClear();
  snapshotHistorico.mockClear();
});
afterEach(() => {
  document.documentElement.removeAttribute("style");
  useThemeStore.setState({ theme: "system" });
});

function montar(c: CasoEscritaCoresApp) {
  const tema = c.modo === "light" ? "light" : "dark";
  useThemeStore.setState({ theme: tema });
  const estilo = document.documentElement.style;
  estilo.setProperty("--s1", FUNDOS[tema][0]);
  estilo.setProperty("--s2", FUNDOS[tema][1]);
  const cfg: ConfigConta = { ...CONFIG_PADRAO, coresApp: c.ajuste };
  render(<PainelCoresApp aberta aoFechar={() => {}} cfg={cfg} uid="u1" />);
}

const rotulo = (token: string) => ROTULO_TOKEN[token as TokenCorApp];

describe("paridade da escrita das Cores do aplicativo com a app nativa", () => {
  test.each(CASOS_ESCRITA_CORES_APP.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    montar(c);
    if (c.forcado) {
      // O painel não consegue pedir um token que não é dos 5 nem um tema que não é dark nem light.
      if (!(c.token in ROTULO_TOKEN) || (c.modo !== "dark" && c.modo !== "light")) {
        await new Promise((r) => setTimeout(r, 30));
        expect(pacotes).toEqual([]);
        return;
      }
      // Uma cor que não é da grelha não existe no painel; uma que reprova o contraste existe, mas
      // desligada: tocar nela não grava.
      await userEvent.click(screen.getByRole("button", { name: `Cor de ${rotulo(c.token)}` }));
      const botoes = screen.queryAllByRole("button", { name: new RegExp(`^Cor ${c.cor}\\b`) });
      if (botoes.length === 0) {
        expect(CORES_CATEGORIA).not.toContain(c.cor);
      } else {
        expect(botoes[0].getAttribute("aria-label")).toBe(`Cor ${c.cor}, contraste insuficiente`);
        expect((botoes[0] as HTMLButtonElement).disabled).toBe(true);
        await userEvent.click(botoes[0]);
      }
      await new Promise((r) => setTimeout(r, 30));
      expect(pacotes).toEqual([]);
      expect(mostrarToast).not.toHaveBeenCalled();
      return;
    }
    await userEvent.click(screen.getByRole("button", { name: `Cor de ${rotulo(c.token)}` }));
    await userEvent.click(
      screen.getByRole("button", { name: c.cor ? `Cor ${c.cor}` : "Cor automática" }),
    );
    await vi.waitFor(() => expect(pacotes.length).toBe(1));
    if ("recusado" in c.esperado) throw new Error("caso recusado sem `forcado`");
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    expect(snapshotHistorico).toHaveBeenCalledTimes(1);
    // A web não avisa o sucesso.
    await new Promise((r) => setTimeout(r, 30));
    expect(mostrarToast).not.toHaveBeenCalled();
  });
});

describe("o que a web oferece, para a nativa oferecer o mesmo", () => {
  test("a nota diz o tema e as cinco linhas têm o nome do token; «personalizada» só onde há escolha", async () => {
    montar({
      nome: "x",
      ajuste: { dark: { blu: "#f97316" } },
      modo: "dark",
      token: "blu",
      cor: null,
      esperado: { recusado: "" },
    });
    expect(screen.getByText(/Vale para o tema escuro\./)).toBeTruthy();
    for (const nome of Object.values(ROTULO_TOKEN)) expect(screen.getByText(nome)).toBeTruthy();
    expect(screen.getAllByText("personalizada")).toHaveLength(1);
  });

  test("a grelha tem as 27 cores, nenhuma verde, e as que reprovam o contraste ficam desligadas", async () => {
    montar({
      nome: "x",
      modo: "light",
      token: "blu",
      cor: null,
      esperado: { recusado: "" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Cor de Destaque" }));
    const cores = screen
      .getAllByRole("button", { name: /^Cor #/ })
      .map((b) => b as HTMLButtonElement);
    expect(cores.map((b) => b.getAttribute("aria-label")?.slice(0, 11))).toEqual(
      CORES_CATEGORIA.map((c) => `Cor ${c}`),
    );
    expect(cores.map((b) => b.getAttribute("aria-label")).join()).not.toContain("#22c55e");
    // No claro passam 7 das 27 (fixado também em `montarDefinicoes.test.ts`).
    expect(cores.filter((b) => !b.disabled)).toHaveLength(7);
  });
});
