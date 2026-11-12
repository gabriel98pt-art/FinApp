import { render, screen } from "@testing-library/react-native";
import AnelTaxa from "./AnelTaxa";

type No = { type?: string; props?: Record<string, unknown>; children?: unknown };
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

describe("AnelTaxa", () => {
  it("enche pela taxa e diz o número", async () => {
    await render(<AnelTaxa pct={50} />);
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByLabelText("Taxa de poupança: 50%")).toBeTruthy();
    const [trilho, valor] = circulos();
    expect(trilho.strokeDasharray).toBeUndefined();
    const [traco] = (valor.strokeDasharray as string[]).map(Number);
    expect(traco).toBeCloseTo(Math.PI * 16, 5);
  });

  it("o número não cresce com a letra do sistema (o anel é fixo)", async () => {
    await render(<AnelTaxa pct={50} />);
    expect(screen.getByText("50%").props.allowFontScaling).toBe(false);
  });

  it("taxa negativa: só o trilho e o menos de verdade", async () => {
    await render(<AnelTaxa pct={-15} />);
    expect(screen.getByText("−15%")).toBeTruthy();
    expect(circulos()).toHaveLength(1);
  });

  it("sem receitas: travessão e anel vazio", async () => {
    await render(<AnelTaxa pct={null} />);
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.getByLabelText("Taxa de poupança: sem receitas")).toBeTruthy();
    expect(circulos()).toHaveLength(1);
  });

  it("acima de 100% não passa do círculo", async () => {
    await render(<AnelTaxa pct={130} />);
    const [, valor] = circulos();
    const [traco] = (valor.strokeDasharray as string[]).map(Number);
    expect(traco).toBeCloseTo(2 * Math.PI * 16, 5);
  });
});
