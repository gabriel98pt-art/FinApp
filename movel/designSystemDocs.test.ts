// Mantém `docs/design-system/` vivo: cada componente de movel/componentes tem página (ou está
// nas exceções), os caminhos citados existem e a lista de exceções só encolhe.
import { existsSync, readdirSync, readFileSync } from "fs";
import { dirname, join } from "path";

const RAIZ = join(__dirname, "..");
const PASTA = join(RAIZ, "docs", "design-system");

/** Componentes ainda sem página. Ao escrever a página de um, tira-se daqui; nunca se acrescenta. */
const SEM_PAGINA = [
  "AcessorioConcluir",
  "AnelProgresso",
  "Avatar",
  "AvisoDados",
  "BarraAbas",
  "BarraCresce",
  "BotaoPerfil",
  "CabecalhoApp",
  "CampoMoeda",
  "CampoValorDestaque",
  "CartaoDoPagamento",
  "CategoriaBolha",
  "ChipVariacao",
  "Esqueleto",
  "EsqueletoArranque",
  "EstadoVazio",
  "FaixaSync",
  "FolhaRenomear",
  "FundoMesh",
  "FundoVidro",
  "IconeLinha",
  "ItemComMenu",
  "KpiCard",
  "LinhaDefinicao",
  "LinhaDetalhe",
  "LinhaInterruptor",
  "ListaLancamentos",
  "MenuAcoesItem",
  "MenuRegisto",
  "Pagina",
  "QuadroResumo",
  "RegistoRapido",
  "Segmentado",
  "Seletor",
  "SeletorCategoria",
  "SeletorCor",
  "SeletorData",
  "SeletorIcone",
  "SeletorMes",
  "SeletorOrdem",
  "SeletorOrdemFolha",
  "SeletorVisao",
  "SinoNotificacoes",
  "Texto",
  "TopoApp",
  "Toque",
];

const componentes = readdirSync(join(__dirname, "componentes"))
  .filter((n) => n.endsWith(".tsx") && !n.endsWith(".test.tsx"))
  .map((n) => n.replace(/\.tsx$/, ""));
const paginas = readdirSync(PASTA).filter((n) => n.endsWith(".md"));
const temPagina = (nome: string) => paginas.includes(`${nome}.md`);

describe("docs/design-system", () => {
  it("cada componente tem página ou está nas exceções", () => {
    const sem = componentes.filter((c) => !temPagina(c) && !SEM_PAGINA.includes(c));
    expect(sem).toEqual([]);
  });

  it("nenhuma exceção já tem página (a lista só encolhe)", () => {
    expect(SEM_PAGINA.filter(temPagina)).toEqual([]);
  });

  it("os caminhos citados nas páginas existem", () => {
    const falhas: string[] = [];
    for (const nome of paginas) {
      const texto = readFileSync(join(PASTA, nome), "utf8");
      // Caminhos do repositório (movel/..., src/..., docs/...) e ligações relativas [x](y).
      const doRepo = [...texto.matchAll(/\b(?:movel|src|docs)\/[\w./-]*\w/g)].map((m) =>
        join(RAIZ, m[0]),
      );
      const ligacoes = [...texto.matchAll(/\]\(([^)#\s]+)\)/g)]
        .filter((m) => !/^https?:/.test(m[1]))
        .map((m) => join(dirname(join(PASTA, nome)), m[1]));
      for (const alvo of [...doRepo, ...ligacoes]) {
        if (!existsSync(alvo)) falhas.push(`${nome}: ${alvo.slice(RAIZ.length + 1)} não existe`);
      }
    }
    expect(falhas).toEqual([]);
  });
});
