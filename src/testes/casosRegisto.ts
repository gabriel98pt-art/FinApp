// Prova de paridade do registo de despesa e receita simples (fase P4a): os mesmos casos correm no
// formulário da web (`layout/RegistroRapido.test.tsx`, vitest) e na folha da app nativa
// (`movel/componentes/RegistoRapido.test.tsx`, jest). Cada um diz o que a pessoa faz e o pacote que
// tem de chegar à gravação; os dois lados registam cada `gravarValor`/`gravarPatch` como
// `{caminho: valor}` e comparam com `canonico` (chaves por ordem), byte a byte.
//
// Hoje é sempre 15/07/2026 (a data do relógio nos testes); o id do registo é sempre `ID_FIXO`.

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
