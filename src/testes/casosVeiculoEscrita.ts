// Prova de paridade do que o ecrã Veículo ESCREVE (fase P8c): editar e apagar abastecimentos e
// despesas, registar, editar e apagar km, e marcar ou desmarcar uma fixa como paga. Os mesmos casos
// correm em três sítios e têm de dar o MESMO pacote, byte a byte (`canonico`, chaves por ordem):
//  - na web de verdade (`pages/VeiculoEscritaParidade.test.tsx`: monta a página `Veiculo`, serviços
//    a sério e só o ponto de escrita simulado);
//  - na app nativa (`movel/ecras/EcraVeiculoEscrita.test.tsx`, jest, também com os serviços a sério);
//  - na lógica (`utils/tvde-e-veiculo/casosVeiculoEscrita.test.ts`): as funções puras de
//    `montarEdicaoVeiculo.ts` mais os serviços do veículo.
//
// Cada pacote esperado está escrito À MÃO, caminho a caminho, em CÊNTIMOS: nunca se obtém chamando as
// funções sob teste. Os caminhos são relativos à conta (`veiculo/...`). O `push` do Firebase é
// simulado com ids que se contam desde 1 (`ID_1`...). «Hoje» é 15/07/2026.
//
// A conta (fictícia). Locais Hub Norte e Galp Centro; contas Visa e Conta A.
//  Abastecimentos
//   cE1 04/07  elétrico 20 kWh a € 0,30 = € 6,00  Hub Norte  Visa  sessão «S-1»  nota «Norte»
//   cE2 10/07  elétrico 10 kWh a € 0,40 = € 4,00  Galp Centro (dá o palpite de kWh ao mudar de local)
//   cC1 06/07  combustível 40 L a € 1,50 = € 60,00  Galp Centro  Conta A
//   cF1 08/07  elétrico 10 kWh a € 0,25 = € 2,50  Hub Norte  DA FROTA
//  Despesas
//   dV1 09/07  € 45,00  «Revisão», categoria Veículo, Visa
//   dV2 03/07  € 12,00  «Pneus», categoria antiga «Manutenção», nota «frente» (abre como «Pneus · frente»)
//   dEsp 15/07 € 90,00 «Seguro auto», Visa, ESPELHO da fixa fxB em julho (origem fixa)
//   dEsp2a e dEsp2b: espelhos de fxD em julho; dEsp2c: espelho de fxD em JUNHO (a 15/07, a data de hoje)
//  Fixas
//   fxA Lavagem € 15,00 Visa, por pagar; fxB Seguro auto € 90,00 paga em julho (1 espelho);
//   fxC Portagem € 30,00 paga em julho (0 espelhos); fxD Ginásio € 20,00 paga em junho e julho (2 espelhos
//   em julho, 1 em junho); fxE Leasing € 250,00 em débito automático (o selo não é botão)
//  Km: k1 04/07 1234 «Lisboa»; k2 11/07 12345,5 (sem nota).
//
// Contas de arredondamento (JavaScript, `Math.round` arredonda o meio para cima):
//  - custo 5500 em 40 L: 5500/40 = 137,5 → preço 138; 650 em 20 kWh: 32,5 → 33;
//  - 38,5 L a 155: 5967,5 → custo 5968.
//
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o: `naWeb` (o que a web faz de diferente),
// `semMensagemNaWeb` (o HTML trava antes: o campo é obrigatório) e `soNativa`.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, DadosVeiculo, YearMonth } from "../types";

export const HOJE_VEICULO_ESCRITA = "2026-07-15";

export function cfgVeiculoEscrita(tipoVeiculo: ConfigConta["tipoVeiculo"]): ConfigConta {
  return {
    ...CONFIG_PADRAO,
    currency: "EUR",
    tipoVeiculo,
    diaInicioSemana: 1,
    locaisCarregamento: ["Hub Norte", "Galp Centro"],
    contasCartoes: ["Visa", "Conta A"],
    modoDiscreto: false,
  };
}

