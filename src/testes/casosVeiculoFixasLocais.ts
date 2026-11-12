// Prova de paridade do que o ecrã Veículo ESCREVE nas despesas fixas e nos locais de abastecimento
// (fase P8d): criar, editar e encerrar uma fixa; criar, apagar e renomear um local. Os mesmos casos
// correm em três sítios:
//  - na web de verdade (`pages/VeiculoFixasLocaisParidade.test.tsx`: monta a página `Veiculo`,
//    serviços a sério e só o ponto de escrita simulado);
//  - na app nativa (`movel/ecras/EcraVeiculoFixasLocais.test.tsx`, jest, também com os serviços);
//  - na lógica (`services/veiculoFixasLocais.test.ts`): as funções puras de `montarFixaVeiculo.ts` e
//    as validações dos locais mais os serviços do veículo e da configuração.
//
// Cada pacote esperado está escrito À MÃO, caminho a caminho, em CÊNTIMOS: nunca se obtém chamando as
// funções sob teste. O `push` do Firebase é simulado com ids que se contam desde 1 (`ID_1`...).
// «Hoje» é 15/07/2026. Nativa e lógica têm de dar o MESMO pacote (`canonico`, chaves por ordem).
// A web reescreve a fixa inteira ao editar e ao encerrar: nesses casos o pacote da web é outro
// (`pacoteNaWeb`) e compara-se o ESTADO FINAL da fixa (`estadoFinal`), escrito à mão, que tem de ser
// o mesmo nos três sítios. Nos locais o pacote é o mesmo nos três.
//
// A conta (fictícia). Locais Hub Norte, Galp Centro e Repsol Sul; cartões Visa e Conta A.
//  Abastecimentos
//   cE1 04/07 elétrico 20 kWh a € 0,30 = € 6,00  Hub Norte
//   cE2 10/07 elétrico 10 kWh a € 0,40 = € 4,00  Hub Norte
//   cC1 06/07 combustível 40 L a € 1,50 = € 60,00  Galp Centro (não se toca ao renomear Hub Norte)
//  Fixas
//   fxA Lavagem € 15,00 Visa, por pagar, sem dia
//   fxB Seguro auto € 90,00 Visa, paga em julho
//   fxG Ginásio € 20,00 categoria antiga «Manutenção», nota «mensal», dia 5, Visa, débito
//   automático, paga em junho: serve para provar que editar e encerrar não tocam em nada disto.
//
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o: `naWeb` (o que a web faz de diferente) e
// `semMensagemNaWeb` (o HTML trava antes: o campo é obrigatório).

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, DadosVeiculo } from "../types";

export const HOJE_FIXAS_LOCAIS = "2026-07-15";
export const MES_FIXAS_LOCAIS = "2026-07";

export function cfgFixasLocais(): ConfigConta {
  return {
    ...CONFIG_PADRAO,
    currency: "EUR",
    tipoVeiculo: "eletrico",
    diaInicioSemana: 1,
    locaisCarregamento: ["Hub Norte", "Galp Centro", "Repsol Sul"],
    contasCartoes: ["Visa", "Conta A"],
    modoDiscreto: false,
  };
}

/** A conta de um caso (cópia: os testes escrevem nela). */
export function contaFixasLocais(): DadosVeiculo {
  return structuredClone<DadosVeiculo>({
    cargas: [
      {
        id: "cE1",
        data: "2026-07-04",
        kwh: 20,
        precoKwh: 30,
        custo: 600,
        local: "Hub Norte",
      },
      {
        id: "cE2",
        data: "2026-07-10",
        kwh: 10,
        precoKwh: 40,
        custo: 400,
        local: "Hub Norte",
      },
      {
        id: "cC1",
        data: "2026-07-06",
        litros: 40,
        precoLitro: 150,
        custo: 6000,
        local: "Galp Centro",
      },
    ],
    despesas: [],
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
        id: "fxG",
        descricao: "Ginásio",
        valor: 2000,
        categoria: "Manutenção",
        nota: "mensal",
        diaVencimento: 5,
        contaCartao: "Visa",
        autoDebit: true,
        pagoPorMes: { "2026-06": true },
      },
    ],
    quilometragem: [],
  });
}

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

