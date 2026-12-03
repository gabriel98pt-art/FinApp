// Casos de paridade da importação de extratos (fase P6a, SÓ LEITURA): o que a página da web e o
// ecrã nativo tiram do MESMO ficheiro. Os extratos são FICTÍCIOS, escritos à mão (nada vem de
// ficheiros reais) e as linhas esperadas também: data, descrição e valor em cêntimos, com a conta
// nos comentários. Nunca se obtêm pelas funções sob teste.
//
// Corre em três sítios, com o mesmo resultado:
//  - a página da web de verdade (`pages/importar/ImportacaoParidade.test.tsx`: entra pelo input de
//    ficheiro e lê o rascunho);
//  - o ecrã nativo (`movel/ecras/EcraImportar.test.tsx`: picker e ficheiro simulados);
//  - as funções (`utils/importacao/analisarExtrato.test.ts`: `decodificarTexto`,
//    `parseExtratoCsv` e `analisarExtrato`).
// Os casos `CASOS_SO_NATIVA` não existem na web (a web não tem estes limites nem recusa o tipo).

import type { LinhaExtrato } from "../types";

export interface CasoImportacao {
  nome: string;
  /** O ficheiro em UTF-8. */
  texto?: string;
  /** O ficheiro byte a byte, quando o byte exato importa (Latin-1, UTF-16). */
  bytes?: number[];
  /** As linhas que o extrato dá, por ordem. Vazio: a análise diz que não reconheceu nenhuma. */
  esperado: LinhaExtrato[];
}

/** Os bytes do ficheiro de um caso. */
export function bytesDoCaso(c: Pick<CasoImportacao, "texto" | "bytes">): Uint8Array<ArrayBuffer> {
  return c.bytes ? Uint8Array.from(c.bytes) : new TextEncoder().encode(c.texto ?? "");
}

/** Cada caractere como um byte (Latin-1): «é» vira 0xE9. */
const latin1 = (t: string) => [...t].map((c) => c.charCodeAt(0) & 0xff);
/** UTF-16 little endian com BOM. */
const utf16le = (t: string) => [
  0xff,
  0xfe,
  ...[...t].flatMap((c) => [c.charCodeAt(0) & 0xff, c.charCodeAt(0) >> 8]),
];

/** UTF-16 big endian com BOM. */
const utf16be = (t: string) => [
  0xfe,
  0xff,
  ...[...t].flatMap((c) => [c.charCodeAt(0) >> 8, c.charCodeAt(0) & 0xff]),
];

export const MSG_NENHUMA_LINHA_CASOS = "Nenhuma linha reconhecida — confira o formato do extrato.";

