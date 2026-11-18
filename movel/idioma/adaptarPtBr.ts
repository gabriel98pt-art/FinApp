// Adapta um texto escrito em português de Portugal (a base da app) para o português do Brasil.
// Função pura: sem estado, sem dependências. Só mexe em palavras e frases inteiras, respeitando
// maiúsculas e acentos; o que não está nas listas passa igual. Dados da pessoa (descrições,
// categorias, nomes de bancos) nunca devem passar por aqui: usar `<Texto literal>`.
// Para acrescentar uma palavra: pôr a forma de Portugal (minúsculas) e a do Brasil em PALAVRAS.

/** Palavras que mudam de género: o artigo muda com elas («o ecrã» é «a tela»). Singular e plural
 *  com os artigos mais comuns; sem isto sairia «o tela». */
function comArtigos(
  palavras: ReadonlyArray<readonly [string, string]>,
  artigos: ReadonlyArray<readonly [string, string]>,
): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [de, para] of palavras) {
    for (const [a, b] of artigos) r[`${a} ${de}`] = `${b} ${para}`;
  }
  return r;
}

const DE_MASC_PARA_FEM = [
  ["o", "a"],
  ["do", "da"],
  ["no", "na"],
  ["ao", "à"],
  ["um", "uma"],
  ["este", "esta"],
  ["deste", "desta"],
  ["neste", "nesta"],
  ["esse", "essa"],
  ["outro", "outra"],
  ["todo o", "toda a"],
] as const;
const DE_MASC_PARA_FEM_PLURAL = [
  ["os", "as"],
  ["dos", "das"],
  ["nos", "nas"],
  ["aos", "às"],
  ["uns", "umas"],
  ["estes", "estas"],
  ["todos os", "todas as"],
] as const;
const DE_FEM_PARA_MASC = [
  ["a", "o"],
  ["da", "do"],
  ["na", "no"],
  ["à", "ao"],
  ["uma", "um"],
  ["esta", "este"],
  ["desta", "deste"],
  ["nesta", "neste"],
  ["toda a", "todo o"],
] as const;
const DE_FEM_PARA_MASC_PLURAL = [
  ["as", "os"],
  ["das", "dos"],
  ["nas", "nos"],
  ["às", "aos"],
  ["umas", "uns"],
  ["todas as", "todos os"],
] as const;

/** Frases inteiras (aparecem em qualquer sítio do texto). Têm prioridade sobre as palavras. */
export const FRASES: Readonly<Record<string, string>> = {
  ...comArtigos([["ecrã", "tela"]], DE_MASC_PARA_FEM),
  ...comArtigos([["ecrãs", "telas"]], DE_MASC_PARA_FEM_PLURAL),
  ...comArtigos([["portagem", "pedágio"]], DE_FEM_PARA_MASC),
  ...comArtigos([["portagens", "pedágios"]], DE_FEM_PARA_MASC_PLURAL),
  "de facto": "de fato",
  "em curso": "em andamento",
  "sem ligação": "sem conexão",
  "recusa-o": "o recusa",
  "fecha-o": "o fecha",
  "diz-o": "o diz",
  "casa de banho": "banheiro",
  "a ler o pdf": "lendo o PDF",
};

/** Palavras inteiras, em minúsculas (a capitalização do original é mantida). */
export const PALAVRAS: Readonly<Record<string, string>> = {
  // registo
  registo: "registro",
  registos: "registros",
  registar: "registrar",
  regista: "registra",
  registam: "registram",
  registou: "registrou",
  registado: "registrado",
  registada: "registrada",
  registados: "registrados",
  registadas: "registradas",
  // guardar
  guardar: "salvar",
  guarda: "salva",
  guardam: "salvam",
  guardou: "salvou",
  guardado: "salvo",
  guardada: "salva",
  guardados: "salvos",
  guardadas: "salvas",
  // equipamento e ficheiros
  ecrã: "tela",
  ecrãs: "telas",
  telemóvel: "celular",
  telemóveis: "celulares",
  ficheiro: "arquivo",
  ficheiros: "arquivos",
  partilhar: "compartilhar",
  partilha: "compartilha",
  partilham: "compartilham",
  partilhe: "compartilhe",
  partilhado: "compartilhado",
  partilhada: "compartilhada",
  descarregar: "baixar",
  descarrega: "baixa",
  // pessoas e contas
  utilizador: "usuário",
  utilizadores: "usuários",
  "palavra-passe": "senha",
  "palavras-passe": "senhas",
  equipa: "equipe",
  contacto: "contato",
  contactos: "contatos",
  // áreas da app
  definições: "configurações",
  planeamento: "planejamento",
  planear: "planejar",
  planeado: "planejado",
  planeada: "planejada",
  planeados: "planejados",
  planeadas: "planejadas",
  gerir: "gerenciar",
  aceder: "acessar",
  acede: "acessa",
  ligação: "conexão",
  // verbos no imperativo e outras palavras que só se veem ao percorrer os ecrãs
  registe: "registre",
  registem: "registrem",
  guarde: "salve",
  guardem: "salvem",
  aceda: "acesse",
  utilizar: "usar",
  utilize: "use",
  utiliza: "usa",
  utilizam: "usam",
  planeie: "planeje",
  contacte: "contate",
  descarregue: "baixe",
  eliminar: "excluir",
  elimina: "exclui",
  eliminação: "exclusão",
  eliminado: "excluído",
  eliminada: "excluída",
  eliminados: "excluídos",
  eliminadas: "excluídas",
  sítio: "lugar",
  sítios: "lugares",
  câmara: "câmera",
  quilómetro: "quilômetro",
  quilómetros: "quilômetros",
  // dinheiro e carro
  percentagem: "porcentagem",
  levantamento: "saque",
  levantamentos: "saques",
  portagem: "pedágio",
  portagens: "pedágios",
  gasóleo: "diesel",
  matrícula: "placa",
  autocarro: "ônibus",
  comboio: "trem",
  facto: "fato",
  factos: "fatos",
  eletrónico: "eletrônico",
  eletrónica: "eletrônica",
  eletrónicos: "eletrônicos",
  eletrónicas: "eletrônicas",
};

