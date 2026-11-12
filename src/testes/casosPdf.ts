// Casos de paridade da leitura de PDF (fase P6b, SÓ LEITURA): o texto de cada página de extratos
// FICTÍCIOS e as linhas que daí saem, escritas à MÃO em cêntimos (com a conta nos comentários).
// Nada vem de PDFs reais, e as linhas esperadas nunca se obtêm pelas funções sob teste.
//
// As coordenadas copiam-se das funções de apoio de `utils/importacao/extrairExtratoPdf.test.ts`
// (as do extrato real). Servem a quatro sítios, com o mesmo resultado:
//  - `linhasDoPdf` com as páginas escritas à mão (`extrairExtratoPdf.test.ts`, vitest);
//  - o pdf.js verdadeiro em Node sobre o PDF construído a partir destas páginas
//    (`construirPdf.test.ts`);
//  - o ecrã nativo, com o leitor simulado a devolver estas páginas
//    (`movel/ecras/EcraImportar.test.tsx`);
//  - os PDFs de `movel/build/pdfs-teste/`, que o gerador (`movel/scripts/gerar-pdf-teste.mjs`)
//    constrói a partir daqui para a prova no simulador.
// Só sintaxe apagável e só `import type` (o gerador corre no Node sem compilar).
import type { LinhaExtrato } from "../types";
import type { ItemTexto } from "../utils/importacao/extrairExtratoPdf";

export interface CasoPdf {
  nome: string;
  /** Nome do ficheiro gerado em `movel/build/pdfs-teste/`. */
  ficheiro: string;
  paginas: ItemTexto[][];
  /** As linhas que o extrato dá, por ordem. Vazio: a análise diz que não reconheceu nenhuma. */
  esperado: LinhaExtrato[];
}

const item = (str: string, x: number, y: number): ItemTexto => ({
  str,
  transform: [0, 0, 0, 0, x, y],
});

// ---- ActivoBank, conta à ordem: colunas data lanç. x=56.7, data valor x=87.3, descrição x≥114,
// montante x≥350, saldo x≥510; o texto assenta 0,8 pontos acima dos números.
function movimentoConta(
  y: number,
  data: string,
  descricao: string,
  montante: string,
  saldo: string,
): ItemTexto[] {
  return [
    item(data, 56.7, y),
    item(data, 87.3, y),
    item(montante, 356.3, y),
    item(saldo, 528, y),
    item(descricao, 114.5, y + 0.8),
  ];
}

// ---- ActivoBank, fatura de cartão: as duas datas vêm no MESMO item (x=56.7), a descrição em
// x=163, débito perto de 464 e crédito perto de 538,5; a marca da rede numa linha própria por baixo.
function cabecalhoCartao(y: number): ItemTexto[] {
  return [
    item("Data", 56.7, y + 9),
    item("Data", 105.9, y + 9),
    item("Movimento", 56.7, y),
    item("Valor", 105.9, y),
    item("Descritivo", 160.3, y),
    item("Rede", 310.8, y),
    item("Débito", 457.2, y),
    item("Crédito", 535.5, y),
  ];
}

function movimentoCartao(
  y: number,
  datas: string,
  descricao: string,
  valor: string,
  credito = false,
): ItemTexto[] {
  return [
    item(datas, 56.7, y),
    item(descricao, 163, y),
    item(valor, credito ? 538.5 : 464, y),
    ...(credito ? [] : [item("VIS", 319.1, y - 9)]),
  ];
}

// ---- Wise: descrição em x=42 (13,2 acima da data), entrada x≈393, saída x≈458, saldo x≈530; a
// data por extenso fica na linha de baixo.
function transacaoWise(
  y: number,
  descricao: string,
  valor: string,
  saldo: string,
  data: string,
  saida: boolean,
): ItemTexto[] {
  return [
    item(descricao, 42, y + 13.2),
    item(valor, saida ? 458 : 393.3, y + 11.1),
    item(saldo, 530, y + 11.1),
    item(data, 42, y),
    item("Transação: TRANSFER-123", 116.5, y),
  ];
}

