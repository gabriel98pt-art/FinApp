// Prova de paridade do registo de despesa e receita simples (fase P4a) e da edição e do apagar
// (P4b): os mesmos casos correm no formulário da web (`layout/RegistroRapidoParidade.test.tsx`,
// vitest) e na folha da app nativa (`movel/componentes/RegistoRapido.test.tsx`, jest). Cada um diz
// o que a pessoa faz e o pacote que tem de chegar à gravação; os dois lados registam cada
// `gravarValor`/`gravarPatch` como `{caminho: valor}` e comparam com `canonico` (chaves por
// ordem), byte a byte.
//
// Hoje é sempre 15/07/2026 (a data do relógio nos testes); o id do registo é sempre `ID_FIXO`.

import {
  MSG_BLOQUEIO_APAGAR_CARTOES,
  MSG_BLOQUEIO_APAGAR_PARCELA,
  MSG_BLOQUEIO_EDITAR_CARTOES,
  MSG_BLOQUEIO_EDITAR_PARCELA,
} from "../utils/lancamentos/montarRegisto";

export const ID_FIXO = "ID_FIXO";
/** A data de «hoje» nos testes: ambos fixam o relógio aqui. */
export const HOJE_DOS_CASOS = { ano: 2026, mes: 7, dia: 15 };

export interface CasoRegisto {
  nome: string;
  tipo: "despesa" | "receita";
  descricao: string;
  /** O que se escreve no campo de dinheiro, dígito a dígito (cêntimos). */
  digitos: string;
  /** «hoje» e «ontem» são os atalhos; uma data escolhe-se no calendário. */
  data: "hoje" | "ontem" | `${number}-${number}-${number}`;
  /** Categoria (despesa) ou fonte (receita) escolhida; vazio = não escolhe. */
  etiqueta: string;
  /** Conta escolhida; vazio = não escolhe. */
  conta: string;
  /** Configuração da conta. */
  categorias: string[];
  fontes: string[];
  contas: string[];
  /** P4d: «Reembolso» em vez de «Gasto» (só despesa). */
  reembolso?: boolean;
  /** P4d: a despesa original escolhida (o id de uma das `existentes`). */
  reembolsoDe?: string;
  /** Despesas que já existem na conta (com `id`), de onde se escolhe a do reembolso. */
  existentes?: Record<string, unknown>[];
  /** Pacote esperado, ou o erro que a folha mostra e sem nada gravado. */
  esperado: { pacote: Record<string, unknown> } | { erro: string };
}

const CATEGORIAS = ["Alimentação", "Transporte", "Outros", "Lazer"];
const FONTES = ["Salário", "TVDE", "Outros"];
const CONTAS = ["Nubank", "Carteira"];
const ERRO_VALOR = "Valor inválido. Use por exemplo 12,50";
const ERRO_CONTA = "Escolha o cartão ou conta.";

const base = {
  descricao: "Café",
  digitos: "1250",
  data: "hoje" as const,
  etiqueta: "",
  conta: "",
  categorias: CATEGORIAS,
  fontes: FONTES,
  contas: [] as string[],
};

const despesa = (
  c: Partial<CasoRegisto> & Pick<CasoRegisto, "nome" | "esperado">,
): CasoRegisto => ({
  ...base,
  tipo: "despesa",
  ...c,
});
const receita = (
  c: Partial<CasoRegisto> & Pick<CasoRegisto, "nome" | "esperado">,
): CasoRegisto => ({
  ...base,
  tipo: "receita",
  descricao: "Salário de julho",
  ...c,
});

/** Uma despesa que já existe, de onde se escolhe a do reembolso. */
const JANTAR = {
  id: "DESP1",
  descricao: "Jantar de grupo",
  valor: 8000,
  data: "2026-07-10",
  categoria: "Alimentação",
};

const pacoteDespesa = (v: Record<string, unknown>) => ({
  pacote: { [`despesasCorrentes/${ID_FIXO}`]: v },
});
const pacoteReceita = (v: Record<string, unknown>) => ({
  pacote: { [`receitas/${ID_FIXO}`]: v },
});