export const CASOS_IMPORTACAO: CasoImportacao[] = [
  {
    // Ponto e vírgula, vírgula decimal, milhares com ponto e duas colunas de data (tipo ActivoBank).
    nome: "ponto e vírgula com vírgula decimal e Data Valor",
    texto: [
      "Data Movimento;Data Valor;Descritivo;Valor;Saldo",
      "10/07/2026;11/07/2026;COMPRA MERCADO FICTICIO;-45,90;1000,00",
      "12/07/2026;12/07/2026;TRF RECEBIDA EXEMPLO;1850,00;2850,00",
      "14/07/2026;14/07/2026;SEGURO EXEMPLO;-1.234,56;1615,44",
    ].join("\n"),
    esperado: [
      { data: "2026-07-10", descricao: "COMPRA MERCADO FICTICIO", valor: -4590 }, // -45,90 €
      { data: "2026-07-12", descricao: "TRF RECEBIDA EXEMPLO", valor: 185000 }, // 1850,00 €
      { data: "2026-07-14", descricao: "SEGURO EXEMPLO", valor: -123456 }, // -1234,56 €
    ],
  },
  {
    // A vírgula separa as colunas; a saída está em Debit, a entrada em Credit.
    nome: "vírgula com colunas Débito e Crédito",
    texto: [
      "Date,Description,Debit,Credit",
      "2026-07-10,Farmacia Exemplo,20.00,",
      "2026-07-11,Salario Exemplo,,1850.00",
    ].join("\n"),
    esperado: [
      { data: "2026-07-10", descricao: "Farmacia Exemplo", valor: -2000 }, // débito 20,00 €
      { data: "2026-07-11", descricao: "Salario Exemplo", valor: 185000 }, // crédito 1850,00 €
    ],
  },
  {
    nome: "tabulação (colado de uma folha de cálculo)",
    texto: [
      "Data\tDescrição\tValor",
      "10/07/2026\tMercado Exemplo\t-45,90",
      "12/07/2026\tReembolso Exemplo\t12,50",
    ].join("\n"),
    esperado: [
      { data: "2026-07-10", descricao: "Mercado Exemplo", valor: -4590 }, // -45,90 €
      { data: "2026-07-12", descricao: "Reembolso Exemplo", valor: 1250 }, // 12,50 €
    ],
  },
  {
    // O separador (; e ,) dentro de aspas fica no texto; "" dentro de aspas é uma aspa.
    nome: "aspas com o separador lá dentro (;)",
    texto: [
      "Data;Descrição;Valor",
      '10/07/2026;"Loja; Exemplo, Lda";-10,50',
      '11/07/2026;"Compra ""XYZ"" Exemplo";-3,00',
    ].join("\n"),
    esperado: [
      { data: "2026-07-10", descricao: "Loja; Exemplo, Lda", valor: -1050 }, // -10,50 €
      { data: "2026-07-11", descricao: 'Compra "XYZ" Exemplo', valor: -300 }, // -3,00 €
    ],
  },
  {
    nome: "aspas com o separador lá dentro (,)",
    texto: ["Data,Descrição,Valor", '10/07/2026,"Padaria, Exemplo","-12,50"'].join("\n"),
    esperado: [{ data: "2026-07-10", descricao: "Padaria, Exemplo", valor: -1250 }], // -12,50 €
  },
  {
    // A BOM no início e as mudanças de linha do Windows não entram no texto.
    nome: "BOM UTF-8 com CRLF",
    texto:
      "﻿Data;Descrição;Valor\r\n10/07/2026;Café Exemplo;-1,20\r\n12/07/2026;Pão Exemplo;-0,85\r\n",
    esperado: [
      { data: "2026-07-10", descricao: "Café Exemplo", valor: -120 }, // -1,20 €
      { data: "2026-07-12", descricao: "Pão Exemplo", valor: -85 }, // -0,85 €
    ],
  },
  {
    nome: "UTF-16 com BOM",
    bytes: utf16le("Data;Descrição;Valor\n10/07/2026;Café Exemplo;-2,00\n"),
    esperado: [{ data: "2026-07-10", descricao: "Café Exemplo", valor: -200 }], // -2,00 €
  },
  {
    // Sem reconhecer a BOM FE FF os bytes lêem-se como UTF-8 e o ficheiro não dá nenhuma linha. A
    // BOM de UTF-8 não se prova aqui: o parser aparou-a sempre (`trim`), por isso nenhum extrato
    // muda de resultado por ela; a remoção prova-se em `ficheiroImportacao.test.ts`.
    nome: "UTF-16 big endian com BOM",
    bytes: utf16be("Data;Descrição;Valor\n11/07/2026;Pão Exemplo;-0,75\n"),
    esperado: [{ data: "2026-07-11", descricao: "Pão Exemplo", valor: -75 }], // -0,75 €
  },
  {
    // Um byte Latin-1 (0xE9) sozinho não é UTF-8 válido: vira U+FFFD, como no browser. A cabeça
    // do ficheiro é ASCII para o cabeçalho continuar a ser reconhecido.
    nome: "byte Latin-1 (0xE9) vira o caractere de substituição",
    bytes: latin1("Data;Descricao;Valor\n10/07/2026;Café Exemplo;-1,20\n"),
    esperado: [{ data: "2026-07-10", descricao: "Caf� Exemplo", valor: -120 }], // -1,20 €
  },
  {
    nome: "cabeçalho que não está na linha 1",
    texto: [
      "Extrato da conta exemplo",
      "Titular: Pessoa Ficticia",
      "Saldo inicial;1000,00",
      "",
      "Data;Descrição;Valor",
      "05/07/2026;Compra A Exemplo;-10,00",
    ].join("\n"),
    esperado: [{ data: "2026-07-05", descricao: "Compra A Exemplo", valor: -1000 }], // -10,00 €
  },
  {
    // A linha «Total» fecha a tabela: o que vem depois (sem novo cabeçalho) não é lançamento.
    nome: "linha Total fecha a tabela",
    texto: [
      "Data;Descrição;Valor",
      "10/07/2026;Compra A Exemplo;-10,00",
      "Total;;150,00",
      "11/07/2026;Depois do total;-5,00",
    ].join("\n"),
    esperado: [{ data: "2026-07-10", descricao: "Compra A Exemplo", valor: -1000 }], // -10,00 €
  },
  {
    nome: "datas dd/mm/aaaa, dd-mm-aaaa, aaaa-mm-dd e dd.mm.aa",
    texto: [
      "Data;Descrição;Valor",
      "05/07/2026;Compra um;-1,00",
      "06-07-2026;Compra dois;-2,00",
      "2026-07-07;Compra tres;-3,00",
      "08.07.26;Compra quatro;-4,00",
    ].join("\n"),
    esperado: [
      { data: "2026-07-05", descricao: "Compra um", valor: -100 }, // -1,00 €
      { data: "2026-07-06", descricao: "Compra dois", valor: -200 }, // -2,00 €
      { data: "2026-07-07", descricao: "Compra tres", valor: -300 }, // -3,00 €
      { data: "2026-07-08", descricao: "Compra quatro", valor: -400 }, // -4,00 €
    ],
  },
  {
    // Formato da Revolut (extrato consolidado): metadados antes do cabeçalho, coluna
    // «Dinheiro a entrar/sair», valores com € e aspas, linha Total no fim.
    nome: "formato Revolut (consolidado)",
    texto: [
      "Contas-correntes Resumos,,,,",
      '"Conta Pessoal (EUR)",,,,',
      ',,"Saldo disponível inicial","187,46€",',
      'Data,Descrição,Categoria,"Dinheiro a entrar/sair",Saldo',
      '01/07/2026,Continente,Comerciante,"-12,40€","175,06€"',
      '04/07/2026,"Carregamento com Apple Pay",Carregar,"100,00€","275,06€"',
      'Total,,,"87,60€",',
    ].join("\n"),
    esperado: [
      { data: "2026-07-01", descricao: "Continente", valor: -1240 }, // -12,40 €
      { data: "2026-07-04", descricao: "Carregamento com Apple Pay", valor: 10000 }, // 100,00 €
    ],
  },
  {
    // Formato da Wise: ponto decimal, datas dd-mm-aaaa, a coluna de valor chama-se Amount.
    nome: "formato Wise",
    texto: [
      '"TransferWise ID","Date","Amount","Currency","Description","Payment Reference","Running Balance"',
      '"TW-1","10-07-2026","-23.45","EUR","Card transaction of 23.45 EUR issued by Mercado Exemplo","","126.55"',
      '"TW-2","11-07-2026","150.00","EUR","Received money from Pessoa Ficticia with reference Teste","Teste","276.55"',
    ].join("\n"),
    esperado: [
      {
        data: "2026-07-10",
        descricao: "Card transaction of 23.45 EUR issued by Mercado Exemplo",
        valor: -2345, // -23,45 €
      },
      {
        data: "2026-07-11",
        descricao: "Received money from Pessoa Ficticia with reference Teste",
        valor: 15000, // 150,00 €
      },
    ],
  },
  {
    // Uma fórmula de folha de cálculo é só texto: nada a executa nem a ordena.
    nome: "descrição =HYPERLINK(...) fica texto",
    texto: [
      "Data;Descrição;Valor",
      '10/07/2026;"=HYPERLINK(""https://exemplo.invalid"";""Clique"")";-5,00',
    ].join("\n"),
    esperado: [
      {
        data: "2026-07-10",
        descricao: '=HYPERLINK("https://exemplo.invalid";"Clique")',
        valor: -500, // -5,00 €
      },
    ],
  },
  { nome: "ficheiro vazio", texto: "", esperado: [] },
  { nome: "só cabeçalho", texto: "Data;Descrição;Valor", esperado: [] },
];

