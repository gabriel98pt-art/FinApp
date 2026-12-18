// Contas proporcionais e ópticas ("design bonito é conta", skill `optical-proportion`):
// todo raio, compensação de canto e raio concêntrico derivam da altura real do componente,
// nunca de números mágicos como `99` ou `999`.

export interface MetricasPill {
  altura: number;
  raio: number;
  areaCorteCanto: number;
  compensacaoOptica: number;
  deslocamentoIcone: number;
  paddingTexto: number;
}

/** Calcula o raio real (`altura / 2`), a área perdida pela curva em cada canto e a compensação
 *  linear equivalente (`Δ_optico = (2 * areaCorte) / altura`) para equalizar o espaço visual nas
 *  pontas arredondadas. */
export function metricasPill(
  altura: number,
  espacoVisual = Math.round(altura * 0.4),
  espacoIcone = Math.round(altura * 0.2),
): MetricasPill {
  const raio = altura / 2;
  const areaCorteCanto = raio * raio * (1 - Math.PI / 4);
  const compensacaoOptica = Number(((2 * areaCorteCanto) / altura).toFixed(2));
  const deslocamentoIcone = espacoIcone - espacoVisual;
  const paddingTexto = Number((espacoVisual + compensacaoOptica).toFixed(2));
  return {
    altura,
    raio,
    areaCorteCanto,
    compensacaoOptica,
    deslocamentoIcone,
    paddingTexto,
  };
}

/** Raio concêntrico de um elemento interno separado pela distância `distancia` da borda externa. */
export function raioConcentrico(raioExterno: number, distancia: number): number {
  return Math.max(0, raioExterno - distancia);
}