export const CASOS_REGISTO: CasoRegisto[] = [
  despesa({
    nome: "despesa com categoria escolhida",
    etiqueta: "Alimentação",
    esperado: pacoteDespesa({
      descricao: "Café",
      valor: 1250,
      data: "2026-07-15",
      categoria: "Alimentação",
    }),
  }),
  despesa({
    nome: "despesa sem categoria cai em Outros pelo nome, não pela posição",
    esperado: pacoteDespesa({
      descricao: "Café",
      valor: 1250,
      data: "2026-07-15",
      categoria: "Outros",
    }),
  }),
  despesa({
    nome: "despesa sem categoria e sem Outros na lista cai na primeira",
    categorias: ["Saúde", "Casa"],
    esperado: pacoteDespesa({
      descricao: "Café",
      valor: 1250,
      data: "2026-07-15",
      categoria: "Saúde",
    }),
  }),
  despesa({
    nome: "despesa com a lista de categorias vazia cai em Outros",
    categorias: [],
    esperado: pacoteDespesa({
      descricao: "Café",
      valor: 1250,
      data: "2026-07-15",
      categoria: "Outros",
    }),
  }),
  despesa({
    nome: "despesa com conta escolhida",
    contas: CONTAS,
    conta: "Nubank",
    etiqueta: "Transporte",
    esperado: pacoteDespesa({
      descricao: "Café",
      valor: 1250,
      data: "2026-07-15",
      categoria: "Transporte",
      contaCartao: "Nubank",
    }),
  }),
  despesa({
    nome: "despesa de ontem, um cêntimo",
    digitos: "1",
    data: "ontem",
    etiqueta: "Lazer",
    esperado: pacoteDespesa({
      descricao: "Café",
      valor: 1,
      data: "2026-07-14",
      categoria: "Lazer",
    }),
  }),
  despesa({
    nome: "despesa com uma data escolhida no calendário",
    data: "2026-07-03",
    etiqueta: "Alimentação",
    esperado: pacoteDespesa({
      descricao: "Café",
      valor: 1250,
      data: "2026-07-03",
      categoria: "Alimentação",
    }),
  }),
  despesa({
    nome: "despesa com valor grande e descrição com acentos e símbolos",
    descricao: "Pão & café – manhã ☕",
    digitos: "123456789",
    etiqueta: "Alimentação",
    esperado: pacoteDespesa({
      descricao: "Pão & café – manhã ☕",
      valor: 123456789,
      data: "2026-07-15",
      categoria: "Alimentação",
    }),
  }),
  receita({
    nome: "receita com fonte escolhida",
    etiqueta: "TVDE",
    esperado: pacoteReceita({
      descricao: "Salário de julho",
      valor: 1250,
      data: "2026-07-15",
      fonte: "TVDE",
    }),
  }),
  receita({
    nome: "receita sem fonte cai em Outros",
    esperado: pacoteReceita({
      descricao: "Salário de julho",
      valor: 1250,
      data: "2026-07-15",
      fonte: "Outros",
    }),
  }),
  receita({
    nome: "receita com a lista de fontes vazia cai em Outros",
    fontes: [],
    esperado: pacoteReceita({
      descricao: "Salário de julho",
      valor: 1250,
      data: "2026-07-15",
      fonte: "Outros",
    }),
  }),
  receita({
    nome: "receita sem fonte e sem Outros na lista cai na primeira",
    fontes: ["Aluguer", "Prémios"],
    esperado: pacoteReceita({
      descricao: "Salário de julho",
      valor: 1250,
      data: "2026-07-15",
      fonte: "Aluguer",
    }),
  }),
  receita({
    nome: "receita com conta escolhida e data do calendário",
    contas: CONTAS,
    conta: "Carteira",
    etiqueta: "Salário",
    data: "2026-07-01",
    digitos: "250000",
    esperado: pacoteReceita({
      descricao: "Salário de julho",
      valor: 250000,
      data: "2026-07-01",
      fonte: "Salário",
      conta: "Carteira",
    }),
  }),
  despesa({
    nome: "despesa com valor zero é recusada",
    digitos: "0",
    esperado: { erro: ERRO_VALOR },
  }),
  despesa({
    nome: "despesa sem escolher a conta, havendo contas, é recusada",
    contas: CONTAS,
    etiqueta: "Alimentação",
    esperado: { erro: ERRO_CONTA },
  }),
  receita({
    nome: "receita sem escolher a conta, havendo contas, é recusada",
    contas: CONTAS,
    etiqueta: "TVDE",
    esperado: { erro: ERRO_CONTA },
  }),
  // ---- reembolso (P4d) ----
  despesa({
    nome: "reembolso solto: valor negativo, origem reemb e sem despesa de origem",
    descricao: "Estorno",
    digitos: "7500",
    etiqueta: "Alimentação",
    reembolso: true,
    esperado: pacoteDespesa({
      descricao: "Estorno",
      valor: -7500,
      data: "2026-07-15",
      categoria: "Alimentação",
      origem: "reemb",
    }),
  }),
  despesa({
    nome: "reembolso ligado a uma despesa",
    descricao: "Reembolso do jantar",
    digitos: "5000",
    etiqueta: "Alimentação",
    reembolso: true,
    reembolsoDe: "DESP1",
    existentes: [JANTAR],
    esperado: pacoteDespesa({
      descricao: "Reembolso do jantar",
      valor: -5000,
      data: "2026-07-15",
      categoria: "Alimentação",
      origem: "reemb",
      reembolsoDeId: "DESP1",
    }),
  }),
  despesa({
    nome: "reembolso com a conta escolhida depois de marcar Reembolso",
    descricao: "Estorno",
    digitos: "300",
    contas: CONTAS,
    conta: "Carteira",
    etiqueta: "Lazer",
    reembolso: true,
    esperado: pacoteDespesa({
      descricao: "Estorno",
      valor: -300,
      data: "2026-07-15",
      categoria: "Lazer",
      contaCartao: "Carteira",
      origem: "reemb",
    }),
  }),
  despesa({
    nome: "reembolso sem escolher a conta, havendo contas, é recusado",
    descricao: "Estorno",
    contas: CONTAS,
    etiqueta: "Lazer",
    reembolso: true,
    esperado: { erro: ERRO_CONTA },
  }),
];

// ---- Edição e apagar (P4b) ----

/** O id do registo que já existia e se edita ou apaga. */
export const ID_EDITADO = "ID_EDITADO";

/** Uma edição: o registo guardado (`antes`, tal como está no banco, sem id), o que a pessoa muda
 *  (o que falta fica como estava) e o registo INTEIRO que tem de ser gravado no mesmo caminho. */
export interface CasoEdicao {
  nome: string;
  tipo: "despesa" | "receita";
  antes: Record<string, unknown>;
  muda: {
    descricao?: string;
    /** Substitui o valor: apaga o que lá está e escreve estes dígitos (vazio = fica sem valor). */
    digitos?: string;
    data?: "hoje" | "ontem" | `${number}-${number}-${number}`;
    etiqueta?: string;
    conta?: string;
    /** P4d: passa a «Reembolso» (true) ou a «Gasto» (false). */
    reembolso?: boolean;
    /** P4d: escolhe a despesa original (id de uma das `existentes`). */
    reembolsoDe?: string;
  };
  categorias: string[];
  fontes: string[];
  contas: string[];
  /** Outras despesas da conta (com `id`), de onde se escolhe a do reembolso. */
  existentes?: Record<string, unknown>[];
  esperado: { pacote: Record<string, unknown> } | { erro: string };
}

/** Apagar a partir de uma linha da lista. `pacote` é o que se grava; `bloqueado` é o aviso da
 *  nativa, sem nada gravado (igual à web). */
export interface CasoApagar {
  nome: string;
  tipo: "despesa" | "receita";
  antes: Record<string, unknown>;
  esperado: { pacote: Record<string, unknown> } | { bloqueado: string };
}

const edicao = (
  c: Partial<CasoEdicao> & Pick<CasoEdicao, "nome" | "antes" | "muda" | "esperado">,
): CasoEdicao => ({
  tipo: "despesa",
  categorias: CATEGORIAS,
  fontes: FONTES,
  contas: [],
  ...c,
});

const antesDespesa = {
  descricao: "Café",
  valor: 1250,
  data: "2026-07-10",
  categoria: "Alimentação",
};
const antesReceita = {
  descricao: "Salário de julho",
  valor: 250000,
  data: "2026-07-01",
  fonte: "Salário",
};
const caminhoDespesa = `despesasCorrentes/${ID_EDITADO}`;
const caminhoReceita = `receitas/${ID_EDITADO}`;

