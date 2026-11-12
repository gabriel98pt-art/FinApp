// O que o ecrã Veículo mostra, em funções puras, para a app nativa (P8a, só leitura). A web faz as
// mesmas contas e monta os mesmos textos dentro de `pages/Veiculo.tsx` (que NÃO usa este ficheiro e
// mantém as suas cópias; ver `PENDENCIAS.md`): aqui estão copiados de lá, com a ordem, as frases e
// os separadores iguais. A prova de que os dois dão o mesmo é `testes/casosVeiculo.ts`.
//
// Nada aqui grava nem calcula dinheiro de novo: os totais vêm de `veiculo.ts`, as semanas de
// `semanas.ts` e as fixas de `fatura.ts`. O dinheiro chega já formatado por quem chama
// (`Formatadores`), para o modo discreto trocar os euros por `••••` e por «valor oculto» sem mexer
// aqui; km, kWh, litros e datas nunca se escondem.

import { rotuloTipoVeiculo } from "../../constants/veiculoPadrao";
import type {
  Abastecimento,
  Cents,
  DadosVeiculo,
  DespesaFixa,
  DespesaVeiculo,
  IsoDate,
  RegistroKm,
  TipoVeiculo,
  YearMonth,
} from "../../types";
import { fixaAtivaNoMes, fixaEfetivamentePaga } from "../cartoes-e-parcelas/fatura";
import { mesDe, rotuloMes } from "../lancamentos/calculos";
import { naSemana, rotuloDaSemana, type Semana } from "../datas-e-semanas/semanas";
import { cargasProprias } from "./cargasProprias";
import { totalCargasMes, totalDespesasVeiculoMes, totalVeiculoMes } from "./veiculo";

export type AbaVeiculo = "resumo" | "cargas" | "despesas" | "fixas" | "km";
export type VisaoCargas = "mes" | "semana";

/** As 5 abas pela ordem da web (`id` e nome). O id `cargas` é o que o extrato manda em «Abrir em
 *  Veículo» (`TELA_DO_TIPO`). */
export const ABAS_VEICULO = [
  ["resumo", "Resumo"],
  ["cargas", "Abastecimentos"],
  ["despesas", "Despesas"],
  ["fixas", "Fixas"],
  ["km", "Km"],
] as const satisfies readonly (readonly [AbaVeiculo, string])[];

/** A aba pedida por um parâmetro de rota, se for uma das 5. */
export function abaDeVeiculo(valor: string | undefined): AbaVeiculo | undefined {
  return ABAS_VEICULO.find(([id]) => id === valor)?.[0];
}

/** O título da lista de cada aba (a de Resumo não tem). */
export const TITULO_SECAO: Record<Exclude<AbaVeiculo, "resumo">, string> = {
  cargas: "Abastecimentos",
  despesas: "Despesas do veículo",
  fixas: "Despesas fixas do veículo",
  km: "Quilometragem",
};

/** Como o dinheiro se diz: `ver` é o que se desenha, `ler` o que o leitor de ecrã diz (no modo
 *  discreto, `••••` e «valor oculto»; fora dele, os dois são iguais). */
export interface Formatadores {
  ver: (cents: Cents) => string;
  ler: (cents: Cents) => string;
}

/** Os km como a web os mostra: separador de milhares do português (`toLocaleString("pt-PT")`;
 *  quatro dígitos ficam sem separador). O Hermes tem de dar o mesmo, o que se confirma no
 *  simulador (`docs/movel.md`). */
export function formatarKm(km: number): string {
  return km.toLocaleString("pt-PT");
}

/** «dd/mm» de uma data. */
export function ddmm(data: IsoDate): string {
  return `${data.slice(8, 10)}/${data.slice(5, 7)}`;
}

/** «12,50 kWh» ou «34,20 L»: o que o abastecimento TEM decide a unidade, não o tipo do veículo
 *  agora (um híbrido reconfigurado ainda tem histórico das duas dimensões). */
export function rotuloQuantidade(c: Abastecimento): string {
  if (c.kwh !== undefined) return `${c.kwh.toFixed(2).replace(".", ",")} kWh`;
  if (c.litros !== undefined) return `${c.litros.toFixed(2).replace(".", ",")} L`;
  return "";
}

/** O título de uma despesa do veículo: o nome próprio, ou (registos antigos) a categoria. */
export function nomeDespesa(d: DespesaVeiculo): string {
  return d.descricao || d.categoria;
}

/** A linha de baixo da despesa: a categoria só entra quando já não é o título e diz algo («Veículo»
 *  é o valor fixo de todo registo novo e repeti-lo seria ruído), depois a nota e a data. */
