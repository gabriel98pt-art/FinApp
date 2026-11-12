import { render, screen } from "@testing-library/react-native";
import Avatar from "./Avatar";

// Um JPEG de 1 pixel: o formato que `fotoValida` aceita.
const FOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ";

const ver = { includeHiddenElements: true };

describe("Avatar", () => {
  it("sem foto mostra as iniciais do nome", async () => {
    await render(<Avatar nome="Gabriel Castro" />);
    expect(screen.getByText("GC", ver)).toBeTruthy();
  });

  it("sem nome usa a letra do e-mail; sem nada, um ponto de interrogação", async () => {
    await render(<Avatar email="ana@exemplo.pt" />);
    expect(screen.getByText("A", ver)).toBeTruthy();
    await render(<Avatar />);
    expect(screen.getByText("?", ver)).toBeTruthy();
  });

  it("com foto válida mostra a imagem e não as iniciais", async () => {
    await render(<Avatar nome="Gabriel Castro" foto={FOTO} />);
    expect(screen.queryByText("GC", ver)).toBeNull();
  });

  it("foto que não passa a validação cai nas iniciais", async () => {
    await render(<Avatar nome="Gabriel Castro" foto="https://exemplo.pt/x.svg" />);
    expect(screen.getByText("GC", ver)).toBeTruthy();
  });

  it("é decorativo: escondido do leitor de ecrã", async () => {
    await render(<Avatar nome="Gabriel Castro" />);
    expect(screen.queryByText("GC")).toBeNull();
  });

  it("as iniciais não crescem com a letra do sistema (o círculo é fixo)", async () => {
    await render(<Avatar nome="Gabriel Castro" />);
    expect(screen.getByText("GC", ver).props.allowFontScaling).toBe(false);
  });

  it("usa o tamanho pedido", async () => {
    await render(<Avatar nome="Ana" tamanho={64} />);
    expect(screen.getByText("A", ver)).toHaveStyle({ fontSize: 26 });
  });
});
