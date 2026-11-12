// @vitest-environment jsdom

// Paridade do Copiloto LOCAL (fase P7e), lado da web: o `CopilotoCard` de verdade, com os stores
// simulados a partir dos casos de `testes/casosCopiloto.ts`. Pergunta-se cada caso e lê-se do DOM o
// que a pessoa vê, em segmentos de texto e de `<b>` (NÃO o `innerHTML`: o navegador reescreve as
// entidades). Tem de ser, byte a byte, o que o caso tem escrito à mão e o que a app nativa desenha
// (`movel/ecras/FolhaCopiloto.test.tsx`).
//
// A pergunta que a camada local não sabe vai, na web, para a IA (camada 2): a IA simulada devolve o
// texto padrão e o teste confirma que só esse caso a chama. A app nativa nunca chama a IA.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DadosCopiloto } from "../utils/analise/respostaLocal";
import { SUGESTOES_COPILOTO } from "../utils/analise/respostaLocal";
import type { SegmentoTexto } from "../utils/analise/partirNegrito";
import {
  CASOS_COPILOTO,
  dadosDoCaso,
  RESPOSTA_DESCONHECIDA,
  type CasoCopiloto,
} from "../testes/casosCopiloto";
import { lista } from "../testes/dobras";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));

let dados: DadosCopiloto = dadosDoCaso("base");
let mesVisivel = "2026-07";

vi.mock("../stores/lancamentosStore", () => ({
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(dados.receitas)),
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(dados.despesas)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(dados.despesasFixas)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista(dados.transferencias)),
}));
vi.mock("../stores/eventosStore", () => ({
  useEventosStore: (s: (e: unknown) => unknown) => s(lista(dados.eventos)),
}));
vi.mock("../stores/fundosStore", () => ({
  useFundosStore: (s: (e: unknown) => unknown) => s(lista(dados.fundos)),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(dados.parcelas)),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: dados.veiculo, carregado: true, erro: false }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: mesVisivel }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg: dados.cfg, carregado: true, erro: false }),
}));
vi.mock("../stores/toastStore", () => ({ mostrarToast: vi.fn() }));
vi.mock("../services/fundosService", () => ({ contribuirFundo: vi.fn(async () => {}) }));

const responderComIA = vi.fn(async () => RESPOSTA_DESCONHECIDA);
vi.mock("../services/copilotoIA", () => ({
  responderComIA: (...a: unknown[]) => responderComIA(...(a as [])),
}));

const CopilotoCard = (await import("./CopilotoCard")).default;

beforeEach(() => {
  responderComIA.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 10, 0, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** O que a pessoa vê da resposta: texto e `<b>`, vizinhos do mesmo estilo juntos. */
function segmentosDoDom(p: HTMLElement): SegmentoTexto[] {
  const segmentos: SegmentoTexto[] = [];
  for (const no of Array.from(p.childNodes)) {
    const negrito = no.nodeName === "B";
    const texto = no.textContent ?? "";
    if (texto === "") continue;
    const ultimo = segmentos[segmentos.length - 1];
    if (ultimo && ultimo.negrito === negrito) ultimo.texto += texto;
    else segmentos.push({ texto, negrito });
  }
  return segmentos;
}

/** Pergunta como a pessoa: escreve no campo e carrega em «Perguntar». */
async function perguntar(pergunta: string) {
  const campo = screen.getByPlaceholderText(/quanto gastei/i);
  await userEvent.clear(campo);
  await userEvent.type(campo, pergunta);
  await userEvent.click(screen.getByRole("button", { name: "Perguntar" }));
}

/** A resposta que o cartão mostra: o último parágrafo (o primeiro é o sub). */
const resposta = () => {
  const ps = document.querySelectorAll("p");
  return ps[ps.length - 1] as HTMLElement;
};

async function responderNaWeb(c: CasoCopiloto) {
  dados = dadosDoCaso(c.conta);
  if (c.copiloto) dados.cfg = { ...dados.cfg, copiloto: c.copiloto };
  mesVisivel = c.mesVisivel ?? "2026-07";
  render(<CopilotoCard />);
  // A variante é quantas perguntas já foram feitas: pergunta-se a mesma até lá chegar.
  for (let i = 0; i < (c.variante ?? 0); i++) await perguntar(c.pergunta);
  await perguntar(c.pergunta);
  return resposta();
}

describe("o CopilotoCard da web mostra o que os casos escrevem à mão", () => {
  test.each(CASOS_COPILOTO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const p = await responderNaWeb(c);
    expect(segmentosDoDom(p)).toEqual(c.segmentos);
    // Só a pergunta que a camada local não sabe vai para a IA.
    expect(responderComIA).toHaveBeenCalledTimes(c.resposta === RESPOSTA_DESCONHECIDA ? 1 : 0);
    // O botão de separar só aparece quando o plano traz a ação.
    const botao = screen.queryByRole("button", { name: /^Separar / });
    expect(botao?.textContent ?? null).toBe(c.acao ? "Separar € 316,67 para Viagem" : null);
  });

  test("as sugestões são as 5, pela mesma ordem", () => {
    dados = dadosDoCaso("base");
    mesVisivel = "2026-07";
    render(<CopilotoCard />);
    const botoes = screen
      .getAllByRole("button")
      .map((b) => b.textContent)
      .filter((t) => t !== "Perguntar");
    expect(botoes).toEqual([...SUGESTOES_COPILOTO]);
  });
});
