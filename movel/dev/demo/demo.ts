// Os dados inventados do modo demo (ver `sessao/modoDemo.ts`). Na produção o Metro esvazia esta
// pasta, por isso nada daqui entra no bundle. Só mexe nas stores: não chama serviços nem o banco.
// Descrições genéricas, sem marcas nem pessoas; datas à volta de hoje; valores em cêntimos.
import { LogBox } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { normalizarConfig } from "@partilhado/services/cfgService";
import type { ConfigCadastro } from "../../registo/cadastroPerfil";
import type {
  ConfigConta,
  ConfigContaBruta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  EventoCalendario,
  Fundo,
  IsoDate,
  Parcela,
  Receita,
  Transferencia,
} from "@partilhado/types";
import { hojeIso, mesDe, somarDias, somarMeses } from "@partilhado/utils/lancamentos/calculos";
import { CATEGORIA_DESPESA_VEICULO } from "@partilhado/utils/tvde-e-veiculo/montarVeiculo";
import type { Agendada } from "../../agendadas/agendadas";
import { useAgendadasStore } from "../../agendadas/agendadasStore";
import { UID_DEMO } from "../../sessao/modoDemo";

const CONTA = "Conta à ordem";
const POUPANCA = "Poupança";
const CARTAO = "Cartão principal";
const CARTAO_VIAGEM = "Cartão viagem";

export interface DadosDemo {
  /** A configuração como fica gravada em `fin_v5/cfg` (ver `contaRevisao.ts`); `cfg` é a lida. */
  cfgBruta: ConfigContaBruta;
  cfg: ConfigConta;
  receitas: Receita[];
  despesas: DespesaCorrente[];
  fixas: DespesaFixa[];
  parcelas: Parcela[];
  transferencias: Transferencia[];
  eventos: EventoCalendario[];
  fundos: Fundo[];
  agendadas: Agendada[];
  veiculo: DadosVeiculo;
}

/** A conta de exemplo, com as datas contadas a partir de `hoje`. Nunca cai no futuro, a não ser
 *  os eventos, o prazo da meta e as fixas e parcelas, que são do mês. */