export function detalheDespesa(d: DespesaVeiculo): string {
  return [d.descricao && d.categoria !== "Veículo" ? d.categoria : null, d.nota, ddmm(d.data)]
    .filter(Boolean)
    .join(" · ");
}

/** A linha de baixo de um abastecimento na aba Abastecimentos: data, quantidade, preço por unidade
 *  (kWh se o registo tem kWh, senão L; sem preço, 0), sessão e a marca da frota. O preço passa por
 *  `formatarPreco` para o modo discreto o poder esconder. */
export function detalheCarga(c: Abastecimento, formatarPreco: (cents: Cents) => string): string {
  const preco = formatarPreco(c.precoKwh ?? c.precoLitro ?? 0);
  const unidade = c.kwh !== undefined ? "kWh" : "L";
  return `${ddmm(c.data)} · ${rotuloQuantidade(c)} · ${preco}/${unidade}${c.sessao ? ` · ${c.sessao}` : ""}${c.frota ? " · frota" : ""}`;
}

/** O título de um abastecimento no Resumo, que mistura abastecimentos e despesas. */
export function nomeCargaNoResumo(c: Abastecimento): string {
  return `Abastecimento · ${c.local}`;
}

/** A linha de baixo no Resumo: só a data e a quantidade. */
export function detalheCargaNoResumo(c: Abastecimento): string {
  return `${ddmm(c.data)} · ${rotuloQuantidade(c)}`;
}

/** A linha de baixo de uma fixa: a categoria e o dia do vencimento, se houver. */
export function detalheFixa(f: DespesaFixa): string {
  return `${f.categoria}${f.diaVencimento ? ` · dia ${f.diaVencimento}` : ""}`;
}

export function nomeKm(k: RegistroKm): string {
  return `${formatarKm(k.km)} km`;
}

export function detalheKm(k: RegistroKm): string {
  return `${ddmm(k.data)}${k.nota ? ` · ${k.nota}` : ""}`;
}

/** O comparador da web para todas as listas do Veículo: a data mais recente primeiro. A web escreve
 *  `a.data < b.data ? 1 : -1`, que devolve -1 também com datas iguais; na prática (V8 e
 *  JavaScriptCore dão o mesmo) dois registos do MESMO dia saem na ordem INVERSA da entrada. Aqui
 *  essa ordem é escrita de forma explícita, com o índice de entrada `i` a desempatar
 *  (`b.i - a.i`), em vez de depender do motor de JavaScript (o Hermes não foi testado). A web não
 *  muda (pergunta 25 ao Gabriel). */
export function compararPorDataDesc(
  a: { data: string; i: number },
  b: { data: string; i: number },
): number {
  if (a.data === b.data) return b.i - a.i;
  return a.data < b.data ? 1 : -1;
}

/** Uma cópia da lista, pela data mais recente primeiro (datas iguais: a ordem inversa da entrada,
 *  como a web). */
export function porDataDesc<T extends { data: string }>(itens: readonly T[]): T[] {
  return itens
    .map((item, i) => ({ item, data: item.data, i }))
    .sort(compararPorDataDesc)
    .map((x) => x.item);
}

/** Os km do mês: a soma dos registos do mês (cada um é uma entrada incremental, não uma leitura do
 *  conta-quilómetros). */
export function kmDoMes(km: readonly RegistroKm[], mes: YearMonth): number {
  return km.filter((k) => mesDe(k.data) === mes).reduce((s, k) => s + k.km, 0);
}

/** O gasto próprio de uma lista de abastecimentos: a recarga da frota não é gasto do motorista e
 *  fica fora do total, mesmo aparecendo na lista (a mesma regra de `totalCargasMes`). */
export function totalCargasVisiveis(cargas: readonly Abastecimento[]): Cents {
  return cargasProprias([...cargas]).reduce((s, c) => s + c.custo, 0);
}

/** Os abastecimentos da vista: os da semana (de TODA a conta, as pontas da semana caem no mês
 *  vizinho) ou os do mês. */
export function cargasDaVista(
  cargas: readonly Abastecimento[],
  mes: YearMonth,
  visao: VisaoCargas,
  semana: Semana | undefined,
): Abastecimento[] {
  return visao === "semana" && semana
    ? naSemana([...cargas], semana)
    : cargas.filter((c) => mesDe(c.data) === mes);
}

/** A nota do tipo de veículo no topo dos Abastecimentos. */
export function notaDoTipoVeiculo(tipo: TipoVeiculo): string {
  return `Veículo ${rotuloTipoVeiculo(tipo).toLowerCase()} — mude em Definições › Veículo.`;
}

