// @vitest-environment jsdom

// Paridade da LEITURA das Cores do aplicativo (fase P9c), lado da web: o hook verdadeiro escreve no
// `<html>` as cores de `cfg.coresApp` do tema em uso. Os casos são os de `testes/casosCoresApp.ts`
// (o mesmo `coresApp` bruto e o tema esperado, à mão), os mesmos que a app nativa lê em
// `movel/tema.test.tsx`. A web escreve o texto original e a nativa normaliza para `#rrggbb`: aqui
// confere-se que a COR é a esperada (o par `--x-rgb` é exato), e que os tokens sem cor válida
// voltam ao padrão (a variável sai do `<html>`).

import { afterEach, describe, expect, test, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import { CASOS_LEITURA_CORES_APP, type AcentosEsperados } from "../testes/casosCoresApp";
import type { ConfigConta, TokenCorApp } from "../types";
import { useCfgStore } from "../stores/cfgStore";
import { useThemeStore } from "../stores/themeStore";
import { TOKENS_COR_APP, useAplicarCoresPersonalizadas } from "./useAplicarCoresPersonalizadas";

// Que token da web corresponde a que campo do tema nativo.
const CAMPO: Record<TokenCorApp, keyof AcentosEsperados> = {
  blu: "destaque",
  grn: "verde",
  red: "vermelho",
  ylw: "amarelo",
  pur: "roxo",
};

const rgbDe = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};

function aplicar(modo: "dark" | "light", bruto: unknown) {
  useThemeStore.setState({ theme: modo });
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, coresApp: bruto } as unknown as ConfigConta,
    carregado: true,
  });
  return renderHook(() => useAplicarCoresPersonalizadas());
}

afterEach(() => {
  document.documentElement.removeAttribute("style");
  useThemeStore.setState({ theme: "system" });
  useCfgStore.setState({ cfg: CONFIG_PADRAO, carregado: false });
  vi.restoreAllMocks();
});

describe("paridade da leitura das Cores do aplicativo com a app nativa", () => {
  test.each(CASOS_LEITURA_CORES_APP.map((c) => [c.nome, c] as const))("%s", (_nome, c) => {
    if (c.naWebRebenta) {
      // `hexParaRgb` chama `.trim()` num valor que não é texto: a web rebenta (a nativa não). Não se
      // mexe na web nesta fase; quando for corrigida, este caso deixa de rebentar e tira-se a marca.
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(() => aplicar(c.modo, c.bruto)).toThrow();
      return;
    }
    aplicar(c.modo, c.bruto);
    const estilo = document.documentElement.style;
    for (const token of TOKENS_COR_APP) {
      if (c.personalizados.includes(token)) {
        const cor = c.esperado[CAMPO[token]];
        // A mesma cor: o par `--x-rgb` é exato, e o texto escrito vale a mesma cor.
        expect(estilo.getPropertyValue(`--${token}-rgb`)).toBe(rgbDe(cor));
        const escrita = estilo.getPropertyValue(`--${token}`);
        expect(
          rgbDe(
            `#${escrita
              .trim()
              .replace(/^#/, "")
              .replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3")}`,
          ),
        ).toBe(rgbDe(cor));
      } else {
        // Sem cor válida a variável sai: vale o `tokens.css`.
        expect(estilo.getPropertyValue(`--${token}`)).toBe("");
        expect(estilo.getPropertyValue(`--${token}-rgb`)).toBe("");
      }
    }
  });
});