/** A conta de um caso (cópia: os testes escrevem nela). */
export function contaVeiculoEscrita(): DadosVeiculo {
  return structuredClone<DadosVeiculo>({
    cargas: [
      {
        id: "cE1",
        data: "2026-07-04",
        kwh: 20,
        precoKwh: 30,
        custo: 600,
        local: "Hub Norte",
        contaCartao: "Visa",
        sessao: "S-1",
        nota: "Norte",
      },
      {
        id: "cE2",
        data: "2026-07-10",
        kwh: 10,
        precoKwh: 40,
        custo: 400,
        local: "Galp Centro",
      },
      {
        id: "cC1",
        data: "2026-07-06",
        litros: 40,
        precoLitro: 150,
        custo: 6000,
        local: "Galp Centro",
        contaCartao: "Conta A",
      },
      {
        id: "cF1",
        data: "2026-07-08",
        kwh: 10,
        precoKwh: 25,
        custo: 250,
        local: "Hub Norte",
        frota: true,
      },
    ],
    despesas: [
      {
        id: "dV1",
        data: "2026-07-09",
        valor: 4500,
        categoria: "Veículo",
        descricao: "Revisão",
        contaCartao: "Visa",
      },
      {
        id: "dV2",
        data: "2026-07-03",
        valor: 1200,
        categoria: "Manutenção",
        descricao: "Pneus",
        nota: "frente",
      },
      {
        id: "dEsp",
        data: "2026-07-15",
        valor: 9000,
        categoria: "Veículo",
        descricao: "Seguro auto",
        contaCartao: "Visa",
        origem: "fixa",
        fixaId: "fxB",
        fixaMes: "2026-07",
      },
      {
        id: "dEsp2a",
        data: "2026-07-15",
        valor: 2000,
        categoria: "Veículo",
        descricao: "Ginásio",
        origem: "fixa",
        fixaId: "fxD",
        fixaMes: "2026-07",
      },
      {
        id: "dEsp2b",
        data: "2026-07-15",
        valor: 2000,
        categoria: "Veículo",
        descricao: "Ginásio",
        origem: "fixa",
        fixaId: "fxD",
        fixaMes: "2026-07",
      },
      {
        id: "dEsp2c",
        data: "2026-07-15",
        valor: 2000,
        categoria: "Veículo",
        descricao: "Ginásio",
        origem: "fixa",
        fixaId: "fxD",
        fixaMes: "2026-06",
      },
    ],
    despesasFixas: [
      {
        id: "fxA",
        descricao: "Lavagem",
        valor: 1500,
        categoria: "Veículo",
        contaCartao: "Visa",
        pagoPorMes: {},
      },
      {
        id: "fxB",
        descricao: "Seguro auto",
        valor: 9000,
        categoria: "Veículo",
        contaCartao: "Visa",
        pagoPorMes: { "2026-07": true },
      },
      {
        id: "fxC",
        descricao: "Portagem",
        valor: 3000,
        categoria: "Veículo",
        pagoPorMes: { "2026-07": true },
      },
      {
        id: "fxD",
        descricao: "Ginásio",
        valor: 2000,
        categoria: "Veículo",
        pagoPorMes: { "2026-06": true, "2026-07": true },
      },
      {
        id: "fxE",
        descricao: "Leasing",
        valor: 25000,
        categoria: "Veículo",
        contaCartao: "Visa",
        autoDebit: true,
        diaVencimento: 10,
        pagoPorMes: {},
      },
    ],
    quilometragem: [
      { id: "k1", data: "2026-07-04", km: 1234, nota: "Lisboa" },
      { id: "k2", data: "2026-07-11", km: 12345.5 },
    ],
  });
}

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

/** O que a pessoa muda na folha de um abastecimento. Omitido deixa o que a folha traz. */
export interface PassosCarga {
  /** «unidade» troca para €/kWh ou €/litro. */
  modo?: "unidade";
  /** Em dígitos («700» é 7,00): o custo total, ou o preço por unidade no modo «unidade». */
  digitos?: string;
  /** O texto do campo de kWh ou litros (apaga o que lá estava). */
  quantidade?: string;
  /** «hoje» é 15/07/2026 e «ontem» 14/07/2026 (os atalhos do seletor de data). */
  data?: "hoje" | "ontem";
  local?: string;
  /** O nome do cartão; vazio escolhe «Sem conta». */
  conta?: string;
  sessao?: string;
  nota?: string;
  frota?: boolean;
}

export interface PassosDespesa {
  digitos?: string;
  descricao?: string;
  data?: "hoje" | "ontem";
  conta?: string;
}

export interface PassosKm {
  /** O texto do campo «Km». */
  km?: string;
  data?: "hoje" | "ontem";
  nota?: string;
}

