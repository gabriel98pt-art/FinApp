import { render, screen } from "@testing-library/react-native";
import AnelProgresso, { fracaoDoAnel } from "./AnelProgresso";

type No = { type?: string; props?: Record<string, unknown>; children?: unknown };

/** Os círculos do anel (o do fundo e o do preenchimento), pela árvore desenhada. */
function circulos(): Record<string, unknown>[] {
  const achados: Record<string, unknown>[] = [];
  const visitar = (n: unknown) => {
    if (!n || typeof n !== "object") return;
    const no = n as No;
    if (no.type === "RNSVGCircle" && no.props) achados.push(no.props);
    for (const f of Array.isArray(no.children) ? no.children : []) visitar(f);
  };
  const raiz = screen.toJSON();
  for (const r of Array.isArray(raiz) ? raiz : [raiz]) visitar(r);
  return achados;
}
const preenchimento = () => circulos()[1];

describe("fracaoDoAnel", () => {
  it("é pagas a dividir por total, entre 0 e 1", () => {
    expect(fracaoDoAnel(1, 4)).toBe(0.25);
    expect(fracaoDoAnel(3, 3)).toBe(1);
    expect(fracaoDoAnel(0, 6)).toBe(0);
  });
  it("sem plano, ou com números fora do sítio, não rebenta", () => {
    expect(fracaoDoAnel(0, 0)).toBe(0);
    expect(fracaoDoAnel(2, 0)).toBe(0);
    expect(fracaoDoAnel(5, 3)).toBe(1);
    expect(fracaoDoAnel(-1, 3)).toBe(0);
  });
});

const CIRC = 2 * Math.PI * 16;
const traco = () => (preenchimento().strokeDasharray as string[]).map(Number);

describe("AnelProgresso", () => {
  it("escreve pagas/total", async () => {
    await render(<AnelProgresso pagas={2} total={6} quitada={false} />);
    expect(screen.getByText("2/6", { includeHiddenElements: true })).toBeTruthy();
  });

  it("o número não cresce com a letra do sistema (o círculo é fixo)", async () => {
    await render(<AnelProgresso pagas={2} total={6} quitada={false} />);
    expect(screen.getByText("2/6", { includeHiddenElements: true }).props.allowFontScaling).toBe(
      false,
    );
  });

  it("o traço cobre a fração paga da circunferência", async () => {
    await render(<AnelProgresso pagas={1} total={4} quitada={false} />);
    const [cheio, vazio] = traco();
    expect(cheio).toBeCloseTo(CIRC / 4, 6);
    expect(vazio).toBeCloseTo(CIRC, 6);
  });

  it("sem nada pago o traço é zero; liquidada, a volta inteira", async () => {
    const { unmount } = await render(<AnelProgresso pagas={0} total={5} quitada={false} />);
    expect(traco()[0]).toBe(0);
    await unmount();
    await render(<AnelProgresso pagas={3} total={3} quitada />);
    expect(traco()[0]).toBeCloseTo(CIRC, 6);
  });

  it("em curso e liquidada têm cores diferentes (terracota e verde)", async () => {
    const { unmount } = await render(<AnelProgresso pagas={1} total={3} quitada={false} />);
    const emCurso = preenchimento().stroke;
    await unmount();
    await render(<AnelProgresso pagas={3} total={3} quitada />);
    expect(preenchimento().stroke).not.toEqual(emCurso);
    expect(circulos()[0].stroke).not.toEqual(preenchimento().stroke);
  });

  it("é decorativo para o leitor de ecrã", async () => {
    await render(<AnelProgresso pagas={1} total={2} quitada={false} />);
    expect(screen.toJSON()).toMatchObject({ props: { accessibilityElementsHidden: true } });
  });
});