export function dadosDemo(hoje: IsoDate): DadosDemo {
  const mes = mesDe(hoje);
  const antes = (dias: number) => somarDias(hoje, -dias);
  const meses = [somarMeses(mes, -2), somarMeses(mes, -1), mes];
  const mesesHistorico = [somarMeses(mes, -5), somarMeses(mes, -4), somarMeses(mes, -3), ...meses];
  const mesesAnteriores = mesesHistorico.slice(0, 5);

  const receitas: Receita[] = mesesHistorico.flatMap((m, i) => [
    {
      id: `demo-sal-${i}`,
      descricao: "Salário",
      valor: i < 2 ? 178000 : 185000,
      data: `${m}-01`,
      fonte: "Salário",
      conta: CONTA,
    },
  ]);
  // Receitas extras nos meses anteriores e no mês atual para dar histórico rico de 6 meses.
  const extrasAnteriores: Array<{
    mesIdx: number;
    dia: string;
    descricao: string;
    valor: number;
    conta: string;
  }> = [
    { mesIdx: 0, dia: "12", descricao: "Consultoria", valor: 22000, conta: POUPANCA },
    { mesIdx: 0, dia: "24", descricao: "Reembolso seguro", valor: 8500, conta: CONTA },
    { mesIdx: 1, dia: "10", descricao: "Trabalho extra", valor: 28000, conta: CONTA },
    { mesIdx: 1, dia: "19", descricao: "Venda de artigos", valor: 9500, conta: POUPANCA },
    { mesIdx: 2, dia: "08", descricao: "Bónus trimestral", valor: 45000, conta: CONTA },
    { mesIdx: 2, dia: "21", descricao: "Consultoria", valor: 19000, conta: POUPANCA },
    { mesIdx: 3, dia: "14", descricao: "Trabalho extra", valor: 31000, conta: CONTA },
    { mesIdx: 3, dia: "26", descricao: "Reembolso saúde", valor: 7200, conta: CONTA },
    { mesIdx: 4, dia: "11", descricao: "Consultoria", valor: 24000, conta: POUPANCA },
    { mesIdx: 4, dia: "22", descricao: "Trabalho extra", valor: 26500, conta: CONTA },
  ];
  for (const [idx, e] of extrasAnteriores.entries()) {
    receitas.push({
      id: `demo-rec-hist-${idx}`,
      descricao: e.descricao,
      valor: e.valor,
      data: `${mesesAnteriores[e.mesIdx]}-${e.dia}`,
      fonte: "Extra",
      conta: e.conta,
    });
  }
  receitas.push(
    {
      id: "demo-extra",
      descricao: "Trabalho extra",
      valor: 32000,
      data: antes(9),
      fonte: "Extra",
      conta: CONTA,
    },
    {
      id: "demo-reemb",
      descricao: "Reembolso saúde",
      valor: 6500,
      data: antes(14),
      fonte: "Extra",
      conta: CONTA,
    },
  );

  // Despesas correntes dos 5 meses anteriores (variação mensal realista para Análise e gráficos).
  const despesasHistorico: DespesaCorrente[] = mesesAnteriores.flatMap((m, i) => {
    const fator = [0.92, 1.08, 0.96, 1.12, 1.03][i];
    const v = (base: number) => Math.round(base * fator);
    return [
      {
        id: `demo-h-${i}-1`,
        descricao: "Supermercado",
        valor: v(7450),
        data: `${m}-04`,
        categoria: "Alimentação",
        contaCartao: CONTA,
      },
      {
        id: `demo-h-${i}-2`,
        descricao: "Transportes públicos",
        valor: 4000,
        data: `${m}-06`,
        categoria: "Transporte",
        contaCartao: CONTA,
      },
      {
        id: `demo-h-${i}-3`,
        descricao: "Restaurante",
        valor: v(4300),
        data: `${m}-09`,
        categoria: "Lazer",
        contaCartao: CARTAO,
      },
      {
        id: `demo-h-${i}-4`,
        descricao: "Supermercado",
        valor: v(6820),
        data: `${m}-14`,
        categoria: "Alimentação",
        contaCartao: CARTAO,
      },
      {
        id: `demo-h-${i}-5`,
        descricao: "Farmácia",
        valor: v(2450),
        data: `${m}-16`,
        categoria: "Saúde",
        contaCartao: CONTA,
      },
      {
        id: `demo-h-${i}-6`,
        descricao: i % 2 === 0 ? "Roupa" : "Livraria",
        valor: v(5600),
        data: `${m}-19`,
        categoria: "Compras",
        contaCartao: i % 2 === 0 ? CARTAO : CARTAO_VIAGEM,
      },
      {
        id: `demo-h-${i}-7`,
        descricao: i % 2 === 0 ? "Cinema" : "Concerto",
        valor: v(2900),
        data: `${m}-22`,
        categoria: "Lazer",
        contaCartao: CARTAO,
      },
      {
        id: `demo-h-${i}-8`,
        descricao: "Supermercado",
        valor: v(5940),
        data: `${m}-25`,
        categoria: "Alimentação",
        contaCartao: CONTA,
      },
      {
        id: `demo-h-${i}-9`,
        descricao: "Padaria e café",
        valor: v(1480),
        data: `${m}-27`,
        categoria: "Alimentação",
        contaCartao: CONTA,
      },
    ];
  });

  const despesas: DespesaCorrente[] = [
    ...despesasHistorico,
    {
      id: "demo-d1",
      descricao: "Supermercado",
      valor: 4235,
      data: antes(1),
      categoria: "Alimentação",
      contaCartao: CONTA,
    },
    {
      id: "demo-d2",
      descricao: "Farmácia",
      valor: 1290,
      data: antes(3),
      categoria: "Saúde",
      contaCartao: CONTA,
    },
    {
      id: "demo-d3",
      descricao: "Restaurante",
      valor: 3650,
      data: antes(5),
      categoria: "Lazer",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d4",
      descricao: "Cinema",
      valor: 1800,
      data: antes(8),
      categoria: "Lazer",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d5",
      descricao: "Supermercado",
      valor: 6120,
      data: antes(12),
      categoria: "Alimentação",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d6",
      descricao: "Roupa",
      valor: 4999,
      data: antes(18),
      categoria: "Compras",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d7",
      descricao: "Transportes públicos",
      valor: 4000,
      data: antes(24),
      categoria: "Transporte",
      contaCartao: CONTA,
    },
    {
      id: "demo-d8",
      descricao: "Supermercado",
      valor: 5480,
      data: antes(33),
      categoria: "Alimentação",
      contaCartao: CONTA,
    },
    {
      id: "demo-d9",
      descricao: "Padaria",
      valor: 870,
      data: antes(40),
      categoria: "Alimentação",
      contaCartao: CONTA,
    },
    {
      id: "demo-d10",
      descricao: "Livraria",
      valor: 2390,
      data: antes(47),
      categoria: "Compras",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d11",
      descricao: "Supermercado",
      valor: 7015,
      data: antes(63),
      categoria: "Alimentação",
      contaCartao: CONTA,
    },
    {
      id: "demo-d12",
      descricao: "Jantar",
      valor: 4200,
      data: antes(70),
      categoria: "Lazer",
      contaCartao: CARTAO,
    },
    {
      // O lançamento do 2.º mês pago do Telemóvel (demo-p1), pago com o cartão de crédito: é o que
      // deixa o detalhe dele oferecer «Dividir no cartão».
      id: "demo-d13",
      descricao: "Telemóvel",
      valor: 10000,
      data: `${meses[1]}-18`,
      categoria: "Compras",
      contaCartao: CARTAO,
      origem: "parc",
      parcelaId: "demo-p1",
      parcelaMes: meses[1],
      nota: "2ª de 6",
    },
    {
      id: "demo-d14",
      descricao: "Café e pequeno-almoço",
      valor: 640,
      data: antes(2),
      categoria: "Alimentação",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d15",
      descricao: "Supermercado",
      valor: 5180,
      data: antes(4),
      categoria: "Alimentação",
      contaCartao: CONTA,
    },
    {
      id: "demo-d16",
      descricao: "Ótica",
      valor: 8900,
      data: antes(6),
      categoria: "Saúde",
      contaCartao: CARTAO_VIAGEM,
    },
    {
      id: "demo-d17",
      descricao: "Uber",
      valor: 1420,
      data: antes(7),
      categoria: "Transporte",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d18",
      descricao: "Material escritório",
      valor: 2790,
      data: antes(10),
      categoria: "Compras",
      contaCartao: CARTAO,
    },
    {
      id: "demo-d19",
      descricao: "Talho",
      valor: 3450,
      data: antes(11),
      categoria: "Alimentação",
      contaCartao: CONTA,
    },
    {
      id: "demo-d20",
      descricao: "Concerto",
      valor: 4500,
      data: antes(13),
      categoria: "Lazer",
      contaCartao: CARTAO_VIAGEM,
    },
    {
      id: "demo-d21",
      descricao: "Farmácia",
      valor: 1960,
      data: antes(15),
      categoria: "Saúde",
      contaCartao: CONTA,
    },
    {
      id: "demo-d22",
      descricao: "Restaurante",
      valor: 5200,
      data: antes(17),
      categoria: "Lazer",
      contaCartao: CARTAO,
    },
  ];

  const pagoAte = (m: number) => Object.fromEntries(meses.slice(0, m).map((x) => [x, true]));
  const pagoHistorico = (incluirAtual: boolean) =>
    Object.fromEntries((incluirAtual ? mesesHistorico : mesesAnteriores).map((x) => [x, true]));
  const fixas: DespesaFixa[] = [
    {
      id: "demo-f1",
      descricao: "Renda",
      valor: 65000,
      categoria: "Casa",
      contaCartao: CONTA,
      diaVencimento: 5,
      pagoPorMes: pagoHistorico(true),
    },
    {
      id: "demo-f2",
      descricao: "Internet",
      valor: 3999,
      categoria: "Casa",
      contaCartao: CONTA,
      diaVencimento: 12,
      pagoPorMes: pagoHistorico(false),
    },
    {
      id: "demo-f3",
      descricao: "Ginásio",
      valor: 3500,
      categoria: "Saúde",
      contaCartao: CONTA,
      diaVencimento: 20,
      pagoPorMes: pagoHistorico(false),
    },
    {
      id: "demo-f4",
      descricao: "Streaming",
      valor: 999,
      categoria: "Assinaturas",
      contaCartao: CARTAO,
      diaVencimento: 15,
      autoDebit: true,
      pagoPorMes: {},
    },
    {
      id: "demo-f5",
      descricao: "Eletricidade",
      valor: 5840,
      categoria: "Casa",
      contaCartao: CONTA,
      diaVencimento: 22,
      pagoPorMes: pagoHistorico(false),
    },
    {
      id: "demo-f6",
      descricao: "Telemóvel",
      valor: 1890,
      categoria: "Assinaturas",
      contaCartao: CONTA,
      diaVencimento: 28,
      pagoPorMes: pagoHistorico(false),
    },
  ];

  const parcelas: Parcela[] = [
    {
      id: "demo-p1",
      descricao: "Telemóvel",
      total: 60000,
      numParcelas: 6,
      primeiroMes: meses[0],
      categoria: "Compras",
      cartao: CONTA,
      diaVencimento: 18,
      pagoPorMes: pagoAte(2),
    },
    {
      // Cobrada por débito direto no cartão de crédito: entra na fatura.
      id: "demo-p2",
      descricao: "Sofá",
      total: 89900,
      numParcelas: 10,
      primeiroMes: meses[1],
      categoria: "Casa",
      cartao: CARTAO,
      autoDebit: true,
      pagoPorMes: {},
    },
    {
      id: "demo-p3",
      descricao: "Portátil",
      total: 120000,
      numParcelas: 12,
      primeiroMes: meses[0],
      categoria: "Compras",
      cartao: CARTAO,
      intermediador: "Klarna",
      pagoPorMes: pagoAte(2),
    },
    {
      id: "demo-p4",
      descricao: "Máquina de café",
      total: 36000,
      numParcelas: 6,
      primeiroMes: meses[1],
      categoria: "Casa",
      cartao: CARTAO,
      pagoPorMes: {},
    },
    {
      id: "demo-p5",
      descricao: "Bicicleta",
      total: 48000,
      numParcelas: 8,
      primeiroMes: meses[0],
      categoria: "Lazer",
      cartao: CONTA,
      pagoPorMes: pagoAte(2),
    },
    {
      id: "demo-p6",
      descricao: "Monitor",
      total: 30000,
      numParcelas: 6,
      primeiroMes: meses[1],
      categoria: "Compras",
      cartao: CARTAO,
      pagoPorMes: {},
    },
    {
      id: "demo-p7",
      descricao: "Aspirador",
      total: 24000,
      numParcelas: 4,
      primeiroMes: meses[1],
      categoria: "Casa",
      cartao: CARTAO_VIAGEM,
      pagoPorMes: {},
    },
    {
      id: "demo-p8",
      descricao: "Colchão",
      total: 60000,
      numParcelas: 10,
      primeiroMes: meses[0],
      categoria: "Casa",
      cartao: CARTAO,
      pagoPorMes: pagoAte(2),
    },
    {
      id: "demo-p9",
      descricao: "Relógio",
      total: 27000,
      numParcelas: 6,
      primeiroMes: meses[1],
      categoria: "Compras",
      cartao: CARTAO,
      intermediador: "PayPal",
      pagoPorMes: {},
    },
    {
      id: "demo-p10",
      descricao: "Secretária",
      total: 22000,
      numParcelas: 4,
      primeiroMes: meses[1],
      categoria: "Casa",
      cartao: CONTA,
      pagoPorMes: {},
    },
    {
      id: "demo-p11",
      descricao: "Câmara fotográfica",
      total: 72000,
      numParcelas: 12,
      primeiroMes: meses[0],
      categoria: "Lazer",
      cartao: CARTAO,
      pagoPorMes: pagoAte(2),
    },
    {
      id: "demo-p12",
      descricao: "Óculos graduados",
      total: 28000,
      numParcelas: 4,
      primeiroMes: meses[1],
      categoria: "Saúde",
      cartao: CARTAO,
      pagoPorMes: {},
    },
    {
      id: "demo-p13",
      descricao: "Mala de viagem",
      total: 18000,
      numParcelas: 3,
      primeiroMes: meses[1],
      categoria: "Compras",
      cartao: CARTAO_VIAGEM,
      pagoPorMes: {},
    },
    {
      id: "demo-p14",
      descricao: "Curso online",
      total: 32000,
      numParcelas: 8,
      primeiroMes: meses[0],
      categoria: "Compras",
      cartao: CARTAO,
      pagoPorMes: pagoAte(2),
    },
    {
      id: "demo-p15",
      descricao: "Impressora",
      total: 15000,
      numParcelas: 3,
      primeiroMes: meses[1],
      categoria: "Casa",
      cartao: CONTA,
      pagoPorMes: {},
    },
    {
      id: "demo-p16",
      descricao: "Sapatilhas",
      total: 12000,
      numParcelas: 3,
      primeiroMes: meses[1],
      categoria: "Compras",
      cartao: CARTAO,
      intermediador: "Klarna",
      pagoPorMes: {},
    },
    {
      id: "demo-p17",
      descricao: "Mochila",
      total: 9000,
      numParcelas: 3,
      primeiroMes: meses[1],
      categoria: "Compras",
      cartao: CARTAO,
      pagoPorMes: {},
    },
    // Duas parcelas já liquidadas para testar o bloco discreto «Liquidadas (2)».
    {
      id: "demo-p18",
      descricao: "Auriculares",
      total: 9000,
      numParcelas: 3,
      primeiroMes: meses[0],
      categoria: "Compras",
      cartao: CARTAO,
      pagoPorMes: pagoAte(3),
    },
    {
      id: "demo-p19",
      descricao: "Teclado mecânico",
      total: 11000,
      numParcelas: 2,
      primeiroMes: meses[0],
      categoria: "Compras",
      cartao: CONTA,
      pagoPorMes: pagoAte(2),
    },
  ];

  const transferencias: Transferencia[] = [
    ...mesesAnteriores.map((m, i) => ({
      id: `demo-t-hist-${i}`,
      data: `${m}-03`,
      de: CONTA,
      para: POUPANCA,
      valor: 25000,
      descricao: "Reforço da poupança",
    })),
    {
      id: "demo-t1",
      data: antes(6),
      de: CONTA,
      para: CARTAO,
      valor: 20000,
      descricao: "Reforço do cartão",
    },
  ];

  const eventos: EventoCalendario[] = [
    { id: "demo-e1", titulo: "Dentista", data: somarDias(hoje, 3), valor: 4500 },
    { id: "demo-e2", titulo: "Revisão do carro", data: somarDias(hoje, 11), valor: 12000 },
    { id: "demo-e3", titulo: "Aniversário", data: somarDias(hoje, 19) },
  ];

  const fundos: Fundo[] = [
    { id: "demo-m1", nome: "Fundo de emergência", alvo: 300000, atual: 125000 },
    { id: "demo-m2", nome: "Férias", alvo: 150000, atual: 42000, prazo: somarDias(hoje, 180) },
  ];

  const agendadas: Agendada[] = [
    {
      id: "demo-ag-1",
      tipo: "despesa",
      descricao: "Ginásio",
      valor: 3990,
      data: hoje,
      etiqueta: "Saúde",
      conta: CONTA,
      criadoEm: 1,
    },
    {
      id: "demo-ag-2",
      tipo: "receita",
      descricao: "Freelance",
      valor: 15000,
      data: antes(1),
      etiqueta: "Extra",
      conta: CONTA,
      criadoEm: 2,
    },
  ];

  const veiculo: DadosVeiculo = {
    cargas: [
      ...mesesAnteriores.flatMap((m, i) => [
        {
          id: `demo-ch-${i}-1`,
          data: `${m}-08`,
          kwh: 36 + i * 2,
          precoKwh: 15,
          custo: (36 + i * 2) * 15,
          local: "Casa",
          contaCartao: CONTA,
        },
        {
          id: `demo-ch-${i}-2`,
          data: `${m}-21`,
          kwh: 28 + i,
          precoKwh: 49,
          custo: (28 + i) * 49,
          local: "Posto rápido",
          contaCartao: CARTAO,
        },
      ]),
      {
        id: "demo-c1",
        data: antes(2),
        kwh: 38,
        precoKwh: 15,
        custo: 570,
        local: "Casa",
        contaCartao: CONTA,
      },
      {
        id: "demo-c2",
        data: antes(9),
        kwh: 30,
        precoKwh: 49,
        custo: 1470,
        local: "Posto rápido",
        contaCartao: CARTAO,
      },
      {
        id: "demo-c3",
        data: antes(16),
        kwh: 40,
        precoKwh: 15,
        custo: 600,
        local: "Casa",
        contaCartao: CONTA,
      },
    ],
    despesas: [
      {
        id: "demo-v-h1",
        data: `${mesesAnteriores[1]}-15`,
        valor: 9500,
        categoria: CATEGORIA_DESPESA_VEICULO,
        descricao: "Pneus e alinhamento",
        contaCartao: CARTAO,
      },
      {
        id: "demo-v-h2",
        data: `${mesesAnteriores[3]}-11`,
        valor: 1500,
        categoria: CATEGORIA_DESPESA_VEICULO,
        descricao: "Lavagem completa",
        contaCartao: CONTA,
      },
      {
        id: "demo-v1",
        data: antes(7),
        valor: 1200,
        categoria: CATEGORIA_DESPESA_VEICULO,
        descricao: "Lavagem",
        contaCartao: CARTAO,
      },
      {
        id: "demo-v2",
        data: antes(27),
        valor: 32000,
        categoria: CATEGORIA_DESPESA_VEICULO,
        descricao: "Seguro",
        contaCartao: CONTA,
      },
    ],
    despesasFixas: [],
    quilometragem: [
      ...mesesAnteriores.map((m, i) => ({
        id: `demo-kh-${i}`,
        data: `${m}-25`,
        km: 520 + i * 35,
      })),
      { id: "demo-k1", data: antes(4), km: 180 },
      { id: "demo-k2", data: antes(11), km: 145 },
      { id: "demo-k3", data: antes(35), km: 210 },
    ],
  };

  // O cadastro do perfil já feito (`registo/cadastroPerfil.ts`): sem a marca o layout da conta
  // ficava à espera da rede, que o demo nunca observa, e mostrava o esqueleto para sempre.
  const marcaDoCadastro: Pick<ConfigCadastro, "cadastroConcluido"> = { cadastroConcluido: true };
  // Passa pela mesma leitura da conta vinda do banco: as instituições saem dos campos antigos.
  const cfgBruta: ConfigContaBruta = {
    ...marcaDoCadastro,
    contasCartoes: [CONTA, POUPANCA, CARTAO, CARTAO_VIAGEM],
    tipoCartao: {
      [CONTA]: "debit",
      [POUPANCA]: "debit",
      [CARTAO]: "credit",
      [CARTAO_VIAGEM]: "credit",
    },
    diaFechamentoFatura: { [CARTAO]: 20, [CARTAO_VIAGEM]: 10 },
    diaVencimentoFatura: { [CARTAO]: 25, [CARTAO_VIAGEM]: 15 },
    saldosIniciais: { [CONTA]: 150000, [POUPANCA]: 320000 },
    intermediadoresParcelamento: ["Klarna", "PayPal"],
    orcamentos: {
      Alimentação: 35000,
      Lazer: 12000,
      Transporte: 8000,
      Compras: 10000,
      Saúde: 12000,
    },
    metaPoupanca: 40000,
    locaisCarregamento: ["Casa", "Posto rápido"],
    theme: "system",
    // Ícones escolhidos, como numa conta real: sem eles as linhas caem no ícone genérico.
    categoriaIcone: {
      Alimentação: "utensils",
      Saúde: "pill",
      Lazer: "film",
      Compras: "shopping-cart",
      Transporte: "bus",
      Casa: "home",
      Assinaturas: "tv",
      [CATEGORIA_DESPESA_VEICULO]: "car",
      Salário: "briefcase",
      Extra: "hand-coins",
    },
  };
  const cfg = normalizarConfig(cfgBruta);

  return {
    cfgBruta,
    cfg,
    receitas,
    despesas,
    fixas,
    parcelas,
    transferencias,
    eventos,
    fundos,
    agendadas,
    veiculo,
  };
}