export type OperacaoVeiculo =
  | { tipo: "editarCarga"; id: string; passos: PassosCarga }
  | { tipo: "apagarCarga"; id: string }
  | { tipo: "editarDespesa"; id: string; passos: PassosDespesa; descricaoAoAbrir?: string }
  | { tipo: "apagarDespesa"; id: string }
  | ({ tipo: "criarKm" } & PassosKm)
  | ({ tipo: "editarKm"; id: string; kmAoAbrir?: string } & PassosKm)
  | { tipo: "apagarKm"; id: string }
  /** Toca no selo da fixa: marca se estava por pagar, desmarca se estava paga. */
  | { tipo: "alternarPaga"; fixaId: string };

/** O que se espera: UM pacote (caminho e valor; `null` apaga) ou a frase de uma recusa, sem pacote. */
export type Esperado = { pacote: Record<string, unknown> } | { recusado: string };

export interface CasoVeiculoEscrita {
  nome: string;
  /** O tipo de veículo da configuração; omissão «eletrico». */
  tipoVeiculo?: ConfigConta["tipoVeiculo"];
  /** O mês do cabeçalho; omissão «2026-07». */
  mes?: YearMonth;
  operacao: OperacaoVeiculo;
  esperado: Esperado;
  /** O aviso que a pessoa vê quando grava (a web e a nativa dizem o mesmo). */
  aviso?: string;
  /** A pergunta de apagar, na web. */
  pergunta?: string;
  /** A pergunta de apagar na nativa, quando difere da da web (o espelho de uma fixa avisa). */
  perguntaNativa?: string;
  /** O que a WEB faz de diferente, de propósito: outro pacote ou outra frase. */
  naWeb?: Esperado;
  /** A web trava antes, sem frase (o campo é obrigatório no HTML): nada se grava nem se diz. */
  semMensagemNaWeb?: boolean;
}

// Os registos como estão na conta, escritos à mão para os pacotes que só mudam um campo.
const CE1 = {
  data: "2026-07-04",
  kwh: 20,
  precoKwh: 30,
  custo: 600,
  local: "Hub Norte",
  contaCartao: "Visa",
  sessao: "S-1",
  nota: "Norte",
};
const CC1 = {
  data: "2026-07-06",
  litros: 40,
  precoLitro: 150,
  custo: 6000,
  local: "Galp Centro",
  contaCartao: "Conta A",
};
const CF1 = { data: "2026-07-08", kwh: 10, precoKwh: 25, custo: 250, local: "Hub Norte" };
const DV1 = {
  data: "2026-07-09",
  valor: 4500,
  categoria: "Veículo",
  descricao: "Revisão",
  contaCartao: "Visa",
};
const DESP_ESPELHO = {
  data: "2026-07-15",
  categoria: "Veículo",
  descricao: "Seguro auto",
  contaCartao: "Visa",
};

const cargaPacote = (id: string, registo: Record<string, unknown>) => ({
  pacote: { [`veiculo/cargas/${id}`]: registo },
});
const despesaPacote = (id: string, registo: Record<string, unknown>) => ({
  pacote: { [`veiculo/despesas/${id}`]: registo },
});
const kmPacote = (id: string, registo: Record<string, unknown>) => ({
  pacote: { [`veiculo/quilometragem/${id}`]: registo },
});