export const CASOS_EDICAO: CasoEdicao[] = [
  edicao({
    nome: "editar o valor de uma despesa",
    antes: antesDespesa,
    muda: { digitos: "999" },
    esperado: { pacote: { [caminhoDespesa]: { ...antesDespesa, valor: 999 } } },
  }),
  edicao({
    nome: "editar a descrição e a categoria",
    antes: antesDespesa,
    muda: { descricao: "Pão & café ☕", etiqueta: "Lazer" },
    esperado: {
      pacote: {
        [caminhoDespesa]: { ...antesDespesa, descricao: "Pão & café ☕", categoria: "Lazer" },
      },
    },
  }),
  edicao({
    nome: "editar a data com o atalho ontem",
    antes: antesDespesa,
    muda: { data: "ontem" },
    esperado: { pacote: { [caminhoDespesa]: { ...antesDespesa, data: "2026-07-14" } } },
  }),
  edicao({
    nome: "editar a data no calendário",
    antes: antesDespesa,
    muda: { data: "2026-07-03" },
    esperado: { pacote: { [caminhoDespesa]: { ...antesDespesa, data: "2026-07-03" } } },
  }),
  edicao({
    nome: "editar a conta de uma despesa",
    antes: { ...antesDespesa, contaCartao: "Nubank" },
    contas: CONTAS,
    muda: { conta: "Carteira" },
    esperado: {
      pacote: { [caminhoDespesa]: { ...antesDespesa, contaCartao: "Carteira" } },
    },
  }),
  edicao({
    nome: "despesa sem conta ganha uma conta",
    antes: antesDespesa,
    contas: CONTAS,
    muda: { conta: "Nubank" },
    esperado: { pacote: { [caminhoDespesa]: { ...antesDespesa, contaCartao: "Nubank" } } },
  }),
  edicao({
    nome: "sem contas na configuração, a conta antiga mantém-se",
    antes: { ...antesDespesa, contaCartao: "Banco antigo" },
    muda: { digitos: "500" },
    esperado: {
      pacote: { [caminhoDespesa]: { ...antesDespesa, valor: 500, contaCartao: "Banco antigo" } },
    },
  }),
  edicao({
    nome: "sem conta e sem contas na configuração, o registo continua sem o campo",
    antes: antesDespesa,
    muda: { descricao: "Café da manhã" },
    esperado: { pacote: { [caminhoDespesa]: { ...antesDespesa, descricao: "Café da manhã" } } },
  }),
  edicao({
    nome: "despesa de uma fixa paga mantém a origem e as ligações",
    antes: {
      ...antesDespesa,
      origem: "fixa",
      fixaId: "FIXA1",
      fixaMes: "2026-07",
      nota: "Ref. julho",
    },
    muda: { digitos: "1300" },
    esperado: {
      pacote: {
        [caminhoDespesa]: {
          ...antesDespesa,
          valor: 1300,
          origem: "fixa",
          fixaId: "FIXA1",
          fixaMes: "2026-07",
          nota: "Ref. julho",
        },
      },
    },
  }),
  edicao({
    nome: "ajuste de reconciliação editado não perde o recon",
    antes: { ...antesDespesa, origem: "recon" },
    muda: { descricao: "Ajuste de julho" },
    esperado: {
      pacote: {
        [caminhoDespesa]: { ...antesDespesa, descricao: "Ajuste de julho", origem: "recon" },
      },
    },
  }),
  edicao({
    nome: "editar o valor de uma receita",
    tipo: "receita",
    antes: antesReceita,
    muda: { digitos: "260000" },
    esperado: { pacote: { [caminhoReceita]: { ...antesReceita, valor: 260000 } } },
  }),
  edicao({
    nome: "editar a fonte e a data de uma receita",
    tipo: "receita",
    antes: antesReceita,
    muda: { etiqueta: "TVDE", data: "2026-07-05" },
    esperado: {
      pacote: { [caminhoReceita]: { ...antesReceita, fonte: "TVDE", data: "2026-07-05" } },
    },
  }),
  edicao({
    nome: "receita recorrente com nota mantém os campos extra",
    tipo: "receita",
    antes: { ...antesReceita, conta: "Carteira", recorrente: true, nota: "Todos os meses" },
    contas: CONTAS,
    muda: { descricao: "Salário" },
    esperado: {
      pacote: {
        [caminhoReceita]: {
          ...antesReceita,
          descricao: "Salário",
          conta: "Carteira",
          recorrente: true,
          nota: "Todos os meses",
        },
      },
    },
  }),
  edicao({
    nome: "ajuste de reconciliação de receita editado não perde o recon",
    tipo: "receita",
    antes: { ...antesReceita, origem: "recon" },
    muda: { digitos: "100" },
    esperado: { pacote: { [caminhoReceita]: { ...antesReceita, valor: 100, origem: "recon" } } },
  }),
  edicao({
    nome: "passar uma despesa a reembolso nega o valor e põe a origem",
    antes: antesDespesa,
    muda: { reembolso: true },
    esperado: {
      pacote: { [caminhoDespesa]: { ...antesDespesa, valor: -1250, origem: "reemb" } },
    },
  }),
  edicao({
    nome: "editar um reembolso mantém o sinal, a origem e a ligação",
    antes: { ...antesDespesa, valor: -7500, origem: "reemb", reembolsoDeId: "DESP1" },
    existentes: [JANTAR],
    muda: { digitos: "5000" },
    esperado: {
      pacote: {
        [caminhoDespesa]: {
          ...antesDespesa,
          valor: -5000,
          origem: "reemb",
          reembolsoDeId: "DESP1",
        },
      },
    },
  }),
  edicao({
    nome: "trocar a despesa de origem de um reembolso",
    antes: { ...antesDespesa, valor: -7500, origem: "reemb", reembolsoDeId: "DESP1" },
    existentes: [JANTAR, { ...JANTAR, id: "DESP2", descricao: "Almoço" }],
    muda: { reembolsoDe: "DESP2" },
    esperado: {
      pacote: {
        [caminhoDespesa]: {
          ...antesDespesa,
          valor: -7500,
          origem: "reemb",
          reembolsoDeId: "DESP2",
        },
      },
    },
  }),
  edicao({
    nome: "tirar a despesa de origem deixa um reembolso solto",
    antes: { ...antesDespesa, valor: -7500, origem: "reemb", reembolsoDeId: "DESP1" },
    existentes: [JANTAR],
    muda: { reembolsoDe: "" },
    esperado: {
      pacote: { [caminhoDespesa]: { ...antesDespesa, valor: -7500, origem: "reemb" } },
    },
  }),
  edicao({
    nome: "passar um reembolso a gasto volta o valor a positivo e tira origem e ligação",
    antes: { ...antesDespesa, valor: -7500, origem: "reemb", reembolsoDeId: "DESP1" },
    existentes: [JANTAR],
    muda: { reembolso: false },
    esperado: { pacote: { [caminhoDespesa]: { ...antesDespesa, valor: 7500 } } },
  }),
  edicao({
    nome: "a origem fixa passa a reemb ao marcar Reembolso (como na web)",
    antes: { ...antesDespesa, origem: "fixa", fixaId: "FIXA1", fixaMes: "2026-07" },
    muda: { reembolso: true },
    esperado: {
      pacote: {
        [caminhoDespesa]: {
          ...antesDespesa,
          valor: -1250,
          origem: "reemb",
          fixaId: "FIXA1",
          fixaMes: "2026-07",
        },
      },
    },
  }),
  edicao({
    nome: "editar com o valor a zero é recusado",
    antes: antesDespesa,
    muda: { digitos: "0" },
    esperado: { erro: ERRO_VALOR },
  }),
  edicao({
    nome: "editar com a conta em falta, havendo contas, é recusado",
    antes: antesDespesa,
    contas: CONTAS,
    muda: { descricao: "Café 2" },
    esperado: { erro: ERRO_CONTA },
  }),
];