/** O que a pessoa escreve na folha da fixa. Omitido deixa o que a folha traz. */
export interface PassosFixa {
  /** Em dígitos («1800» é 18,00). */
  digitos?: string;
  descricao?: string;
  dia?: string;
}

export type OperacaoFixasLocais =
  | ({ tipo: "criarFixa" } & PassosFixa)
  | {
      tipo: "editarFixa";
      id: string;
      /** O que a folha mostra ao abrir (a nota antiga vem junta à descrição). */
      descricaoAoAbrir?: string;
      diaAoAbrir?: string;
      passos: PassosFixa;
    }
  /** «Apagar» a fixa: só a encerra. */
  | { tipo: "encerrarFixa"; id: string }
  | { tipo: "criarLocal"; nome: string }
  | { tipo: "apagarLocal"; nome: string }
  | { tipo: "renomearLocal"; de: string; para: string };

/** O que se espera: UM pacote (caminho e valor; `null` apaga) ou a frase de uma recusa, sem pacote. */
export type EsperadoFixasLocais = { pacote: Record<string, unknown> } | { recusado: string };

export interface CasoFixasLocais {
  nome: string;
  operacao: OperacaoFixasLocais;
  esperado: EsperadoFixasLocais;
  /** O aviso que a pessoa vê quando grava (a web e a nativa dizem o mesmo). */
  aviso?: string;
  /** A pergunta de apagar (a web e a nativa dizem a mesma). */
  pergunta?: string;
  /** Editar e encerrar: a fixa como fica na conta depois (o que o RTDB guarda: sem `{}` nem
   *  `undefined`), escrita à mão. O mesmo nos três sítios. */
  estadoFinal?: { id: string; fixa: Record<string, unknown> };
  /** A web escreve a fixa inteira: o pacote dela, só para a documentar (o que conta é o estado
   *  final). */
  pacoteNaWeb?: Record<string, unknown>;
  /** O que a WEB faz de diferente, de propósito: outro pacote ou outra frase. */
  naWeb?: EsperadoFixasLocais;
  /** A web trava antes, sem frase (o campo é obrigatório no HTML): nada se grava nem se diz. */
  semMensagemNaWeb?: boolean;
}

const LOCAIS = ["Hub Norte", "Galp Centro", "Repsol Sul"];
const listaDeLocais = (lista: string[]) => ({ pacote: { "cfg/locaisCarregamento": lista } });
const fixaNova = (id: string, fixa: Record<string, unknown>) => ({
  pacote: { [`veiculo/despesasFixas/${id}`]: fixa },
});
const FIM = (id: string) => ({ pacote: { [`veiculo/despesasFixas/${id}/fim`]: "2026-07" } });

/** Os cinco campos que editar grava, cada um no seu caminho (nunca `pagoPorMes`). */
const camposEditados = (
  id: string,
  c: { descricao: string; valor: number; dia: number | null },
) => ({
  pacote: {
    [`veiculo/despesasFixas/${id}/descricao`]: c.descricao,
    [`veiculo/despesasFixas/${id}/valor`]: c.valor,
    [`veiculo/despesasFixas/${id}/diaVencimento`]: c.dia,
    [`veiculo/despesasFixas/${id}/nota`]: null,
    [`veiculo/despesasFixas/${id}/categoria`]: "Veículo",
  },
});

const AVISO_ENCERRADA = "Despesa fixa encerrada — o histórico de meses pagos continua ali";
const FRASE_DIA = "Dia do vencimento deve ser entre 1 e 31.";
const FRASE_NOME_PROIBIDO = "O nome não pode ter . # $ [ ] nem barra.";
const FRASE_REPETIDO = "Já existe um item com esse nome.";