export const CASOS_VEICULO_ESCRITA: CasoVeiculoEscrita[] = [
  // ---- editar um abastecimento ----
  {
    nome: "carga elétrica, custo total: 6,00 passa a 7,00 (preço 700/20 = 35)",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { digitos: "700" } },
    esperado: cargaPacote("cE1", { ...CE1, custo: 700, precoKwh: 35 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "carga elétrica, €/kWh: 25,5 kWh a 0,40 = 10,20",
    operacao: {
      tipo: "editarCarga",
      id: "cE1",
      passos: { modo: "unidade", digitos: "40", quantidade: "25,5" },
    },
    esperado: cargaPacote("cE1", { ...CE1, kwh: 25.5, precoKwh: 40, custo: 1020 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "a combustível, custo total: 55,00 em 40 L (preço 137,5 arredonda para 138)",
    tipoVeiculo: "combustao",
    operacao: { tipo: "editarCarga", id: "cC1", passos: { digitos: "5500" } },
    esperado: cargaPacote("cC1", { ...CC1, custo: 5500, precoLitro: 138 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "a combustível, €/litro: 38,5 L a 1,55 = 59,68 (5967,5 arredonda para 5968)",
    tipoVeiculo: "combustao",
    operacao: {
      tipo: "editarCarga",
      id: "cC1",
      passos: { modo: "unidade", digitos: "155", quantidade: "38,5" },
    },
    esperado: cargaPacote("cC1", { ...CC1, litros: 38.5, precoLitro: 155, custo: 5968 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "híbrido, o elétrico edita como elétrico: 6,50 em 20 kWh (preço 32,5 arredonda para 33)",
    tipoVeiculo: "hibrido",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { digitos: "650" } },
    esperado: cargaPacote("cE1", { ...CE1, custo: 650, precoKwh: 33 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "híbrido, o elétrico em €/kWh: 20 kWh a 0,32 = 6,40",
    tipoVeiculo: "hibrido",
    operacao: {
      tipo: "editarCarga",
      id: "cE1",
      passos: { modo: "unidade", digitos: "32", quantidade: "20" },
    },
    esperado: cargaPacote("cE1", { ...CE1, precoKwh: 32, custo: 640 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "híbrido, o de combustível edita como combustível: 50 L por 60,00 (preço 120)",
    tipoVeiculo: "hibrido",
    operacao: { tipo: "editarCarga", id: "cC1", passos: { quantidade: "50" } },
    esperado: cargaPacote("cC1", { ...CC1, litros: 50, precoLitro: 120 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "híbrido, o de combustível em €/litro: 40 L a 1,60 = 64,00",
    tipoVeiculo: "hibrido",
    operacao: {
      tipo: "editarCarga",
      id: "cC1",
      passos: { modo: "unidade", digitos: "160", quantidade: "40" },
    },
    esperado: cargaPacote("cC1", { ...CC1, precoLitro: 160, custo: 6400 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "frota ligada: passa a levar frota true",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { frota: true } },
    esperado: cargaPacote("cE1", { ...CE1, frota: true }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "frota desligada: a chave sai do registo",
    operacao: { tipo: "editarCarga", id: "cF1", passos: { frota: false } },
    esperado: cargaPacote("cF1", CF1),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "tirar o cartão: a chave contaCartao sai do registo",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { conta: "" } },
    esperado: cargaPacote("cE1", {
      data: "2026-07-04",
      kwh: 20,
      precoKwh: 30,
      custo: 600,
      local: "Hub Norte",
      sessao: "S-1",
      nota: "Norte",
    }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "sessão e nota novas (a nota aparada)",
    operacao: {
      tipo: "editarCarga",
      id: "cE1",
      passos: { sessao: "S-2", nota: "  carga rápida  " },
    },
    esperado: cargaPacote("cE1", { ...CE1, sessao: "S-2", nota: "carga rápida" }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "sessão e nota apagadas: as chaves saem do registo",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { sessao: "", nota: "" } },
    esperado: cargaPacote("cE1", {
      data: "2026-07-04",
      kwh: 20,
      precoKwh: 30,
      custo: 600,
      local: "Hub Norte",
      contaCartao: "Visa",
    }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "outro local e outra data: o palpite dá 600/40 = 15 kWh (preço 40)",
    operacao: {
      tipo: "editarCarga",
      id: "cE1",
      passos: { local: "Galp Centro", data: "ontem" },
    },
    esperado: cargaPacote("cE1", {
      ...CE1,
      data: "2026-07-14",
      local: "Galp Centro",
      kwh: 15,
      precoKwh: 40,
    }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "custo zero é válido (carregador grátis): preço 0",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { digitos: "0" } },
    esperado: cargaPacote("cE1", { ...CE1, custo: 0, precoKwh: 0 }),
    aviso: "Abastecimento atualizado",
  },
  {
    nome: "registo elétrico num veículo de combustão: a nativa edita-o como elétrico, a web pede litros",
    tipoVeiculo: "combustao",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { digitos: "700" } },
    esperado: cargaPacote("cE1", { ...CE1, custo: 700, precoKwh: 35 }),
    aviso: "Abastecimento atualizado",
    // A web usa o tipo do veículo e não o do registo: o campo de litros fica vazio e obrigatório.
    naWeb: { recusado: "Litros inválido." },
    semMensagemNaWeb: true,
  },
  // ---- recusas ao editar um abastecimento ----
  {
    nome: "recusa: «12abc» kWh (a nativa recusa; a web lê 12 e grava)",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { quantidade: "12abc" } },
    esperado: { recusado: "kWh inválido." },
    naWeb: { pacote: { "veiculo/cargas/cE1": { ...CE1, kwh: 12, precoKwh: 50 } } },
  },
  {
    nome: "recusa: «1e2» kWh (a nativa recusa; a web lê 100 e grava)",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { quantidade: "1e2" } },
    esperado: { recusado: "kWh inválido." },
    naWeb: { pacote: { "veiculo/cargas/cE1": { ...CE1, kwh: 100, precoKwh: 6 } } },
  },
  {
    nome: "recusa: 0 kWh",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { quantidade: "0" } },
    esperado: { recusado: "kWh inválido." },
  },
  {
    nome: "recusa: kWh vazio",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { quantidade: "" } },
    esperado: { recusado: "kWh inválido." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: custo vazio",
    operacao: { tipo: "editarCarga", id: "cE1", passos: { digitos: "" } },
    esperado: { recusado: "Custo total inválido." },
    semMensagemNaWeb: true,
  },
  // ---- editar uma despesa do veículo ----
  {
    nome: "despesa: o valor passa a 50,00",
    operacao: { tipo: "editarDespesa", id: "dV1", passos: { digitos: "5000" } },
    esperado: despesaPacote("dV1", { ...DV1, valor: 5000 }),
    aviso: "Despesa atualizada",
  },
  {
    nome: "despesa: a descrição fica aparada",
    operacao: { tipo: "editarDespesa", id: "dV1", passos: { descricao: "  Revisão geral  " } },
    esperado: despesaPacote("dV1", { ...DV1, descricao: "Revisão geral" }),
    aviso: "Despesa atualizada",
  },
  {
    nome: "despesa: ontem e sem conta (a chave sai do registo)",
    operacao: { tipo: "editarDespesa", id: "dV1", passos: { data: "ontem", conta: "" } },
    esperado: despesaPacote("dV1", {
      data: "2026-07-14",
      valor: 4500,
      categoria: "Veículo",
      descricao: "Revisão",
    }),
    aviso: "Despesa atualizada",
  },
  {
    nome: "despesa antiga com nota: abre «Pneus · frente», a nota sai e a categoria passa a Veículo",
    operacao: {
      tipo: "editarDespesa",
      id: "dV2",
      passos: { digitos: "1300" },
      descricaoAoAbrir: "Pneus · frente",
    },
    esperado: despesaPacote("dV2", {
      data: "2026-07-03",
      valor: 1300,
      categoria: "Veículo",
      descricao: "Pneus · frente",
    }),
    aviso: "Despesa atualizada",
  },
  {
    nome: "despesa: guardar sem mexer dá o mesmo registo",
    operacao: { tipo: "editarDespesa", id: "dV1", passos: {} },
    esperado: despesaPacote("dV1", DV1),
    aviso: "Despesa atualizada",
  },
  {
    nome: "o espelho de uma fixa paga: a nativa mantém origem, fixaId e fixaMes; a web perde-os",
    operacao: { tipo: "editarDespesa", id: "dEsp", passos: { digitos: "9500" } },
    esperado: despesaPacote("dEsp", {
      ...DESP_ESPELHO,
      valor: 9500,
      origem: "fixa",
      fixaId: "fxB",
      fixaMes: "2026-07",
    }),
    aviso: "Despesa atualizada",
    naWeb: despesaPacote("dEsp", { ...DESP_ESPELHO, valor: 9500 }),
  },
  // ---- recusas ao editar uma despesa ----
  {
    nome: "recusa: despesa com valor 0",
    operacao: { tipo: "editarDespesa", id: "dV1", passos: { digitos: "0" } },
    esperado: { recusado: "Valor inválido." },
  },
  {
    nome: "recusa: despesa só com espaços na descrição",
    operacao: { tipo: "editarDespesa", id: "dV1", passos: { descricao: "   " } },
    esperado: { recusado: "Descrição obrigatória." },
  },
  {
    nome: "recusa: despesa sem descrição",
    operacao: { tipo: "editarDespesa", id: "dV1", passos: { descricao: "" } },
    esperado: { recusado: "Descrição obrigatória." },
    semMensagemNaWeb: true,
  },
  // ---- apagar ----
  {
    nome: "apagar um abastecimento pago com cartão: só a chave dele, mais nada",
    operacao: { tipo: "apagarCarga", id: "cE1" },
    esperado: { pacote: { "veiculo/cargas/cE1": null } },
    pergunta: "Apagar este abastecimento?",
    aviso: "Abastecimento apagado",
  },
  {
    nome: "apagar um abastecimento a combustível",
    operacao: { tipo: "apagarCarga", id: "cC1" },
    esperado: { pacote: { "veiculo/cargas/cC1": null } },
    pergunta: "Apagar este abastecimento?",
    aviso: "Abastecimento apagado",
  },
  {
    nome: "apagar uma despesa do veículo",
    operacao: { tipo: "apagarDespesa", id: "dV1" },
    esperado: { pacote: { "veiculo/despesas/dV1": null } },
    pergunta: "Apagar esta despesa do veículo?",
    aviso: "Despesa apagada",
  },
  {
    nome: "apagar o espelho de uma fixa: a marca de paga fica; a nativa avisa na pergunta",
    operacao: { tipo: "apagarDespesa", id: "dEsp" },
    esperado: { pacote: { "veiculo/despesas/dEsp": null } },
    pergunta: "Apagar esta despesa do veículo?",
    perguntaNativa:
      "Apagar esta despesa do veículo? A fixa continua marcada como paga em julho 2026.",
    aviso: "Despesa apagada",
  },
  {
    nome: "apagar um registo de km",
    operacao: { tipo: "apagarKm", id: "k1" },
    esperado: { pacote: { "veiculo/quilometragem/k1": null } },
    pergunta: "Apagar este registo de km?",
    aviso: "Registo apagado",
  },
  // ---- km: criar ----
  {
    nome: "km: registar 1234 hoje",
    operacao: { tipo: "criarKm", km: "1234" },
    esperado: kmPacote("ID_1", { km: 1234, data: "2026-07-15" }),
    aviso: "Quilometragem registada",
  },
  {
    nome: "km: 12345,5 com vírgula, ontem e nota",
    operacao: { tipo: "criarKm", km: "12345,5", data: "ontem", nota: "Porto" },
    esperado: kmPacote("ID_1", { km: 12345.5, data: "2026-07-14", nota: "Porto" }),
    aviso: "Quilometragem registada",
  },
  {
    nome: "km: 1234.5 com ponto",
    operacao: { tipo: "criarKm", km: "1234.5" },
    esperado: kmPacote("ID_1", { km: 1234.5, data: "2026-07-15" }),
    aviso: "Quilometragem registada",
  },
  {
    nome: "km: nota só com espaços não leva a chave",
    operacao: { tipo: "criarKm", km: "10", nota: "   " },
    esperado: kmPacote("ID_1", { km: 10, data: "2026-07-15" }),
    aviso: "Quilometragem registada",
  },
  // ---- km: editar ----
  {
    nome: "km: editar 1234 para 1500, o resto fica",
    operacao: { tipo: "editarKm", id: "k1", kmAoAbrir: "1234", km: "1500" },
    esperado: kmPacote("k1", { km: 1500, data: "2026-07-04", nota: "Lisboa" }),
    aviso: "Registo atualizado",
  },
  {
    nome: "km: apagar a nota tira a chave",
    operacao: { tipo: "editarKm", id: "k1", nota: "" },
    esperado: kmPacote("k1", { km: 1234, data: "2026-07-04" }),
    aviso: "Registo atualizado",
  },
  {
    nome: "km: 12345,5 abre como «12345,5» e guardar sem mexer dá o mesmo registo",
    operacao: { tipo: "editarKm", id: "k2", kmAoAbrir: "12345,5" },
    esperado: kmPacote("k2", { km: 12345.5, data: "2026-07-11" }),
    aviso: "Registo atualizado",
  },
  {
    nome: "km: nova data e nota num registo sem nota",
    operacao: { tipo: "editarKm", id: "k2", data: "ontem", nota: "Viagem" },
    esperado: kmPacote("k2", { km: 12345.5, data: "2026-07-14", nota: "Viagem" }),
    aviso: "Registo atualizado",
  },
  // ---- km: recusas ----
  {
    nome: "recusa: km 0",
    operacao: { tipo: "criarKm", km: "0" },
    esperado: { recusado: "Km inválido." },
  },
  {
    nome: "recusa: km negativo",
    operacao: { tipo: "criarKm", km: "-5" },
    esperado: { recusado: "Km inválido." },
  },
  {
    nome: "recusa: km «abc»",
    operacao: { tipo: "criarKm", km: "abc" },
    esperado: { recusado: "Km inválido." },
  },
  {
    nome: "recusa: km «12abc» (a nativa recusa; a web lê 12 e grava)",
    operacao: { tipo: "criarKm", km: "12abc" },
    esperado: { recusado: "Km inválido." },
    naWeb: kmPacote("ID_1", { km: 12, data: "2026-07-15" }),
  },
  {
    nome: "recusa: km «1e2» (a nativa recusa; a web lê 100 e grava)",
    operacao: { tipo: "criarKm", km: "1e2" },
    esperado: { recusado: "Km inválido." },
    naWeb: kmPacote("ID_1", { km: 100, data: "2026-07-15" }),
  },
  {
    nome: "recusa: km vazio",
    operacao: { tipo: "criarKm", km: "" },
    esperado: { recusado: "Km inválido." },
    semMensagemNaWeb: true,
  },
  // ---- fixas: marcar e desmarcar como paga ----
  {
    nome: "marcar paga em julho: a despesa-espelho (data de hoje) e a marca, num só pacote",
    operacao: { tipo: "alternarPaga", fixaId: "fxA" },
    esperado: {
      pacote: {
        "veiculo/despesas/ID_1": {
          descricao: "Lavagem",
          valor: 1500,
          data: "2026-07-15",
          categoria: "Veículo",
          contaCartao: "Visa",
          origem: "fixa",
          fixaId: "fxA",
          fixaMes: "2026-07",
        },
        "veiculo/despesasFixas/fxA/pagoPorMes/2026-07": true,
      },
    },
    aviso: "Pago em julho 2026",
  },
  {
    nome: "marcar paga num mês passado: a despesa-espelho leva a data de HOJE (é o fluxo de caixa)",
    mes: "2026-06",
    operacao: { tipo: "alternarPaga", fixaId: "fxA" },
    esperado: {
      pacote: {
        "veiculo/despesas/ID_1": {
          descricao: "Lavagem",
          valor: 1500,
          data: "2026-07-15",
          categoria: "Veículo",
          contaCartao: "Visa",
          origem: "fixa",
          fixaId: "fxA",
          fixaMes: "2026-06",
        },
        "veiculo/despesasFixas/fxA/pagoPorMes/2026-06": true,
      },
    },
    aviso: "Pago em junho 2026",
  },
  {
    nome: "desmarcar sem nenhum espelho: só a marca",
    operacao: { tipo: "alternarPaga", fixaId: "fxC" },
    esperado: { pacote: { "veiculo/despesasFixas/fxC/pagoPorMes/2026-07": null } },
    aviso: "Marcado como pendente",
  },
  {
    nome: "desmarcar com um espelho: a marca e o espelho",
    operacao: { tipo: "alternarPaga", fixaId: "fxB" },
    esperado: {
      pacote: {
        "veiculo/despesasFixas/fxB/pagoPorMes/2026-07": null,
        "veiculo/despesas/dEsp": null,
      },
    },
    aviso: "Marcado como pendente",
  },
  {
    nome: "desmarcar com dois espelhos: os dois do mês e nenhum de junho",
    operacao: { tipo: "alternarPaga", fixaId: "fxD" },
    esperado: {
      pacote: {
        "veiculo/despesasFixas/fxD/pagoPorMes/2026-07": null,
        "veiculo/despesas/dEsp2a": null,
        "veiculo/despesas/dEsp2b": null,
      },
    },
    aviso: "Marcado como pendente",
  },
  {
    nome: "desmarcar em junho: só o espelho de junho",
    mes: "2026-06",
    operacao: { tipo: "alternarPaga", fixaId: "fxD" },
    esperado: {
      pacote: {
        "veiculo/despesasFixas/fxD/pagoPorMes/2026-06": null,
        "veiculo/despesas/dEsp2c": null,
      },
    },
    aviso: "Marcado como pendente",
  },
];

/** A fixa em débito automático não oferece botão: o selo só mostra o estado. */
export const FIXA_AUTOMATICA = "fxE";
