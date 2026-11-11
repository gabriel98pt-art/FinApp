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
  MSG_BLOQUEIO_EDITAR_CARTOES,
  MSG_BLOQUEIO_REEMBOLSO,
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
  /** Pacote esperado, ou o erro que a folha mostra e sem nada gravado. */
  esperado: { pacote: Record<string, unknown> } | { erro: string };
}

const CATEGORIAS = ["Alimentação", "Transporte", "Outros", "Lazer"];
const FONTES = ["Salário", "TVDE", "Outros"];
const CONTAS = ["Nubank", "Carteira"];
const ERRO_VALOR = "Valor inválido — use por exemplo 12,50.";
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
  };
  categorias: string[];
  fontes: string[];
  contas: string[];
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
    esperado: { bloqueado: MSG_BLOQUEIO_APAGAR_CARTOES },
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
}[] = [
  {
    nome: "editar um pagamento de fatura é bloqueado",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "fat", fatCartao: "Nubank", fatMes: "2026-07" },
    bloqueado: MSG_BLOQUEIO_EDITAR_CARTOES,
  },
  {
    nome: "editar o lançamento de uma parcela é bloqueado",
    tipo: "despesa",
    antes: { ...antesDespesa, origem: "parc", parcelaId: "P1", parcelaMes: "2026-07" },
    bloqueado: MSG_BLOQUEIO_EDITAR_CARTOES,
    webDiverge: "a web abre só a troca de cartão; a nativa espera por Cartões",
  },
  {
    nome: "editar um reembolso é bloqueado até à P4d",
    tipo: "despesa",
    antes: { ...antesDespesa, valor: -500, origem: "reemb" },
    bloqueado: MSG_BLOQUEIO_REEMBOLSO,
    webDiverge: "a web edita reembolsos; a nativa só depois da P4d",
  },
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
