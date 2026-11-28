// Metro do FinApp móvel. Partilha a lógica pura de `../src` com a app web.
// Regras (ver README.md): só se importa de `src/` o que é puro (utils, types,
// constants, services sem APIs web). Nunca componentes nem CSS.
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const raiz = __dirname;
const src = path.resolve(raiz, "../src");

const config = getDefaultConfig(raiz);

// Observa `src/` (fora da pasta do projeto) para o fast refresh e a resolução.
config.watchFolders = [...(config.watchFolders ?? []), src];

// Uma só cópia de react/react-native: o `node_modules` da raiz (React da web,
// outra versão) fica bloqueado, e os ficheiros de `src/` resolvem módulos em
// `movel/node_modules`. A procura hierárquica fica ligada porque o Expo tem
// dependências aninhadas (p.ex. `expo-router/node_modules`).
const modulosDaRaiz = path.resolve(raiz, "../node_modules").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bloqueados = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(bloqueados) ? bloqueados : bloqueados ? [bloqueados] : []),
  new RegExp(`^${modulosDaRaiz}/.*`),
  // `build/`: as compilações do Xcode (milhares de ficheiros, fora do git) e os PDFs de teste.
  new RegExp(`^${path.resolve(raiz, "build").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/.*`),
];
config.resolver.nodeModulesPaths = [path.resolve(raiz, "node_modules")];

// A vitrine dos componentes e o ecrã de prova (P0 a P2b) são só da variante development. Na
// produção os ficheiros deixam de existir para o Metro (nem o `require.context` do expo-router os
// apanha), por isso não entram no bundle. `APP_VARIANT` ausente conta como development (como em
// `app.config.ts`).
if (process.env.APP_VARIANT === "production") {
  const escapar = (caminho) => caminho.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  config.resolver.blockList = [
    ...config.resolver.blockList,
    new RegExp(`^${escapar(path.resolve(raiz, "dev", "vitrine"))}/.*`),
    new RegExp(`^${escapar(path.resolve(raiz, "app", "vitrine.tsx"))}$`),
    new RegExp(`^${escapar(path.resolve(raiz, "prova"))}/.*`),
    new RegExp(`^${escapar(path.resolve(raiz, "app", "prova.tsx"))}$`),
  ];
}

// Substitutos nativos de ficheiros web de `src/`. Ficam em `movel/substitutos/`
// (e não ao lado dos originais) para o `tsc -b` e o Vite da raiz não os verem.
const substitutos = {
  "services/firebase.ts": path.resolve(raiz, "substitutos/firebase.native.ts"),
  "stores/persistenciaAdiada.ts": path.resolve(raiz, "substitutos/persistenciaAdiada.native.ts"),
  // É a troca que liga a caixa de saída: sem ela `gravarPatch` escreve direto, como na web.
  "services/plataformaOutbox.ts": path.resolve(raiz, "substitutos/plataformaOutbox.native.ts"),
  "services/localAtual.ts": path.resolve(raiz, "substitutos/localAtual.native.ts"),
};

// `.pdfjs`: o pdf.js copiado por `scripts/copiar-pdfjs.mjs`, lido como texto e entregue à WebView.
config.resolver.assetExts = [...config.resolver.assetExts, "pdfjs"];

const pastaDemo = path.resolve(raiz, "dev", "demo") + path.sep;

config.resolver.resolveRequest = (contexto, nome, plataforma) => {
  // `extrairExtratoPdf.ts` importa o pdf.js (e o worker com `?url`, só do Vite) para a leitura na
  // web. Na app nativa essa função nunca corre (o pdf.js corre dentro da WebView), mas o Metro
  // resolve todos os `import()`: ficam vazios para não entrar no bundle do Hermes.
  if (nome === "pdfjs-dist" || nome.startsWith("pdfjs-dist/")) return { type: "empty" };
  // Alias `@partilhado/x` -> `../src/x`.
  const pedido = nome.startsWith("@partilhado/")
    ? path.join(src, nome.slice("@partilhado/".length))
    : nome;
  const resultado = contexto.resolveRequest(contexto, pedido, plataforma);
  // Os dados do modo demo (`dev/demo/`) não entram na produção: o módulo fica vazio. Não se
  // bloqueia como a vitrine porque o layout e a sessão o importam (e só o chamam no dev client).
  if (
    process.env.APP_VARIANT === "production" &&
    resultado.type === "sourceFile" &&
    resultado.filePath.startsWith(pastaDemo)
  )
    return { type: "empty" };
  if (resultado.type === "sourceFile") {
    const relativo = path.relative(src, resultado.filePath).split(path.sep).join("/");
    const troca = substitutos[relativo];
    if (troca) return { type: "sourceFile", filePath: troca };
  }
  return resultado;
};

module.exports = config;