/** Põe os dados de exemplo nas stores, todas marcadas como carregadas (sem esqueletos). */
export function carregarDadosDemo(hoje: IsoDate = hojeIso()): void {
  const d = dadosDemo(hoje);
  const pronto = { carregado: true, erro: false };
  useCfgStore.setState({ cfg: d.cfg, ...pronto });
  useReceitasStore.setState({ itens: d.receitas, ...pronto });
  useDespesasStore.setState({ itens: d.despesas, ...pronto });
  useDespesasFixasStore.setState({ itens: d.fixas, ...pronto });
  useParcelasStore.setState({ itens: d.parcelas, ...pronto });
  useTransferenciasStore.setState({ itens: d.transferencias, ...pronto });
  useEventosStore.setState({ itens: d.eventos, ...pronto });
  useFundosStore.setState({ itens: d.fundos, ...pronto });
  useAgendadasStore.setState({ itens: d.agendadas, ...pronto });
  useVeiculoStore.setState({ dados: d.veiculo, ...pronto });
  useTvdeStore.setState(pronto);
}

const SESSAO_DEMO = { uid: UID_DEMO, email: "demo@exemplo.invalid" };

/** Sessão inventada, sem Firebase. O Auth (só em memória no demo) anuncia «sem sessão» ao
 *  arrancar; a sessão do demo volta logo a pôr-se. Sem avisos do LogBox por cima das capturas. */
export function entrarNoDemo(): void {
  LogBox.ignoreAllLogs();
  const fixar = () => {
    const s = useAuthStore.getState();
    if (s.status !== "autenticado" || s.sessao?.uid !== UID_DEMO)
      useAuthStore.setState({ status: "autenticado", sessao: SESSAO_DEMO });
  };
  fixar();
  useAuthStore.subscribe(fixar);
}