/** Verbos que, em «A + verbo…», passam a gerúndio («A ler o PDF…» vira «Lendo o PDF…»). */
const GERUNDIOS: Readonly<Record<string, string>> = {
  ler: "lendo",
  repor: "repondo",
  ver: "vendo",
  abrir: "abrindo",
  converter: "convertendo",
  mover: "movendo",
  entrar: "entrando",
  sair: "saindo",
  guardar: "salvando",
  registar: "registrando",
  partilhar: "compartilhando",
  descarregar: "baixando",
  desfazer: "desfazendo",
  ...Object.fromEntries(
    [
      "carregar",
      "apagar",
      "processar",
      "pensar",
      "restaurar",
      "exportar",
      "importar",
      "alterar",
      "verificar",
      "separar",
      "gravar",
      "enviar",
      "sincronizar",
      "atualizar",
      "calcular",
      "procurar",
      "pesquisar",
      "preparar",
      "criar",
      "ativar",
      "desativar",
      "eliminar",
      "remover",
      "gerar",
      "analisar",
      "copiar",
      "validar",
      "aguardar",
      "iniciar",
      "editar",
      "renomear",
      "ordenar",
      "contar",
      "somar",
      "ligar",
      "fechar",
      "marcar",
      "confirmar",
      "cancelar",
      "reverter",
    ].map((v) => [v, v.replace(/r$/, "ndo")]),
  ),
};

const LETRAS = "A-Za-zÀ-ÖØ-öø-ÿ0-9_";

function copiarCaixa(original: string, novo: string): string {
  if (original.length > 1 && original === original.toUpperCase()) return novo.toUpperCase();
  const primeira = original.charAt(0);
  if (primeira !== primeira.toLowerCase()) return novo.charAt(0).toUpperCase() + novo.slice(1);
  return novo;
}

function escapar(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Uma só regex por lista: chaves mais longas primeiro, sem apanhar partes de outras palavras
 *  (a letra antes e depois não pode fazer parte de uma palavra; o hífen só conta antes). */
function criarSubstituidor(lista: Readonly<Record<string, string>>) {
  const chaves = Object.keys(lista).sort((a, b) => b.length - a.length);
  const re = new RegExp(`(^|[^${LETRAS}-])(${chaves.map(escapar).join("|")})(?![${LETRAS}])`, "gi");
  return (texto: string) =>
    texto.replace(re, (_t, antes: string, achada: string) => {
      const novo = lista[achada.toLowerCase()];
      return novo === undefined ? _t : antes + copiarCaixa(achada, novo);
    });
}

const trocarFrases = criarSubstituidor(FRASES);
const trocarPalavras = criarSubstituidor(PALAVRAS);

/** «A carregar…» vira «Carregando…»: só no início de uma linha e só se acaba em reticências. */
const REGRA_A_VERBO = /^A (\S+)([^\n]*(?:…|\.\.\.))$/gm;
function trocarGerundio(texto: string): string {
  return texto.replace(REGRA_A_VERBO, (todo, verbo: string, resto: string) => {
    const gerundio = GERUNDIOS[verbo];
    return gerundio === undefined
      ? todo
      : gerundio.charAt(0).toUpperCase() + gerundio.slice(1) + resto;
  });
}

export function adaptarPtBr(texto: string): string {
  if (texto === "") return texto;
  return trocarPalavras(trocarGerundio(trocarFrases(texto)));
}