/** Trocar o lado (despesa para receita ou ao contrário). A web grava em DOIS passos (cria no lado
 *  novo, depois apaga no antigo); a nativa num só pacote. Compara-se o ESTADO FINAL: a união dos
 *  dois passos da web tem de ser igual ao pacote da nativa. `soNativa` marca onde a nativa vai
 *  além da web de propósito (a web não corre o caso). */
export interface CasoTroca {
  nome: string;
  /** O lado que o registo tem antes; passa para o contrário. */
  tipo: "despesa" | "receita";
  antes: Record<string, unknown>;
  muda: { etiqueta?: string; conta?: string; reembolso?: boolean; reembolsoDe?: string };
  categorias: string[];
  fontes: string[];
  contas: string[];
  /** Outras despesas da conta (com `id`). */
  existentes?: Record<string, unknown>[];
  esperado: { pacote: Record<string, unknown> } | { erro: string };
  soNativa?: string;
}

const troca = (
  c: Partial<CasoTroca> & Pick<CasoTroca, "nome" | "antes" | "muda" | "esperado">,
): CasoTroca => ({
  tipo: "despesa",
  categorias: CATEGORIAS,
  fontes: FONTES,
  contas: [],
  ...c,
});

/** O id do registo novo nos casos (os dois lados fixam `push().key`). */
const caminhoNovoReceita = `receitas/${ID_FIXO}`;
const caminhoNovoDespesa = `despesasCorrentes/${ID_FIXO}`;

export const CASOS_TROCA: CasoTroca[] = [
  troca({
    nome: "despesa passa a receita com a fonte escolhida",
    antes: antesDespesa,
    muda: { etiqueta: "TVDE" },
    esperado: {
      pacote: {
        [caminhoNovoReceita]: {
          descricao: "Café",
          valor: 1250,
          data: "2026-07-10",
          fonte: "TVDE",
        },
        [caminhoDespesa]: null,
      },
    },
  }),
  troca({
    nome: "despesa passa a receita sem escolher a fonte: cai em Outros",
    antes: antesDespesa,
    muda: {},
    esperado: {
      pacote: {
        [caminhoNovoReceita]: {
          descricao: "Café",
          valor: 1250,
          data: "2026-07-10",
          fonte: "Outros",
        },
        [caminhoDespesa]: null,
      },
    },
  }),
  troca({
    nome: "a conta vai com o registo para o outro lado",
    antes: { ...antesDespesa, contaCartao: "Nubank" },
    contas: CONTAS,
    muda: { etiqueta: "Salário" },
    esperado: {
      pacote: {
        [caminhoNovoReceita]: {
          descricao: "Café",
          valor: 1250,
          data: "2026-07-10",
          fonte: "Salário",
          conta: "Nubank",
        },
        [caminhoDespesa]: null,
      },
    },
  }),
  troca({
    nome: "receita passa a despesa com a categoria escolhida",
    tipo: "receita",
    antes: antesReceita,
    muda: { etiqueta: "Lazer" },
    esperado: {
      pacote: {
        [caminhoNovoDespesa]: {
          descricao: "Salário de julho",
          valor: 250000,
          data: "2026-07-01",
          categoria: "Lazer",
        },
        [caminhoReceita]: null,
      },
    },
  }),
  troca({
    nome: "receita passa a despesa de reembolso ligada a uma despesa",
    tipo: "receita",
    antes: antesReceita,
    existentes: [{ ...JANTAR, data: "2026-06-28" }],
    muda: { etiqueta: "Alimentação", reembolso: true, reembolsoDe: "DESP1" },
    esperado: {
      pacote: {
        [caminhoNovoDespesa]: {
          descricao: "Salário de julho",
          valor: -250000,
          data: "2026-07-01",
          categoria: "Alimentação",
          origem: "reemb",
          reembolsoDeId: "DESP1",
        },
        [caminhoReceita]: null,
      },
    },
  }),
  troca({
    nome: "um reembolso passa a receita com o valor positivo e sem origem",
    antes: { ...antesDespesa, valor: -7500, origem: "reemb", reembolsoDeId: "DESP1" },
    existentes: [JANTAR],
    muda: { etiqueta: "Outros" },
    esperado: {
      pacote: {
        [caminhoNovoReceita]: {
          descricao: "Café",
          valor: 7500,
          data: "2026-07-10",
          fonte: "Outros",
        },
        [caminhoDespesa]: null,
      },
    },
  }),
  troca({
    nome: "campos de um lado só (origem, recorrente, ligações) não atravessam",
    antes: { ...antesDespesa, origem: "fixa", fixaId: "FIXA1", fixaMes: "2026-07" },
    muda: { etiqueta: "Salário" },
    esperado: {
      pacote: {
        [caminhoNovoReceita]: {
          descricao: "Café",
          valor: 1250,
          data: "2026-07-10",
          fonte: "Salário",
        },
        [caminhoDespesa]: null,
      },
    },
  }),
  troca({
    nome: "a nota atravessa (a web perdia-a)",
    antes: { ...antesDespesa, nota: "Ref. julho" },
    muda: { etiqueta: "Salário" },
    soNativa: "a web perde a nota ao trocar o lado; a nativa guarda-a",
    esperado: {
      pacote: {
        [caminhoNovoReceita]: {
          descricao: "Café",
          valor: 1250,
          data: "2026-07-10",
          fonte: "Salário",
          nota: "Ref. julho",
        },
        [caminhoDespesa]: null,
      },
    },
  }),
  troca({
    nome: "despesa com reembolsos ligados: o vínculo apaga-se no mesmo pacote",
    antes: antesDespesa,
    existentes: [
      { ...antesDespesa, id: "R1", valor: -500, origem: "reemb", reembolsoDeId: ID_EDITADO },
      { ...antesDespesa, id: "R2", valor: -300, origem: "reemb", reembolsoDeId: ID_EDITADO },
      { ...antesDespesa, id: "R3", valor: -100, origem: "reemb", reembolsoDeId: "OUTRA" },
    ],
    muda: { etiqueta: "Salário" },
    soNativa: "a web deixa os reembolsos com a ligação pendurada num id que já não existe",
    esperado: {
      pacote: {
        [caminhoNovoReceita]: {
          descricao: "Café",
          valor: 1250,
          data: "2026-07-10",
          fonte: "Salário",
        },
        [caminhoDespesa]: null,
        "despesasCorrentes/R1/reembolsoDeId": null,
        "despesasCorrentes/R2/reembolsoDeId": null,
      },
    },
  }),
  troca({
    nome: "trocar o lado, havendo contas, sem conta é recusado",
    antes: antesDespesa,
    contas: CONTAS,
    muda: { etiqueta: "TVDE" },
    esperado: { erro: ERRO_CONTA },
  }),
];

