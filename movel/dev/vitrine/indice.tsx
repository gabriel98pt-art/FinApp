// Índice da vitrine (só na variante development): uma secção por grupo de componentes.
import type { ReactElement } from "react";
import SeccaoBotoes from "./botoes";
import SeccaoCampos from "./campos";
import SeccaoListas from "./listas";
import SeccaoVisuais from "./visuais";

export interface SeccaoVitrine {
  titulo: string;
  render: () => ReactElement;
}

export const seccoes: SeccaoVitrine[] = [
  { titulo: "Botões", render: () => <SeccaoBotoes /> },
  { titulo: "Visuais", render: () => <SeccaoVisuais /> },
  { titulo: "Listas", render: () => <SeccaoListas /> },
  { titulo: "Campos e folhas", render: () => <SeccaoCampos /> },
];