// ---- Três linhas analisadas contra a conta de exemplo (`testes/contaExemplo.ts`) ----------------
// A conta tem a despesa «Mercado» (Alimentação, 280,00 €, 04/07/2026), a despesa «Cinema» (Lazer,
// 95,00 €) e as contas «Conta» e «Visa». Os valores a mão:
//  1. «Mercado Alimentação» 280,00 € a 04/07: a despesa existente diz «Mercado Alimentação»
//     (descrição + categoria), tem o mesmo valor e a mesma data (20 + 35 pontos) e a descrição é
//     igual (+45): 100 pontos, duplicata exata, fica de fora. A categoria «Alimentação» sai do
//     nome da categoria configurada.
//  2. «Cinema» 12,00 €: nenhuma despesa vale 12,00 €, por isso é nova; a descrição é igual à de
//     «Cinema» (Lazer) no histórico, que a pessoa já tinha classificado: Lazer, confiança alta,
//     auto-classificada. Entra, mas a conta por escolher pede atenção.
//  3. «Xyzzy Quux» 33,33 €: nada a reconhece: sem categoria, nova. Pede atenção (conta e categoria).
export interface LinhaAnaliseEsperada {
  descricao: string;
  valor: number;
  decisao: "duplicata_provavel" | "auto_classificada" | "nova";
  acao: "import" | "skip";
  categoriaEscolhida: string;
  duplicataStatus: "new" | "exact_duplicate";
  estado: "atencao" | "duplicata" | "novo" | "pronto";
  /** O que o ecrã nativo mostra como sugestão e como segunda linha do estado. */
  sugestao: string;
  detalhe: string;
}