export const CASOS_APAGAR: CasoApagar[] = [
  {
    nome: "apagar uma despesa normal grava null no caminho dela",
    tipo: "despesa",
    antes: antesDespesa,
    esperado: { pacote: { [caminhoDespesa]: null } },
  },
  {
    nome: "apagar uma receita normal grava null no caminho dela",
    tipo: "receita",
    antes: antesReceita,
    esperado: { pacote: { [caminhoReceita]: null } },
  },
  {
    nome: "apagar o espelho de uma fixa paga segue como na web",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "fixa", fixaId: "FIXA1", fixaMes: "2026-07" },
    esperado: { pacote: { [caminhoDespesa]: null } },
  },
  {
    nome: "apagar um pagamento de fatura é bloqueado",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "fat", fatCartao: "Nubank", fatMes: "2026-07" },
    esperado: { bloqueado: MSG_BLOQUEIO_APAGAR_CARTOES },
  },
  {
    nome: "apagar o lançamento de uma parcela é bloqueado",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "parc", parcelaId: "P1", parcelaMes: "2026-07" },
    esperado: { bloqueado: MSG_BLOQUEIO_APAGAR_PARCELA },
  },
  {
    nome: "apagar um ajuste de reconciliação segue como na web",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "recon" },
    esperado: { pacote: { [caminhoDespesa]: null } },
  },
  {
    nome: "apagar um ajuste de reconciliação de receita segue como na web",
    tipo: "receita",
    antes: { ...antesReceita, origem: "recon" },
    esperado: { pacote: { [caminhoReceita]: null } },
  },
  {
    nome: "apagar um reembolso segue como na web",
    tipo: "despesa",
    antes: { ...antesDespesa, valor: -500, origem: "reemb" },
    esperado: { pacote: { [caminhoDespesa]: null } },
  },
];

/** Edições que a nativa barra e a web deixa (ou trata à parte): sem nada gravado. */
export const CASOS_EDICAO_BLOQUEADA: {
  nome: string;
  tipo: "despesa" | "receita";
  antes: Record<string, unknown>;
  bloqueado: string;
  webDiverge?: string;
  /** A linha da lista não mostra esta frase: abre outra folha (ver `acoesLancamento`). */
  abreOutraFolha?: true;
}[] = [
  {
    nome: "editar um pagamento de fatura é bloqueado",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "fat", fatCartao: "Nubank", fatMes: "2026-07" },
    bloqueado: MSG_BLOQUEIO_EDITAR_CARTOES,
  },
  {
    nome: "editar o lançamento de uma parcela não passa pelo formulário",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "parc", parcelaId: "P1", parcelaMes: "2026-07" },
    bloqueado: MSG_BLOQUEIO_EDITAR_PARCELA,
    // Desde a P5c a linha abre a folha «Cartão deste pagamento», como a web.
    abreOutraFolha: true,
  },
];

// ---- Compra parcelada (P4e) ----

export interface CasoParcelada {
  nome: string;
  descricao: string;
  /** O que se escreve no campo de dinheiro, dígito a dígito (cêntimos). */
  digitos: string;
  /** «hoje» é o atalho; qualquer outra data escolhe-se no calendário (a partir de julho de 2026). */
  data: CasoRegisto["data"];
  /** Categoria escolhida; vazio = não escolhe. */
  etiqueta: string;
  /** Cartão escolhido; vazio = não escolhe. */
  conta: string;
  categorias: string[];
  contas: string[];
  tipoCartao: Record<string, "credit" | "debit">;
  intermediadores: string[];
  /** «Sei o valor total» (por omissão) ou «Sei o valor da parcela». */
  modo: "total" | "parcela";
  numParcelas: number;
  /** O que se escreve em «Dia do vencimento» na web; vazio = não escreve. A nativa não tem o campo:
   *  o dia é o da data. Por isso, para dar o mesmo pacote, é o dia da data. */
  dia: string;
  /** Escolha explícita do débito direto; omitido = a sugestão do cartão (crédito liga). */
  debitoDireto?: boolean;
  /** O intermediador escolhido; vazio = nenhum. */
  intermediador: string;
  /** Pacote esperado, ou o erro que a folha mostra e sem nada gravado. */
  esperado: { pacote: Record<string, unknown> } | { erro: string };
  /** A web barra este caso sem escrever texto nenhum (o `required` do HTML): fica sem nada gravado
   *  nos dois lados, mas só a nativa diz porquê. */
  webSemTexto?: true;
  /** Só a web corre o caso: o campo que ele testa não existe na nativa (o porquê). */
  soWeb?: string;
}

