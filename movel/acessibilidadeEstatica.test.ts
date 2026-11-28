/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Teste estático (ao jeito do `semTestesEmApp.test.ts` da TVDE Pro): lê o código dos componentes e
// dos ecrãs e falha se um toque ficar sem papel ou sem nome para o VoiceOver. Não corre a app, por
// isso apanha também o botão que nenhum teste de ecrã chega a tocar.
//  - Todo o `<Pressable>` tem `accessibilityRole`, e um nome: `accessibilityLabel` ou um `<Text>`/`<Texto>`
//    lá dentro (o nome vem do texto). Um fundo que só fecha o teclado leva `accessible={false}`
//    (não é um controlo) e não precisa de nada.
//  - Todo o `<TextInput>` e `<CampoMoeda>` tem `accessibilityLabel` (o texto do rótulo que já se vê
//    no ecrã; o `CampoTexto` e o `CampoValorDestaque` põem-no sozinhos com o seu `rotulo`, que é
//    obrigatório no tipo). O `<Switch>` só existe no `LinhaInterruptor`, que o esconde do leitor e
//    dá o nome (o título) e o papel de interruptor à linha inteira.
//  - Todo o `<Botao soIcone>` tem `accessibilityLabel` (o tipo já o exige; aqui fica também
//    garantido para quem passe por cima do tipo) e o `Botao` desenha o papel de botão.

const RAIZ = __dirname;
const PASTAS = ["componentes", "ecras"];

/** Controlos que, por decisão, ficam de fora, com o porquê. Vazia: se aparecer um, escreve-se aqui
 *  `ficheiro:texto do início da etiqueta` e a razão. */
const EXCECOES: Record<string, string> = {};

function ficheiros(pasta: string): string[] {
  return readdirSync(join(RAIZ, pasta), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".tsx") && !/\.(test|spec)\./.test(f))
    .map((f) => join(pasta, f));
}

interface Elemento {
  ficheiro: string;
  linha: number;
  etiqueta: string;
  corpo: string;
}

/** Cada `<nome ...>` do ficheiro, com a etiqueta de abertura inteira e o que vem até ao fecho. */
export function elementos(ficheiro: string, codigo: string, nome: string): Elemento[] {
  const achados: Elemento[] = [];
  const inicio = new RegExp(`<${nome}(?=[\\s>/])`, "g");
  for (const m of codigo.matchAll(inicio)) {
    let i = m.index + m[0].length;
    let fundo = 0;
    for (; i < codigo.length; i++) {
      const c = codigo[i];
      if (c === "{") fundo++;
      else if (c === "}") fundo--;
      else if (c === ">" && fundo === 0 && codigo[i - 1] !== "=") break;
    }
    const etiqueta = codigo.slice(m.index, i + 1);
    let corpo = "";
    if (!etiqueta.endsWith("/>")) {
      // Procura o fecho que emparelha, contando as aberturas do mesmo nome lá dentro.
      let nivel = 1;
      const resto = codigo.slice(i + 1);
      const marcas = new RegExp(`<${nome}(?=[\\s>/])|</${nome}>`, "g");
      for (const t of resto.matchAll(marcas)) {
        nivel += t[0].startsWith("</") ? -1 : 1;
        if (nivel === 0) {
          corpo = resto.slice(0, t.index);
          break;
        }
      }
    }
    achados.push({
      ficheiro,
      linha: codigo.slice(0, m.index).split("\n").length,
      etiqueta,
      corpo,
    });
  }
  return achados;
}

const todos = PASTAS.flatMap(ficheiros).map((f) => ({
  f,
  codigo: readFileSync(join(RAIZ, f), "utf8"),
}));

const ondeEsta = (e: Elemento) => `${e.ficheiro}:${e.linha}`;
const excecao = (e: Elemento) =>
  Object.keys(EXCECOES).some((k) => {
    const [ficheiro, ini] = k.split(":");
    return ficheiro === e.ficheiro && e.etiqueta.includes(ini ?? "");
  });