export const CASO_ANALISE: {
  nome: string;
  texto: string;
  linhas: LinhaAnaliseEsperada[];
  /** Os quatro contadores do topo (revisar, duplicata, novo, pronto), com as contas da conta. */
  contagem: [string, string, string, string];
  /** O mesmo sem nenhuma conta configurada: a «Cinema» já não pede nada e fica pronta. */
  contagemSemContas: { atencao: number; duplicata: number; novo: number; pronto: number };
} = {
  nome: "três linhas contra a conta de exemplo: categoria, decisão e uma duplicata",
  texto: [
    "Data;Descrição;Valor",
    "04/07/2026;Mercado Alimentação;-280,00",
    "20/07/2026;Cinema;-12,00",
    "22/07/2026;Xyzzy Quux;-33,33",
  ].join("\n"),
  linhas: [
    {
      descricao: "Mercado Alimentação",
      valor: -28000, // -280,00 €
      decisao: "duplicata_provavel",
      acao: "skip",
      categoriaEscolhida: "Alimentação",
      duplicataStatus: "exact_duplicate",
      estado: "duplicata",
      sugestao: "Alimentação",
      detalhe: "Já registado: Mercado Alimentação",
    },
    {
      descricao: "Cinema",
      valor: -1200, // -12,00 €
      decisao: "auto_classificada",
      acao: "import",
      categoriaEscolhida: "Lazer",
      duplicataStatus: "new",
      estado: "atencao",
      sugestao: "Lazer",
      detalhe: "Falta conta",
    },
    {
      descricao: "Xyzzy Quux",
      valor: -3333, // -33,33 €
      decisao: "nova",
      acao: "import",
      categoriaEscolhida: "",
      duplicataStatus: "new",
      estado: "atencao",
      sugestao: "Sem categoria",
      detalhe: "Falta conta · Sem categoria",
    },
  ],
  contagem: ["2 revisar", "1 duplicata", "0 novos", "0 prontos"],
  contagemSemContas: { atencao: 1, duplicata: 1, novo: 0, pronto: 1 },
};

// ---- O que só a app nativa faz -------------------------------------------------------------------
// A web aceita qualquer tamanho e qualquer tipo; a nativa tem limites (texto 2 MB, PDF 10 MB, 2000
// linhas) e lê PDF numa WebView (P6b). As mensagens são as que a pessoa vê.
export interface CasoSoNativa {
  nome: string;
  /** O ficheiro que o seletor devolve. */
  ficheiro: { nome: string; mime?: string; tamanho: number; inicio: string };
  /** O aviso que aparece; nada fica no rascunho. Sem aviso: o PDF chega ao leitor (P6b). */
  mensagem?: string;
  /** Um PDF válido e dentro do limite vai à WebView do pdf.js: o ficheiro lê-se em base64. */
  vaiAoLeitor?: true;
}

const MB = 1024 * 1024;

export const CASOS_SO_NATIVA: CasoSoNativa[] = [
  {
    nome: "texto acima de 2 MB",
    ficheiro: { nome: "grande.csv", mime: "text/csv", tamanho: 2 * MB + 1, inicio: "Data;De" },
    mensagem: "O ficheiro é grande demais (máximo 2 MB).",
  },
  {
    nome: "PDF válido (chega ao leitor)",
    ficheiro: { nome: "extrato.pdf", mime: "application/pdf", tamanho: 5000, inicio: "%PDF-1.7" },
    vaiAoLeitor: true,
  },
  {
    nome: "PDF com 10 MB certos ainda cabe",
    ficheiro: {
      nome: "extrato.pdf",
      mime: "application/pdf",
      tamanho: 10 * MB,
      inicio: "%PDF-1.7",
    },
    vaiAoLeitor: true,
  },
  {
    nome: "PDF acima de 10 MB",
    ficheiro: {
      nome: "extrato.pdf",
      mime: "application/pdf",
      tamanho: 10 * MB + 1,
      inicio: "%PDF-1.7",
    },
    mensagem: "O PDF é grande demais (máximo 10 MB).",
  },
  {
    nome: "um .pdf que não começa por %PDF-",
    ficheiro: { nome: "extrato.pdf", mime: "application/pdf", tamanho: 100, inicio: "Data;Va" },
    mensagem: "Este ficheiro não é um PDF válido.",
  },
  {
    nome: "uma folha de cálculo",
    ficheiro: { nome: "extrato.xlsx", tamanho: 100, inicio: "PK" },
    mensagem: "Escolha um ficheiro CSV, TXT, OFX ou PDF.",
  },
];

/** Um extrato com `n` linhas de movimentos (e o cabeçalho), todas válidas: -1,00 € cada. */
export function extratoComLinhas(n: number): string {
  const linhas = ["Data;Descrição;Valor"];
  for (let i = 1; i <= n; i++) linhas.push(`01/07/2026;Linha ${i};-1,00`);
  return linhas.join("\n");
}

export const MSG_LINHAS_DEMAIS_CASOS = "O extrato tem linhas demais (máximo 2000).";