// As fixas depois de editadas ou encerradas (RTDB: sem `pagoPorMes` vazio).
const FXA_BASE = { descricao: "Lavagem", valor: 1500, categoria: "Veículo", contaCartao: "Visa" };
const FXG_BASE = {
  descricao: "Ginásio · mensal",
  valor: 2000,
  categoria: "Veículo",
  contaCartao: "Visa",
  autoDebit: true,
  pagoPorMes: { "2026-06": true },
};

export const CASOS_FIXAS_LOCAIS: CasoFixasLocais[] = [
  // ---- fixas: criar ----
  {
    nome: "criar uma fixa sem dia: 25,00 «Portagem»",
    operacao: { tipo: "criarFixa", digitos: "2500", descricao: "Portagem" },
    esperado: fixaNova("ID_1", {
      descricao: "Portagem",
      valor: 2500,
      categoria: "Veículo",
      pagoPorMes: {},
    }),
    aviso: "Despesa fixa criada",
  },
  {
    nome: "criar uma fixa com dia 15 e a descrição com espaços nas pontas",
    operacao: { tipo: "criarFixa", digitos: "1234", descricao: "  Portagem anual  ", dia: "15" },
    esperado: fixaNova("ID_1", {
      descricao: "Portagem anual",
      valor: 1234,
      categoria: "Veículo",
      diaVencimento: 15,
      pagoPorMes: {},
    }),
    aviso: "Despesa fixa criada",
  },
  // ---- fixas: editar ----
  {
    nome: "editar o valor de Lavagem: 15,00 passa a 18,00 e a conta fica",
    operacao: { tipo: "editarFixa", id: "fxA", passos: { digitos: "1800" } },
    esperado: camposEditados("fxA", { descricao: "Lavagem", valor: 1800, dia: null }),
    pacoteNaWeb: {
      "veiculo/despesasFixas/fxA": { ...FXA_BASE, valor: 1800, pagoPorMes: {} },
    },
    estadoFinal: { id: "fxA", fixa: { ...FXA_BASE, valor: 1800 } },
    aviso: "Despesa fixa atualizada",
  },
  {
    nome: "editar a descrição: as pontas aparadas",
    operacao: { tipo: "editarFixa", id: "fxA", passos: { descricao: "  Lavagem completa  " } },
    esperado: camposEditados("fxA", { descricao: "Lavagem completa", valor: 1500, dia: null }),
    pacoteNaWeb: {
      "veiculo/despesasFixas/fxA": { ...FXA_BASE, descricao: "Lavagem completa", pagoPorMes: {} },
    },
    estadoFinal: { id: "fxA", fixa: { ...FXA_BASE, descricao: "Lavagem completa" } },
    aviso: "Despesa fixa atualizada",
  },
  {
    nome: "editar uma fixa com nota, dia, cartão, débito automático e meses pagos, sem mexer: nada disso aparece no pacote",
    operacao: {
      tipo: "editarFixa",
      id: "fxG",
      descricaoAoAbrir: "Ginásio · mensal",
      diaAoAbrir: "5",
      passos: {},
    },
    esperado: camposEditados("fxG", { descricao: "Ginásio · mensal", valor: 2000, dia: 5 }),
    pacoteNaWeb: {
      "veiculo/despesasFixas/fxG": { ...FXG_BASE, diaVencimento: 5 },
    },
    estadoFinal: { id: "fxG", fixa: { ...FXG_BASE, diaVencimento: 5 } },
    aviso: "Despesa fixa atualizada",
  },
  {
    nome: "editar apagando o dia: o dia sai (null) e o resto fica",
    operacao: { tipo: "editarFixa", id: "fxG", passos: { dia: "" } },
    esperado: camposEditados("fxG", { descricao: "Ginásio · mensal", valor: 2000, dia: null }),
    pacoteNaWeb: { "veiculo/despesasFixas/fxG": { ...FXG_BASE } },
    estadoFinal: { id: "fxG", fixa: { ...FXG_BASE } },
    aviso: "Despesa fixa atualizada",
  },
  {
    nome: "editar o valor de uma fixa paga em julho: a marca de paga fica",
    operacao: { tipo: "editarFixa", id: "fxB", passos: { digitos: "9500" } },
    esperado: camposEditados("fxB", { descricao: "Seguro auto", valor: 9500, dia: null }),
    pacoteNaWeb: {
      "veiculo/despesasFixas/fxB": {
        descricao: "Seguro auto",
        valor: 9500,
        categoria: "Veículo",
        contaCartao: "Visa",
        pagoPorMes: { "2026-07": true },
      },
    },
    estadoFinal: {
      id: "fxB",
      fixa: {
        descricao: "Seguro auto",
        valor: 9500,
        categoria: "Veículo",
        contaCartao: "Visa",
        pagoPorMes: { "2026-07": true },
      },
    },
    aviso: "Despesa fixa atualizada",
  },
  // ---- fixas: encerrar ----
  {
    nome: "encerrar Lavagem: só o fim, em julho",
    operacao: { tipo: "encerrarFixa", id: "fxA" },
    esperado: FIM("fxA"),
    pacoteNaWeb: { "veiculo/despesasFixas/fxA": { ...FXA_BASE, fim: "2026-07", pagoPorMes: {} } },
    estadoFinal: { id: "fxA", fixa: { ...FXA_BASE, fim: "2026-07" } },
    pergunta: "Apagar Lavagem?",
    aviso: AVISO_ENCERRADA,
  },
  {
    nome: "encerrar uma fixa paga em julho: a marca de paga fica",
    operacao: { tipo: "encerrarFixa", id: "fxB" },
    esperado: FIM("fxB"),
    pacoteNaWeb: {
      "veiculo/despesasFixas/fxB": {
        descricao: "Seguro auto",
        valor: 9000,
        categoria: "Veículo",
        contaCartao: "Visa",
        pagoPorMes: { "2026-07": true },
        fim: "2026-07",
      },
    },
    estadoFinal: {
      id: "fxB",
      fixa: {
        descricao: "Seguro auto",
        valor: 9000,
        categoria: "Veículo",
        contaCartao: "Visa",
        pagoPorMes: { "2026-07": true },
        fim: "2026-07",
      },
    },
    pergunta: "Apagar Seguro auto?",
    aviso: AVISO_ENCERRADA,
  },
  {
    nome: "encerrar uma fixa com nota, dia, cartão e débito automático: só o fim",
    operacao: { tipo: "encerrarFixa", id: "fxG" },
    esperado: FIM("fxG"),
    pacoteNaWeb: {
      "veiculo/despesasFixas/fxG": {
        descricao: "Ginásio",
        valor: 2000,
        categoria: "Manutenção",
        nota: "mensal",
        diaVencimento: 5,
        contaCartao: "Visa",
        autoDebit: true,
        pagoPorMes: { "2026-06": true },
        fim: "2026-07",
      },
    },
    estadoFinal: {
      id: "fxG",
      fixa: {
        descricao: "Ginásio",
        valor: 2000,
        categoria: "Manutenção",
        nota: "mensal",
        diaVencimento: 5,
        contaCartao: "Visa",
        autoDebit: true,
        pagoPorMes: { "2026-06": true },
        fim: "2026-07",
      },
    },
    pergunta: "Apagar Ginásio?",
    aviso: AVISO_ENCERRADA,
  },
  // ---- fixas: recusas ----
  {
    nome: "recusa: fixa com valor 0",
    operacao: { tipo: "criarFixa", digitos: "0", descricao: "Portagem" },
    esperado: { recusado: "Valor inválido." },
  },
  {
    nome: "recusa: fixa sem valor",
    operacao: { tipo: "criarFixa", descricao: "Portagem" },
    esperado: { recusado: "Valor inválido." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: fixa só com espaços na descrição",
    operacao: { tipo: "criarFixa", digitos: "2500", descricao: "   " },
    esperado: { recusado: "Descrição obrigatória." },
  },
  {
    nome: "recusa: fixa sem descrição",
    operacao: { tipo: "criarFixa", digitos: "2500" },
    esperado: { recusado: "Descrição obrigatória." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: dia 32",
    operacao: { tipo: "criarFixa", digitos: "2500", descricao: "Portagem", dia: "32" },
    esperado: { recusado: FRASE_DIA },
  },
  {
    nome: "recusa: dia 0",
    operacao: { tipo: "criarFixa", digitos: "2500", descricao: "Portagem", dia: "0" },
    esperado: { recusado: FRASE_DIA },
  },
  {
    nome: "recusa: dia «abc»",
    operacao: { tipo: "criarFixa", digitos: "2500", descricao: "Portagem", dia: "abc" },
    esperado: { recusado: FRASE_DIA },
  },
  {
    nome: "recusa: dia «1e1» (a nativa recusa; a web lê 10 e grava)",
    operacao: { tipo: "criarFixa", digitos: "2500", descricao: "Portagem", dia: "1e1" },
    esperado: { recusado: FRASE_DIA },
    naWeb: fixaNova("ID_1", {
      descricao: "Portagem",
      valor: 2500,
      categoria: "Veículo",
      diaVencimento: 10,
      pagoPorMes: {},
    }),
  },
  {
    nome: "recusa: editar com o valor a 0",
    operacao: { tipo: "editarFixa", id: "fxA", passos: { digitos: "0" } },
    esperado: { recusado: "Valor inválido." },
  },
  // ---- locais: criar ----
  {
    nome: "criar o local «Hub Sul»: a lista cresce um",
    operacao: { tipo: "criarLocal", nome: "Hub Sul" },
    esperado: listaDeLocais([...LOCAIS, "Hub Sul"]),
    aviso: "Hub Sul registado",
  },
  {
    nome: "criar um local com espaços nas pontas: aparado",
    operacao: { tipo: "criarLocal", nome: "  Hub Sul  " },
    esperado: listaDeLocais([...LOCAIS, "Hub Sul"]),
    aviso: "Hub Sul registado",
  },
  {
    nome: "recusa: criar um local que já existe",
    operacao: { tipo: "criarLocal", nome: "Hub Norte" },
    esperado: { recusado: FRASE_REPETIDO },
  },
  {
    nome: "recusa: criar um local só com espaços",
    operacao: { tipo: "criarLocal", nome: "   " },
    esperado: { recusado: "Escreva um nome primeiro." },
  },
  {
    nome: "recusa: local com barra (a nativa recusa, pergunta 16; a web grava)",
    operacao: { tipo: "criarLocal", nome: "Casa/Jardim" },
    esperado: { recusado: FRASE_NOME_PROIBIDO },
    naWeb: listaDeLocais([...LOCAIS, "Casa/Jardim"]),
  },
  {
    nome: "recusa: local com ponto (a nativa recusa, pergunta 16; a web grava)",
    operacao: { tipo: "criarLocal", nome: "Galp 2.0" },
    esperado: { recusado: FRASE_NOME_PROIBIDO },
    naWeb: listaDeLocais([...LOCAIS, "Galp 2.0"]),
  },
  // ---- locais: apagar ----
  {
    nome: "apagar um local sem abastecimentos: sai da lista",
    operacao: { tipo: "apagarLocal", nome: "Repsol Sul" },
    esperado: listaDeLocais(["Hub Norte", "Galp Centro"]),
    pergunta: "Apagar Repsol Sul? Abastecimentos já registados não mudam.",
    aviso: "Repsol Sul apagado",
  },
  {
    nome: "apagar um local com dois abastecimentos: só a lista, os abastecimentos não mudam",
    operacao: { tipo: "apagarLocal", nome: "Hub Norte" },
    esperado: listaDeLocais(["Galp Centro", "Repsol Sul"]),
    pergunta: "Apagar Hub Norte? Abastecimentos já registados não mudam.",
    aviso: "Hub Norte apagado",
  },
  // ---- locais: renomear ----
  {
    nome: "renomear Hub Norte para «Hub Sul»: a lista e os DOIS abastecimentos dele, num só pacote",
    operacao: { tipo: "renomearLocal", de: "Hub Norte", para: "  Hub Sul " },
    esperado: {
      pacote: {
        "cfg/locaisCarregamento": ["Hub Sul", "Galp Centro", "Repsol Sul"],
        "veiculo/cargas/cE1/local": "Hub Sul",
        "veiculo/cargas/cE2/local": "Hub Sul",
      },
    },
    aviso: "Agora chama-se Hub Sul",
  },
  {
    nome: "renomear um local sem abastecimentos: só a lista",
    operacao: { tipo: "renomearLocal", de: "Repsol Sul", para: "Repsol Norte" },
    esperado: {
      pacote: { "cfg/locaisCarregamento": ["Hub Norte", "Galp Centro", "Repsol Norte"] },
    },
    aviso: "Agora chama-se Repsol Norte",
  },
  {
    nome: "recusa: renomear para um nome que já existe",
    operacao: { tipo: "renomearLocal", de: "Hub Norte", para: "Galp Centro" },
    esperado: { recusado: FRASE_REPETIDO },
  },
  {
    nome: "recusa: renomear para o mesmo nome",
    operacao: { tipo: "renomearLocal", de: "Hub Norte", para: "Hub Norte" },
    esperado: { recusado: "O nome é o mesmo." },
  },
  {
    nome: "recusa: renomear para um nome com barra",
    operacao: { tipo: "renomearLocal", de: "Hub Norte", para: "A/B" },
    esperado: { recusado: FRASE_NOME_PROIBIDO },
  },
  {
    nome: "recusa: renomear para só espaços",
    operacao: { tipo: "renomearLocal", de: "Hub Norte", para: "   " },
    esperado: { recusado: "Nome vazio." },
  },
];

// ---------------------------------------------------------------------------------------------
// O estado final de uma fixa depois de um pacote
// ---------------------------------------------------------------------------------------------

type No = Record<string, unknown>;

/** Aplica um pacote (caminhos relativos à conta; `null` apaga) à árvore, como o RTDB. */
function escrever(arvore: No, caminho: string, valor: unknown) {
  const partes = caminho.split("/");
  const ultima = partes.pop()!;
  let no = arvore;
  for (const p of partes) {
    if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
    no = no[p] as No;
  }
  if (valor === null) delete no[ultima];
  else no[ultima] = structuredClone(valor);
}

/** Sem `undefined` nem objetos vazios: o RTDB não os guarda. */
function semVazios(valor: unknown): unknown {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return valor;
  const limpo = Object.fromEntries(
    Object.entries(valor as No)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, semVazios(v)])
      .filter(([, v]) => !(typeof v === "object" && v !== null && Object.keys(v).length === 0)),
  );
  return limpo;
}

/** A fixa `id` da conta depois de aplicar os pacotes pela ordem, como o RTDB a guardaria. */
export function estadoDaFixa(
  conta: DadosVeiculo,
  pacotes: Record<string, unknown>[],
  id: string,
): unknown {
  const arvore: No = {
    veiculo: {
      despesasFixas: Object.fromEntries(
        conta.despesasFixas.map(({ id: i, ...resto }) => [i, structuredClone(resto)]),
      ),
    },
  };
  for (const pacote of pacotes) {
    for (const [caminho, valor] of Object.entries(pacote)) escrever(arvore, caminho, valor);
  }
  const fixas = (arvore.veiculo as No).despesasFixas as No;
  return semVazios(fixas[id]);
}