const MESES_POR_EXTENSO = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** Como se chega a uma data no calendário que abre em julho de 2026: quantas vezes tocar em
 *  «Próximo mês» e o nome do dia. */
export function caminhoNoCalendario(data: string): { meses: number; rotuloDia: string } {
  const [ano, mes, dia] = data.split("-").map(Number);
  return {
    meses: (ano - 2026) * 12 + (mes - 7),
    rotuloDia: `${dia} de ${MESES_POR_EXTENSO[mes - 1]} de ${ano}`,
  };
}

const parceladaBase: Omit<CasoParcelada, "nome" | "esperado"> = {
  descricao: "Telemóvel",
  digitos: "60000",
  data: "hoje",
  etiqueta: "Lazer",
  conta: "Nubank",
  categorias: CATEGORIAS,
  contas: CONTAS,
  tipoCartao: { Nubank: "credit", Carteira: "debit" },
  intermediadores: ["Klarna", "Scalapay"],
  modo: "total",
  numParcelas: 3,
  dia: "15",
  intermediador: "",
};

const parcelada = (c: Partial<CasoParcelada> & Pick<CasoParcelada, "nome" | "esperado">) => ({
  ...parceladaBase,
  ...c,
});

const pacoteParcela = (v: Record<string, unknown>) => ({
  pacote: { [`parcelas/${ID_FIXO}`]: v },
});

/** A parcela que se grava quando nada de especial acontece, com o que muda por cima. */
const parcela = (v: Record<string, unknown>) =>
  pacoteParcela({
    descricao: "Telemóvel",
    total: 60000,
    numParcelas: 3,
    primeiroMes: "2026-07",
    diaVencimento: 15,
    categoria: "Lazer",
    cartao: "Nubank",
    autoDebit: true,
    pagoPorMes: {},
    ...v,
  });

export const CASOS_PARCELADA: CasoParcelada[] = [
  parcelada({
    nome: "3 parcelas pelo atalho, num cartão de crédito: débito direto ligado",
    esperado: parcela({}),
  }),
  parcelada({
    nome: "2 parcelas pelo seletor Outro número",
    numParcelas: 2,
    digitos: "20000",
    esperado: parcela({ total: 20000, numParcelas: 2 }),
  }),
  parcelada({
    nome: "10 parcelas pelo seletor Outro número",
    numParcelas: 10,
    digitos: "100000",
    esperado: parcela({ total: 100000, numParcelas: 10 }),
  }),
  parcelada({
    nome: "12 parcelas pelo atalho",
    numParcelas: 12,
    digitos: "120000",
    esperado: parcela({ total: 120000, numParcelas: 12 }),
  }),
  parcelada({
    nome: "36 parcelas, o máximo do seletor",
    numParcelas: 36,
    digitos: "360000",
    esperado: parcela({ total: 360000, numParcelas: 36 }),
  }),
  parcelada({
    nome: "total que não divide exato: o resto fica para as primeiras (55,99 em 3x)",
    digitos: "5599",
    esperado: parcela({ total: 5599 }),
  }),
  parcelada({
    nome: "um cêntimo em 3 parcelas",
    digitos: "1",
    esperado: parcela({ total: 1 }),
  }),
  parcelada({
    nome: "sei o valor da parcela: o total é a parcela vezes o número delas",
    modo: "parcela",
    digitos: "1999",
    numParcelas: 6,
    esperado: parcela({ total: 11994, numParcelas: 6 }),
  }),
  parcelada({
    nome: "sei o valor da parcela de um cêntimo",
    modo: "parcela",
    digitos: "1",
    esperado: parcela({ total: 3 }),
  }),
  parcelada({
    nome: "as parcelas atravessam a virada de ano",
    data: "2026-11-20",
    numParcelas: 6,
    dia: "20",
    esperado: parcela({ numParcelas: 6, primeiroMes: "2026-11", diaVencimento: 20 }),
  }),
  parcelada({
    nome: "na web, uma compra de 20 de novembro com o dia 5 escrito vence no dia 5",
    data: "2026-11-20",
    numParcelas: 6,
    dia: "5",
    esperado: parcela({ numParcelas: 6, primeiroMes: "2026-11", diaVencimento: 5 }),
    soWeb: "a nativa não tem o campo: o dia é o da data",
  }),
  parcelada({
    nome: "na web, uma compra de 28 de fevereiro de 2027 com o dia 29 escrito vence no dia 29",
    data: "2027-02-28",
    numParcelas: 3,
    dia: "29",
    esperado: parcela({ primeiroMes: "2027-02", diaVencimento: 29 }),
    soWeb: "a nativa não tem o campo: o dia é o da data",
  }),
  parcelada({
    nome: "o 1.º pagamento a 26 de novembro vence no dia 26",
    data: "2026-11-26",
    dia: "26",
    esperado: parcela({ primeiroMes: "2026-11", diaVencimento: 26 }),
  }),
  parcelada({
    nome: "começa no último dia do ano e vence no dia 31",
    data: "2026-12-31",
    numParcelas: 4,
    dia: "31",
    esperado: parcela({ numParcelas: 4, primeiroMes: "2026-12", diaVencimento: 31 }),
  }),
  parcelada({
    nome: "começa no último dia de fevereiro de 2027 e vence no dia 28",
    data: "2027-02-28",
    numParcelas: 3,
    dia: "28",
    esperado: parcela({ primeiroMes: "2027-02", diaVencimento: 28 }),
  }),
  parcelada({
    nome: "cartão de débito: o débito direto sugerido fica desligado",
    conta: "Carteira",
    esperado: parcela({ cartao: "Carteira", autoDebit: false }),
  }),
  parcelada({
    nome: "cartão de crédito com o débito direto desligado à mão",
    debitoDireto: false,
    esperado: parcela({ autoDebit: false }),
  }),
  parcelada({
    nome: "cartão de débito com o débito direto ligado à mão",
    conta: "Carteira",
    debitoDireto: true,
    esperado: parcela({ cartao: "Carteira", autoDebit: true }),
  }),
  parcelada({
    nome: "com intermediador",
    intermediador: "Klarna",
    esperado: parcela({ intermediador: "Klarna" }),
  }),
  parcelada({
    nome: "sem categoria cai em Outros pelo nome",
    etiqueta: "",
    esperado: parcela({ categoria: "Outros" }),
  }),
  parcelada({
    nome: "sem contas na configuração: parcela sem cartão e sem débito direto",
    contas: [],
    conta: "",
    esperado: parcela({ cartao: null, autoDebit: false }),
  }),
  parcelada({
    nome: "sem escolher o cartão, havendo cartões, é recusada",
    conta: "",
    esperado: { erro: ERRO_CONTA },
  }),
  parcelada({
    nome: "valor zero é recusado",
    digitos: "0",
    esperado: { erro: ERRO_VALOR },
  }),
  parcelada({
    nome: "dia do vencimento fora de 1 a 31 é recusado",
    dia: "32",
    esperado: { erro: "Dia do vencimento deve ser entre 1 e 31." },
    soWeb: "a nativa não tem o campo: o dia é o da data, que já é válida",
  }),
  parcelada({
    nome: "descrição vazia é recusada",
    descricao: "",
    esperado: { erro: "Escreva uma descrição." },
    webSemTexto: true,
  }),
];