// ---- Revolut: colunas Data 39.7, Descrição 124.5, Categoria 257.2, Dinheiro a entrar/sair 342,
// Saldo 384.4, Imposto retido 426.9, Outros impostos 469.3, Comissões 513 (valores a 534). O
// cabeçalho ocupa três linhas de texto separadas por 6,2 pontos.
const COL = {
  data: 39.7,
  descricao: 124.5,
  categoria: 257.2,
  valor: 342,
  saldo: 384.4,
  imposto: 426.9,
  outros: 469.3,
  comissoes: 534,
};

function cabecalhoRevolut(y: number): ItemTexto[] {
  return [
    item("Dinheiro a", COL.valor, y + 6.2),
    item("Imposto", COL.imposto, y + 6.2),
    item("Outros", COL.outros, y + 6.2),
    item("Data", COL.data, y),
    item("Descrição", COL.descricao, y),
    item("Categoria", COL.categoria, y),
    item("Saldo", COL.saldo, y),
    item("Comissões", COL.comissoes - 21, y),
    item("entrar/sair", COL.valor, y - 6.2),
    item("retido", COL.imposto, y - 6.2),
    item("impostos", COL.outros, y - 6.2),
  ];
}

function movimentoRevolut(
  y: number,
  data: string,
  descricao: string,
  valor: string,
  saldo: string,
): ItemTexto[] {
  return [
    item(data, COL.data, y),
    item(descricao, COL.descricao, y),
    item("Comerciante", COL.categoria, y),
    item(valor, COL.valor, y),
    item(saldo, COL.saldo, y),
    item("0,00€", COL.imposto, y),
    item("0,00€", COL.outros, y),
    item("0,00€", COL.comissoes, y),
  ];
}

/** Linhas de texto empilhadas de cima para baixo, uma célula a cada 100 pontos (o texto livre). */
function paginaDeLinhas(linhas: string[][]): ItemTexto[] {
  return linhas.flatMap((celulas, i) =>
    celulas.map((str, j) => ({ str, transform: [1, 0, 0, 1, 50 + j * 100, 700 - i * 20] })),
  );
}