/** O que se diz quando uma lista está vazia: a frase e a linha de apoio (as da web). */
export interface Vazio {
  mensagem: string;
  /** A linha de apoio; a versão para leitura (`vazioParaLeitura`) pode ficar sem ela. */
  sub?: string;
}

const SUB_RESUMO_WEB = "Use as abas acima para registar km, abastecimentos e despesas.";
const SUB_DESPESAS_WEB = "Manutenção, seguro, portagens — registe com o botão acima.";

/** SEM USO desde a P8c (o ecrã mostra as frases da web, porque agora há «+» e abas que registam).
 *  Fica à espera de aprovação para apagar (`PENDENCIAS.md`).
 *
 *  O estado vazio para um ecrã SÓ DE LEITURA (a app nativa até haver escrita no Veículo): as duas
 *  frases da web que mandam usar as abas ou «o botão acima» para registar confundem onde as abas só
 *  leem e não há botão por cima da lista. O Resumo fica sem linha de apoio e as Despesas só com os
 *  exemplos. «Toque em + para registar.» mantém-se (o «+» da barra de abas existe). */
export function vazioParaLeitura(v: Vazio): Vazio {
  if (v.sub === SUB_RESUMO_WEB) return { mensagem: v.mensagem };
  if (v.sub === SUB_DESPESAS_WEB)
    return { mensagem: v.mensagem, sub: "Manutenção, seguro, portagens." };
  return v;
}

/** Resumo vazio: «ainda» quando a conta não tem nenhum abastecimento nem despesa, senão o mês. */
export function vazioDoResumo(dados: DadosVeiculo, mes: YearMonth): Vazio {
  return {
    mensagem:
      dados.cargas.length === 0 && dados.despesas.length === 0
        ? "Nenhum registo do veículo ainda"
        : `Nenhum registo do veículo em ${rotuloMes(mes)}`,
    sub: SUB_RESUMO_WEB,
  };
}

export function vazioDeAbastecimentos(
  mes: YearMonth,
  visao: VisaoCargas,
  semana: Semana | undefined,
): Vazio {
  return {
    mensagem:
      visao === "semana" && semana
        ? `Nenhum abastecimento em ${rotuloDaSemana(semana)}`
        : `Nenhum abastecimento em ${rotuloMes(mes)}`,
    sub: "Toque em + para registar.",
  };
}

export function vazioDeDespesas(mes: YearMonth): Vazio {
  return {
    mensagem: `Nenhuma despesa do veículo em ${rotuloMes(mes)}`,
    sub: SUB_DESPESAS_WEB,
  };
}

export function vazioDeFixas(mes: YearMonth): Vazio {
  return {
    mensagem: `Nenhuma despesa fixa do veículo em ${rotuloMes(mes)}`,
    sub: "As já criadas começam ou terminam em outros meses.",
  };
}

export function vazioDeKm(mes: YearMonth): Vazio {
  return {
    mensagem: `Nenhum registo de km em ${rotuloMes(mes)}`,
    sub: "Anote os km de cada viagem ou semana.",
  };
}

/** Os 4 quadros do topo, pela ordem da web. `semana` só vem preenchida com a aba Abastecimentos na
 *  vista Semana: aí o segundo quadro acompanha a lista (total da semana e o intervalo em `sub`);
 *  os outros três ficam mensais. */
export interface KpiVeiculo {
  rotulo: string;
  valor: string;
  sub?: string;
  tom?: "vermelho";
  /** O valor não é dinheiro (km): o modo discreto não o esconde. */
  semEuros?: boolean;
}

export function kpisDoVeiculo(entrada: {
  dados: DadosVeiculo;
  mes: YearMonth;
  mesReal: YearMonth;
  hoje: IsoDate;
  formatar: (cents: Cents) => string;
  semana?: Semana;
}): KpiVeiculo[] {
  const { dados, mes, mesReal, hoje, formatar, semana } = entrada;
  const km = kmDoMes(dados.quilometragem, mes);
  const abastecimentos = semana
    ? totalCargasVisiveis(naSemana(dados.cargas, semana))
    : totalCargasMes(dados, mes);
  return [
    {
      rotulo: "Gasto do mês",
      valor: formatar(totalVeiculoMes(dados, mes, mesReal, hoje)),
      tom: "vermelho",
    },
    {
      rotulo: "Abastecimentos",
      valor: formatar(abastecimentos),
      sub: semana ? rotuloDaSemana(semana) : undefined,
    },
    { rotulo: "Despesas", valor: formatar(totalDespesasVeiculoMes(dados, mes)) },
    { rotulo: "Km no mês", valor: km ? formatarKm(km) : "0", semEuros: true },
  ];
}