// ---- Veículo: abastecimento e despesa do veículo (P4f) ----

export interface CasoVeiculo {
  nome: string;
  /** «carga» é o abastecimento (elétrico ou a combustível); «despesaVeiculo» a despesa do carro. */
  tipo: "carga" | "despesaVeiculo";
  /** A motorização da conta: só o híbrido pergunta a dimensão. */
  tipoVeiculo: "eletrico" | "combustao" | "hibrido";
  /** Só no híbrido: toca em «Combustível» (por omissão fica o elétrico). */
  dimensao?: "combustao";
  /** «Custo total» (por omissão) ou «€/kWh» e «€/litro» (preço por unidade). */
  modo: "total" | "unidade";
  /** O que se escreve no campo de dinheiro, dígito a dígito (cêntimos): o custo total ou o preço
   *  por unidade, conforme `modo`. */
  digitos: string;
  /** O que se escreve em «kWh» ou «Litros»; vazio = não escreve (o palpite pode preenchê-lo). */
  quantidade: string;
  /** O local escolhido da lista; vazio = não escolhe. */
  local: string;
  locais: string[];
  /** Só na despesa do veículo. */
  descricao: string;
  /** Marca «Recarga da frota». */
  frota?: true;
  data: CasoRegisto["data"];
  /** Cartão escolhido; vazio = não escolhe. */
  conta: string;
  contas: string[];
  /** As categorias da conta: a despesa do veículo nunca as usa (a categoria é fixa). */
  categorias: string[];
  /** Abastecimentos que já existem na conta (de onde sai o palpite de kWh ou litros). */
  cargasExistentes?: Record<string, unknown>[];
  /** Pacote esperado, ou o erro que a folha mostra e sem nada gravado. */
  esperado: { pacote: Record<string, unknown> } | { erro: string };
  /** A web barra este caso sem escrever texto nenhum (o `required` do HTML). */
  webSemTexto?: true;
}

const LOCAIS = ["Casa", "Ionity"];

const veiculoBase: Omit<CasoVeiculo, "nome" | "esperado"> = {
  tipo: "carga",
  tipoVeiculo: "eletrico",
  modo: "total",
  digitos: "1250",
  quantidade: "25",
  local: "Ionity",
  locais: LOCAIS,
  descricao: "Revisão",
  data: "hoje",
  conta: "",
  contas: [],
  categorias: CATEGORIAS,
};

const veiculo = (
  c: Partial<CasoVeiculo> & Pick<CasoVeiculo, "nome" | "esperado">,
): CasoVeiculo => ({
  ...veiculoBase,
  ...c,
});

const pacoteCarga = (v: Record<string, unknown>) => ({
  pacote: { [`veiculo/cargas/${ID_FIXO}`]: v },
});
const pacoteDespesaVeiculo = (v: Record<string, unknown>) => ({
  pacote: { [`veiculo/despesas/${ID_FIXO}`]: v },
});

/** Uma carga elétrica já feita na Ionity a 0,50 €/kWh, de onde sai o palpite. */
const CARGA_ANTIGA = {
  id: "CARGA1",
  data: "2026-07-01",
  kwh: 20,
  precoKwh: 50,
  custo: 1000,
  local: "Ionity",
};

