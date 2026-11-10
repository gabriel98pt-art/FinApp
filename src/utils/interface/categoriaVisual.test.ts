import { describe, expect, it } from "vitest";
import {
  ICONE_SOBRE_CLARO,
  ICONE_SOBRE_ESCURO,
  corDaCategoriaVisual,
  corDoIconeSobre,
  iconeDaCategoria,
  inicialDaCategoria,
  razaoContraste,
} from "./categoriaVisual";
import { CORES_CATEGORIA, iconePorId } from "../../constants/aparenciaCategoria";
import { corFallbackDaCategoria } from "./coresCategoria";

const cfg = {
  categoriaIcone: { Casa: "home" },
  categoriaCor: { Casa: "#123456" },
};

describe("corDaCategoriaVisual", () => {
  it("usa a cor escolhida pelo usuário quando existe", () => {
    expect(corDaCategoriaVisual(cfg, "Casa")).toBe("#123456");
  });

  it("cai na cor semântica do nome quando não há escolha", () => {
    expect(corDaCategoriaVisual({ categoriaIcone: {}, categoriaCor: {} }, "Alimentação")).toBe(
      "#f97316",
    );
  });

  // Antes toda categoria personalizada caía no MESMO cinza — duas diferentes
  // ficavam idênticas na tela.
  it("cai na paleta pelo nome para categoria desconhecida", () => {
    const vazia = { categoriaIcone: {}, categoriaCor: {} };
    expect(corDaCategoriaVisual(vazia, "Zzz")).toBe(corFallbackDaCategoria("Zzz"));
    expect(corDaCategoriaVisual(vazia, "Zzz")).not.toBe(corDaCategoriaVisual(vazia, "Ginásio"));
  });

  it("não quebra com config ausente ou campos faltando (RTDB omite objeto vazio)", () => {
    expect(corDaCategoriaVisual(undefined, "Casa")).toBe("#a78bfa");
    expect(corDaCategoriaVisual({} as unknown as typeof cfg, "Zzz")).toBe(
      corFallbackDaCategoria("Zzz"),
    );
  });

  // Item 7 do lote de UX/nav (30/08): a carga do veículo vestia sempre a cor
  // semântica/hash do nome "Carga Elétrica" — sem relação nenhuma com o
  // veículo. Agora segue a cor que "Veículo" já tem, escolhida ou não.
  it("carga do veículo veste a cor que o usuário escolheu pro Veículo", () => {
    const semEscolha = { categoriaIcone: {}, categoriaCor: {} };
    expect(corDaCategoriaVisual(semEscolha, "Carga Elétrica")).toBe(
      corDaCategoriaVisual(semEscolha, "Veículo"),
    );
    const comEscolha = { categoriaIcone: {}, categoriaCor: { Veículo: "#00ff00" } };
    expect(corDaCategoriaVisual(comEscolha, "Carga Elétrica")).toBe("#00ff00");
  });
});

describe("iconeDaCategoria", () => {
  it("devolve o id do ícone escolhido", () => {
    expect(iconeDaCategoria(cfg, "Casa")).toBe("home");
  });

  it("devolve string vazia quando não há escolha", () => {
    expect(iconeDaCategoria(cfg, "Lazer")).toBe("");
    expect(iconeDaCategoria(undefined, "Lazer")).toBe("");
    expect(iconeDaCategoria({} as unknown as typeof cfg, "Lazer")).toBe("");
  });

  it("id desconhecido (emoji antigo, grade mudada) não quebra — só não tem ícone", () => {
    expect(iconePorId("🏠")).toBeNull();
    expect(iconePorId("")).toBeNull();
    expect(iconePorId(undefined)).toBeNull();
    expect(iconePorId("home")).not.toBeNull();
  });

  // Item 7 do lote de UX/nav (30/08): a carga não está em nenhuma lista de
  // Definições (é categoria fixa em transacoes.ts), então nunca tem escolha
  // do usuário — o ícone condicional é o único jeito de ela sair certa.
  it("carga do veículo: fuel na combustão, plug no elétrico/híbrido", () => {
    const semEscolha = { categoriaIcone: {}, categoriaCor: {}, tipoVeiculo: "combustao" as const };
    expect(iconeDaCategoria(semEscolha, "Carga Elétrica")).toBe("fuel");
    expect(iconeDaCategoria({ ...semEscolha, tipoVeiculo: "eletrico" }, "Carga Elétrica")).toBe(
      "plug",
    );
    expect(iconeDaCategoria({ ...semEscolha, tipoVeiculo: "hibrido" }, "Carga Elétrica")).toBe(
      "plug",
    );
  });
});