export const CASOS_PDF: CasoPdf[] = [
  {
    nome: "ActivoBank conta à ordem",
    ficheiro: "activobank-conta.pdf",
    paginas: [
      [
        item("ActivoBank EXTRATO COMBINADO 2026/003", 60, 780),
        item("SALDO INICIAL", 46, 500),
        item("190.14", 528, 500),
        ...movimentoConta(396, "3.02", "TRF. P/O ALGUEM", "340.00", "530.14"),
        ...movimentoConta(386.6, "3.02", "TRF P/ OUTREM LDA", "275.00", "255.14"),
        ...movimentoConta(377.2, "3.03", "CASHBACK LOJA", "0.48", "255.62"),
      ],
    ],
    // O valor sai da diferença dos saldos; o ano vem de «2026/003»; «3.02» é mês 3, dia 2.
    esperado: [
      { data: "2026-03-02", descricao: "TRF. P/O ALGUEM", valor: 34000 }, // 530,14 - 190,14 = +340,00 €
      { data: "2026-03-02", descricao: "TRF P/ OUTREM LDA", valor: -27500 }, // 255,14 - 530,14 = -275,00 €
      { data: "2026-03-03", descricao: "CASHBACK LOJA", valor: 48 }, // 255,62 - 255,14 = +0,48 €
    ],
  },
  {
    nome: "ActivoBank cartão de crédito",
    ficheiro: "activobank-cartao.pdf",
    paginas: [
      [
        item("EXTRATO VISA", 56.7, 760),
        item("DETALHE DOS MOVIMENTOS", 56.7, 700),
        ...cabecalhoCartao(680),
        ...movimentoCartao(
          660,
          "2026/06/30 2026/07/01",
          "COMPRA 6897 MERCADO EXEMPLO PORTO",
          "15.78",
        ),
        ...movimentoCartao(
          640,
          "2026/07/01 2026/07/15",
          "PAGAMENTO CARTAO DE CREDITO",
          "220.41",
          true,
        ),
      ],
    ],
    // A data guardada é a segunda (quando o valor mexe na fatura); débito negativo, crédito positivo.
    esperado: [
      { data: "2026-07-01", descricao: "COMPRA 6897 MERCADO EXEMPLO PORTO", valor: -1578 }, // débito 15,78 €
      { data: "2026-07-15", descricao: "PAGAMENTO CARTAO DE CREDITO", valor: 22041 }, // crédito 220,41 €
    ],
  },
  {
    nome: "Wise",
    ficheiro: "wise.pdf",
    paginas: [
      [
        item("Extrato em EUR", 42, 780),
        ...transacaoWise(
          402,
          "Enviou dinheiro para Fulano",
          "-107,37",
          "0,00",
          "25 de abril de 2026",
          true,
        ),
        ...transacaoWise(
          365,
          "652,73 BRL convertidos para 107,37 EUR",
          "107,37",
          "107,37",
          "25 de abril de 2026",
          false,
        ),
      ],
    ],
    esperado: [
      { data: "2026-04-25", descricao: "Enviou dinheiro para Fulano", valor: -10737 }, // saída 107,37 €
      { data: "2026-04-25", descricao: "652,73 BRL convertidos para 107,37 EUR", valor: 10737 }, // entrada 107,37 €
    ],
  },
  {
    nome: "Revolut",
    ficheiro: "revolut.pdf",
    paginas: [
      [
        item("Revolut", 39.7, 780),
        item("Extrato personalizado", 124.5, 760),
        ...cabecalhoRevolut(693.4),
        ...movimentoRevolut(662.1, "01/07/2026", "Mercado Exemplo", "-12,40€", "175,06€"),
        ...movimentoRevolut(631, "03/07/2026", "Salario Exemplo", "1.200,00€", "1.375,06€"),
      ],
    ],
    esperado: [
      { data: "2026-07-01", descricao: "Mercado Exemplo", valor: -1240 }, // -12,40 €
      { data: "2026-07-03", descricao: "Salario Exemplo", valor: 120000 }, // +1200,00 €
    ],
  },
  {
    nome: "um banco qualquer (texto livre)",
    ficheiro: "texto-livre.pdf",
    paginas: [
      paginaDeLinhas([
        ["Banco Exemplo - Extrato"],
        ["10/07/2026", "Mercado Exemplo", "-45,90"],
        ["12/07/2026", "Salario Exemplo", "1850,00"],
      ]),
    ],
    esperado: [
      { data: "2026-07-10", descricao: "Mercado Exemplo", valor: -4590 }, // -45,90 €
      { data: "2026-07-12", descricao: "Salario Exemplo", valor: 185000 }, // +1850,00 €
    ],
  },
  {
    // Três páginas DISTINTAS: se a ordem das páginas se trocasse, as linhas saíam por outra ordem.
    nome: "texto livre em três páginas (a ordem das páginas conta)",
    ficheiro: "texto-livre-3-paginas.pdf",
    paginas: [
      paginaDeLinhas([["Banco Exemplo - Extrato"], ["01/07/2026", "Primeira Pagina", "-1,00"]]),
      paginaDeLinhas([["02/07/2026", "Segunda Pagina", "-2,00"]]),
      paginaDeLinhas([["03/07/2026", "Terceira Pagina", "-3,00"]]),
    ],
    esperado: [
      { data: "2026-07-01", descricao: "Primeira Pagina", valor: -100 }, // -1,00 €
      { data: "2026-07-02", descricao: "Segunda Pagina", valor: -200 }, // -2,00 €
      { data: "2026-07-03", descricao: "Terceira Pagina", valor: -300 }, // -3,00 €
    ],
  },
  {
    nome: "um documento sem movimentos",
    ficheiro: "sem-movimentos.pdf",
    paginas: [paginaDeLinhas([["Uma folha qualquer"], ["sem nada de útil"]])],
    esperado: [],
  },
];