export const CASOS_VEICULO: CasoVeiculo[] = [
  veiculo({
    nome: "carga elétrica completa: custo total, kWh, local, data e cartão",
    conta: "Nubank",
    contas: CONTAS,
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 25,
      precoKwh: 50,
      custo: 1250,
      local: "Ionity",
      contaCartao: "Nubank",
    }),
  }),
  veiculo({
    nome: "carga elétrica só com valor, kWh e local, sem cartões cadastrados",
    digitos: "800",
    quantidade: "10,5",
    local: "Casa",
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 10.5,
      precoKwh: 76,
      custo: 800,
      local: "Casa",
    }),
  }),
  veiculo({
    nome: "carga elétrica com a data de ontem",
    data: "ontem",
    esperado: pacoteCarga({
      data: "2026-07-14",
      kwh: 25,
      precoKwh: 50,
      custo: 1250,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "carga elétrica com a data escolhida no calendário",
    data: "2026-07-10",
    esperado: pacoteCarga({
      data: "2026-07-10",
      kwh: 25,
      precoKwh: 50,
      custo: 1250,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "recarga da frota: fica registada com frota verdadeiro",
    frota: true,
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 25,
      precoKwh: 50,
      custo: 1250,
      local: "Ionity",
      frota: true,
    }),
  }),
  veiculo({
    nome: "carregador grátis: custo zero é um abastecimento válido (preço zero)",
    digitos: "0",
    quantidade: "10",
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 10,
      precoKwh: 0,
      custo: 0,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "o preço por kWh arredonda para o cêntimo mais próximo (49,99 em 13 kWh)",
    digitos: "4999",
    quantidade: "13",
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 13,
      precoKwh: 385,
      custo: 4999,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "modo €/kWh: o custo é kWh vezes o preço (12,5 kWh a 0,40 €)",
    modo: "unidade",
    digitos: "40",
    quantidade: "12,5",
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 12.5,
      precoKwh: 40,
      custo: 500,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "modo €/kWh: o custo arredonda meio cêntimo para cima (10,5 kWh a 0,25 €)",
    modo: "unidade",
    digitos: "25",
    quantidade: "10,5",
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 10.5,
      precoKwh: 25,
      custo: 263,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "combustão, só valor e litros: o preço por litro sai da divisão (50,00 em 32,7 L)",
    tipoVeiculo: "combustao",
    digitos: "5000",
    quantidade: "32,7",
    local: "Casa",
    esperado: pacoteCarga({
      data: "2026-07-15",
      litros: 32.7,
      precoLitro: 153,
      custo: 5000,
      local: "Casa",
    }),
  }),
  veiculo({
    nome: "combustão: o preço por litro arredonda para cima (49,99 em 30 L)",
    tipoVeiculo: "combustao",
    digitos: "4999",
    quantidade: "30",
    esperado: pacoteCarga({
      data: "2026-07-15",
      litros: 30,
      precoLitro: 167,
      custo: 4999,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "combustão, modo €/litro: o custo arredonda meio cêntimo para cima (30,5 L a 1,65 €)",
    tipoVeiculo: "combustao",
    modo: "unidade",
    digitos: "165",
    quantidade: "30,5",
    esperado: pacoteCarga({
      data: "2026-07-15",
      litros: 30.5,
      precoLitro: 165,
      custo: 5033,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "híbrido, elétrico por omissão: grava kWh",
    tipoVeiculo: "hibrido",
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 25,
      precoKwh: 50,
      custo: 1250,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "híbrido a combustível: grava litros",
    tipoVeiculo: "hibrido",
    dimensao: "combustao",
    digitos: "3000",
    quantidade: "20",
    conta: "Carteira",
    contas: CONTAS,
    esperado: pacoteCarga({
      data: "2026-07-15",
      litros: 20,
      precoLitro: 150,
      custo: 3000,
      local: "Ionity",
      contaCartao: "Carteira",
    }),
  }),
  veiculo({
    nome: "palpite: sem escrever os kWh, saem do custo e do preço da última carga no local",
    quantidade: "",
    cargasExistentes: [CARGA_ANTIGA],
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 25,
      precoKwh: 50,
      custo: 1250,
      local: "Ionity",
    }),
  }),
  veiculo({
    nome: "sem odómetro nem outros campos: o registo rápido só grava o que a carga pede",
    digitos: "999",
    quantidade: "9",
    local: "Casa",
    esperado: pacoteCarga({
      data: "2026-07-15",
      kwh: 9,
      precoKwh: 111,
      custo: 999,
      local: "Casa",
    }),
  }),
  veiculo({
    nome: "despesa do veículo completa, com cartão e categoria fixa",
    tipo: "despesaVeiculo",
    digitos: "12000",
    conta: "Nubank",
    contas: CONTAS,
    esperado: pacoteDespesaVeiculo({
      data: "2026-07-15",
      valor: 12000,
      categoria: "Veículo",
      descricao: "Revisão",
      contaCartao: "Nubank",
    }),
  }),
  veiculo({
    nome: "despesa do veículo sem cartões cadastrados",
    tipo: "despesaVeiculo",
    digitos: "4550",
    descricao: "Lavagem",
    esperado: pacoteDespesaVeiculo({
      data: "2026-07-15",
      valor: 4550,
      categoria: "Veículo",
      descricao: "Lavagem",
    }),
  }),
  veiculo({
    nome: "despesa do veículo: a categoria é sempre Veículo, mesmo havendo uma categoria com esse nome",
    tipo: "despesaVeiculo",
    categorias: ["Veículo", "Outros"],
    digitos: "700",
    descricao: "Portagem",
    data: "ontem",
    esperado: pacoteDespesaVeiculo({
      data: "2026-07-14",
      valor: 700,
      categoria: "Veículo",
      descricao: "Portagem",
    }),
  }),
  veiculo({
    nome: "despesa do veículo sem nenhuma categoria na conta grava na mesma Veículo",
    tipo: "despesaVeiculo",
    categorias: [],
    digitos: "700",
    descricao: "Portagem",
    esperado: pacoteDespesaVeiculo({
      data: "2026-07-15",
      valor: 700,
      categoria: "Veículo",
      descricao: "Portagem",
    }),
  }),
  veiculo({
    nome: "despesa do veículo com valor zero é recusada",
    tipo: "despesaVeiculo",
    digitos: "0",
    esperado: { erro: ERRO_VALOR },
  }),
  veiculo({
    nome: "despesa do veículo sem descrição é recusada",
    tipo: "despesaVeiculo",
    descricao: "",
    esperado: { erro: "Escreva uma descrição." },
    webSemTexto: true,
  }),
  veiculo({
    nome: "despesa do veículo sem escolher o cartão, havendo cartões, é recusada",
    tipo: "despesaVeiculo",
    contas: CONTAS,
    esperado: { erro: ERRO_CONTA },
  }),
  veiculo({
    nome: "carga sem escolher o cartão, havendo cartões, é recusada",
    contas: CONTAS,
    esperado: { erro: ERRO_CONTA },
  }),
  veiculo({
    nome: "carga sem local é recusada",
    local: "",
    esperado: { erro: "Escolha o local do abastecimento." },
  }),
  veiculo({
    nome: "carga com kWh zero é recusada",
    quantidade: "0",
    esperado: { erro: "kWh inválido." },
  }),
  veiculo({
    nome: "combustão com litros zero é recusada",
    tipoVeiculo: "combustao",
    quantidade: "0",
    esperado: { erro: "Litros inválido." },
  }),
];

/** JSON com as chaves por ordem alfabética, em qualquer profundidade: dois lados que chegam ao
 *  mesmo pacote por caminhos diferentes dão o mesmo texto. */
export function canonico(valor: unknown): string {
  const ordenar = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(ordenar);
    if (v !== null && typeof v === "object") {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([k, x]) => [k, ordenar(x)]),
      );
    }
    return v;
  };
  return JSON.stringify(ordenar(valor));
}