describe("razaoContraste", () => {
  it("preto contra branco dá o máximo (21:1)", () => {
    expect(razaoContraste("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });

  it("uma cor contra ela mesma dá o mínimo (1:1)", () => {
    expect(razaoContraste("#3b82f6", "#3b82f6")).toBeCloseTo(1, 5);
  });

  it("não importa a ordem dos argumentos", () => {
    expect(razaoContraste("#0f172a", "#101e30")).toBeCloseTo(
      razaoContraste("#101e30", "#0f172a"),
      5,
    );
  });

  it("caso real que motivou a validação: quase-preto sobre o fundo escuro do app reprova", () => {
    // O achado da auditoria: #0f172a como cor de destaque deixava o
    // :focus-visible (contra --s1: #101e30) praticamente invisível.
    expect(razaoContraste("#0f172a", "#101e30")).toBeLessThan(1.5);
  });
});

describe("corDoIconeSobre — contraste garantido contra a cor de fundo", () => {
  it("fundo escuro pede ícone branco", () => {
    expect(corDoIconeSobre("#0f172a")).toBe(ICONE_SOBRE_ESCURO);
    expect(corDoIconeSobre("#6366f1")).toBe(ICONE_SOBRE_ESCURO);
  });

  it("fundo claro pede ícone quase-preto", () => {
    expect(corDoIconeSobre("#ffffff")).toBe(ICONE_SOBRE_CLARO);
    expect(corDoIconeSobre("#fbbf24")).toBe(ICONE_SOBRE_CLARO);
    expect(corDoIconeSobre("#4ade80")).toBe(ICONE_SOBRE_CLARO);
  });

  it("toda cor da paleta passa de 3:1 (mínimo WCAG pra elemento gráfico)", () => {
    for (const cor of CORES_CATEGORIA) {
      expect(razaoContraste(cor, corDoIconeSobre(cor)), cor).toBeGreaterThanOrEqual(3);
    }
  });

  it("sempre escolhe, das duas tintas, a de MAIOR contraste — o ponto do corte", () => {
    for (const cor of [...CORES_CATEGORIA, "#0f172a", "#ffffff", "#3b82f6", "#22c55e"]) {
      const escolhida = corDoIconeSobre(cor);
      const outra = escolhida === ICONE_SOBRE_CLARO ? ICONE_SOBRE_ESCURO : ICONE_SOBRE_CLARO;
      expect(razaoContraste(cor, escolhida), cor).toBeGreaterThanOrEqual(
        razaoContraste(cor, outra),
      );
    }
  });

  it("aceita hex de 3 dígitos e com ou sem '#'", () => {
    expect(corDoIconeSobre("#fff")).toBe(ICONE_SOBRE_CLARO);
    expect(corDoIconeSobre("000")).toBe(ICONE_SOBRE_ESCURO);
  });

  it("hex inválido cai no ícone branco em vez de quebrar", () => {
    expect(corDoIconeSobre("nada")).toBe(ICONE_SOBRE_ESCURO);
    expect(corDoIconeSobre("")).toBe(ICONE_SOBRE_ESCURO);
  });
});

describe("inicialDaCategoria", () => {
  // O problema que motivou isto: nomes vindos dos dados do usuário ("Wise",
  // "Plug and Charge") nunca têm ícone na grade curada de Definições, e a
  // bolha ficava um círculo colorido e vazio ao lado de vizinhos com ícone.
  it("devolve a primeira letra em maiúscula", () => {
    expect(inicialDaCategoria("Wise")).toBe("W");
    expect(inicialDaCategoria("plug and charge")).toBe("P");
  });

  it("ignora espaços à volta do nome", () => {
    expect(inicialDaCategoria("  Transferência ")).toBe("T");
  });

  it("nome vazio devolve vazio — a bolha volta a ser só o círculo", () => {
    expect(inicialDaCategoria("")).toBe("");
    expect(inicialDaCategoria("   ")).toBe("");
  });

  it("não parte um nome que comece por emoji", () => {
    expect(inicialDaCategoria("🚗 Carro")).toBe("🚗");
  });
});
