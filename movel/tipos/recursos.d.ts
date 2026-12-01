// Recursos que o Metro trata como ficheiros (ver `assetExts` em metro.config.js).
declare module "*.pdfjs" {
  const recurso: number;
  export default recurso;
}

// `src/utils/importacao/extrairExtratoPdf.ts` importa o worker com `?url` (Vite). O Metro troca
// esse módulo por vazio (nunca corre na app nativa); isto só serve ao `tsc`.
declare module "*?url" {
  const url: string;
  export default url;
}

declare module "*.pdf" {
  const recurso: number;
  export default recurso;
}

// Imagens importadas por `import` (o ícone no ecrã de entrada): o Metro devolve o id do recurso.
declare module "*.png" {
  const recurso: number;
  export default recurso;
}