describe("acessibilidade estática (componentes e ecrãs)", () => {
  // `Toque` é o `Pressable` com resposta ao toque: tem as mesmas regras.
  const pressables = todos.flatMap(({ f, codigo }) => [
    ...elementos(f, codigo, "Pressable"),
    ...elementos(f, codigo, "Toque"),
  ]);

  it("encontra os toques (o teste não está a olhar para o vazio)", () => {
    expect(pressables.length).toBeGreaterThan(50);
  });

  it("todo o Pressable tem accessibilityRole, ou accessible={false} quando é só um fundo", () => {
    const sem = pressables
      .filter((e) => !excecao(e))
      .filter((e) => !/accessible=\{false\}/.test(e.etiqueta))
      .filter((e) => !/accessibilityRole=/.test(e.etiqueta))
      .map(ondeEsta);
    expect(sem).toEqual([]);
  });

  it("todo o Pressable tem nome: accessibilityLabel ou um texto lá dentro", () => {
    const sem = pressables
      .filter((e) => !excecao(e))
      .filter((e) => !/accessible=\{false\}/.test(e.etiqueta))
      .filter((e) => !/accessibilityLabel(ledBy)?=/.test(e.etiqueta))
      .filter((e) => !/<Texto?[\s>]/.test(e.corpo))
      .map(ondeEsta);
    expect(sem).toEqual([]);
  });

  it("todo o Botao só com ícone tem accessibilityLabel", () => {
    const botoes = todos.flatMap(({ f, codigo }) => elementos(f, codigo, "Botao"));
    expect(botoes.length).toBeGreaterThan(50);
    const sem = botoes
      .filter((e) => /\bsoIcone\b/.test(e.etiqueta))
      .filter((e) => !/accessibilityLabel=/.test(e.etiqueta))
      .map(ondeEsta);
    expect(sem).toEqual([]);
  });

  it("todo o TextInput e CampoMoeda tem accessibilityLabel", () => {
    const campos = todos.flatMap(({ f, codigo }) => [
      ...elementos(f, codigo, "TextInput"),
      ...elementos(f, codigo, "CampoMoeda"),
    ]);
    expect(campos.length).toBeGreaterThan(15);
    const sem = campos
      .filter((e) => !excecao(e))
      .filter((e) => !/accessibilityLabel(ledBy)?=/.test(e.etiqueta))
      .map(ondeEsta);
    expect(sem).toEqual([]);
  });

  it("CampoTexto e CampoValorDestaque ligam o rotulo ao campo; o CampoTexto exige-o", () => {
    const texto = readFileSync(join(RAIZ, "componentes", "CampoTexto.tsx"), "utf8");
    const destaque = readFileSync(join(RAIZ, "componentes", "CampoValorDestaque.tsx"), "utf8");
    expect(texto).toMatch(/rotulo: string/);
    // O rótulo passa pelo adaptador de idioma (PT-BR) antes de ir para o campo.
    expect(texto).toMatch(/accessibilityLabel=\{adaptar\(rotulo\)\}/);
    // O destaque tem «Quanto?» por omissão, por isso nunca fica sem nome.
    expect(destaque).toMatch(/rotulo = "Quanto\?"/);
    expect(destaque).toMatch(/accessibilityLabel=\{rotulo\}/);
    const usos = todos.flatMap(({ f, codigo }) => elementos(f, codigo, "CampoTexto"));
    // Só prova que a procura encontra campos (baixou de 20 quando o TVDE saiu da nativa).
    expect(usos.length).toBeGreaterThan(15);
    const sem = usos.filter((e) => !/\brotulo=/.test(e.etiqueta)).map(ondeEsta);
    expect(sem).toEqual([]);
  });

  it("o Switch só existe no LinhaInterruptor, que o esconde e dá o nome à linha", () => {
    const comSwitch = todos.filter(({ codigo }) => /<Switch[\s>/]/.test(codigo)).map(({ f }) => f);
    expect(comSwitch).toEqual(["componentes/LinhaInterruptor.tsx"]);
    const linha = readFileSync(join(RAIZ, "componentes", "LinhaInterruptor.tsx"), "utf8");
    expect(linha).toMatch(/accessibilityRole="switch"/);
    expect(linha).toMatch(/<View[^>]*accessible=\{false\}[^>]*>\s*<Switch/);
  });

  it("o Botao desenha o papel de botão", () => {
    const codigo = readFileSync(join(RAIZ, "componentes", "Botao.tsx"), "utf8");
    expect(codigo).toMatch(/accessibilityRole="button"/);
  });

  it("o leitor do teste apanha o que lhe falta (corpo, etiqueta, aninhados)", () => {
    const amostra = `<Pressable accessibilityRole="button" onPress={() => f(1 > 0)}>
      <Pressable><Text>dentro</Text></Pressable>
    </Pressable>
    <Pressable accessible={false} />`;
    const e = elementos("x.tsx", amostra, "Pressable");
    expect(e).toHaveLength(3);
    expect(e[0]?.etiqueta).toBe(`<Pressable accessibilityRole="button" onPress={() => f(1 > 0)}>`);
    expect(e[0]?.corpo).toContain("dentro");
    expect(e[1]?.corpo).toBe("<Text>dentro</Text>");
    expect(e[2]?.etiqueta).toBe("<Pressable accessible={false} />");
  });
});