/** Uma linha de lista. `detalheLido` e `valorLido` são o que o leitor de ecrã diz (iguais ao que se
 *  vê, menos no modo discreto). `paga` só existe nas fixas. */
export interface LinhaVeiculo {
  id: string;
  /** O que a linha é: no Resumo há abastecimentos e despesas misturados, e o menu da linha
   *  (Editar e Apagar) tem de saber qual abrir. */
  tipo: "carga" | "despesa" | "fixa" | "km";
  nome: string;
  detalhe: string;
  detalheLido: string;
  valor?: string;
  valorLido?: string;
  paga?: boolean;
  /** Só nas fixas: paga sozinha (débito automático), por isso o selo só se lê, não se toca. */
  autoDebit?: boolean;
}

/** As linhas da aba e, se não houver nenhuma, a frase do estado vazio. Quem desenha decide se já
 *  carregou (antes disso não se diz «vazio»). */
export function linhasDoVeiculo(entrada: {
  aba: AbaVeiculo;
  dados: DadosVeiculo;
  mes: YearMonth;
  mesReal: YearMonth;
  hoje: IsoDate;
  visao: VisaoCargas;
  semana: Semana | undefined;
  formatadores: Formatadores;
}): { linhas: LinhaVeiculo[]; vazio: Vazio } {
  const { aba, dados, mes, mesReal, hoje, visao, semana, formatadores: f } = entrada;
  const deMes = <T extends { data: string }>(itens: readonly T[]) =>
    itens.filter((i) => mesDe(i.data) === mes);

  const despesa = (d: DespesaVeiculo): LinhaVeiculo => ({
    id: d.id,
    tipo: "despesa",
    nome: nomeDespesa(d),
    detalhe: detalheDespesa(d),
    detalheLido: detalheDespesa(d),
    valor: f.ver(d.valor),
    valorLido: f.ler(d.valor),
  });

  switch (aba) {
    case "resumo": {
      const cargas = porDataDesc(deMes(dados.cargas)).map((c): LinhaVeiculo => ({
        id: c.id,
        tipo: "carga",
        nome: nomeCargaNoResumo(c),
        detalhe: detalheCargaNoResumo(c),
        detalheLido: detalheCargaNoResumo(c),
        valor: f.ver(c.custo),
        valorLido: f.ler(c.custo),
      }));
      const despesas = porDataDesc(deMes(dados.despesas)).map(despesa);
      return { linhas: [...cargas, ...despesas], vazio: vazioDoResumo(dados, mes) };
    }
    case "cargas": {
      const linhas = porDataDesc(cargasDaVista(dados.cargas, mes, visao, semana)).map(
        (c): LinhaVeiculo => ({
          id: c.id,
          tipo: "carga",
          nome: c.local,
          detalhe: detalheCarga(c, f.ver),
          detalheLido: detalheCarga(c, f.ler),
          valor: f.ver(c.custo),
          valorLido: f.ler(c.custo),
        }),
      );
      return { linhas, vazio: vazioDeAbastecimentos(mes, visao, semana) };
    }
    case "despesas":
      return {
        linhas: porDataDesc(deMes(dados.despesas)).map(despesa),
        vazio: vazioDeDespesas(mes),
      };
    case "fixas": {
      // Pela ordem em que estão guardadas, sem ordenar (como a web).
      const linhas = dados.despesasFixas
        .filter((x) => fixaAtivaNoMes(x, mes))
        .map((x): LinhaVeiculo => ({
          id: x.id,
          tipo: "fixa",
          nome: x.descricao,
          detalhe: detalheFixa(x),
          detalheLido: detalheFixa(x),
          valor: f.ver(x.valor),
          valorLido: f.ler(x.valor),
          // Débito automático paga sozinho a partir do vencimento (`fixaEfetivamentePaga`).
          paga: fixaEfetivamentePaga(x, mes, mesReal, hoje),
          // Como a web: com a marca de débito automático o selo não é botão.
          autoDebit: x.autoDebit === true,
        }));
      return { linhas, vazio: vazioDeFixas(mes) };
    }
    case "km":
      return {
        linhas: porDataDesc(deMes(dados.quilometragem)).map((k) => ({
          id: k.id,
          tipo: "km",
          nome: nomeKm(k),
          detalhe: detalheKm(k),
          detalheLido: detalheKm(k),
        })),
        vazio: vazioDeKm(mes),
      };
  }
}
