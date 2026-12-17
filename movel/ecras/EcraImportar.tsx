// Importar extrato (P6a a P6c): escolher um ficheiro CSV, TXT, OFX ou PDF, ou colar o texto, analisá-lo,
// REVER as linhas (editar, tratar as duplicatas) e CONFIRMAR a importação, que grava. A confirmação
// é UM pacote pela caixa de saída (`registo/confirmarImportacao.ts`). O PDF lê-se numa WebView
// escondida (`pdf/`) e passa por `linhasDoPdf`, a mesma função da web. O rascunho (texto e linhas
// analisadas) é o `useImportacaoStore`, o mesmo da web: sobrevive a sair do ecrã e esvazia-se ao
// trocar de conta. Nunca se regista o conteúdo do extrato (nem o nome do ficheiro): só o tipo do
// erro. P6d: pagamentos de fatura (só com rede, uma escrita direta), o estado do envio (recusada,
// à espera, chegou) que a faixa de sucesso acompanha pela caixa de saída, e «Desfazer importação».
//
// Duas folhas nativas nunca ao mesmo tempo: «Importar» abre a das duplicatas (se houver) e só
// quando ela acaba de sair é que abre a confirmação. A lista só reagrupa as linhas mexidas quando
// a folha da linha fecha (na web é o equivalente dos grupos «congelados»).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, TextInput, View } from "react-native";
import { CircleCheck, FileText } from "lucide-react-native";
import { getDocumentAsync } from "expo-document-picker";
import { plural, type StatusLinha } from "@partilhado/pages/importar/agrupamento";
import type { FiltroImportacao } from "@partilhado/pages/importar/rotulos";
import { registrarErro } from "@partilhado/services/erroService";
import { localAtual } from "@partilhado/services/localAtual";
import { aoMudarFila } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { LinhaAnalisada, LinhaExtrato } from "@partilhado/types";
import {
  analisarExtrato,
  MSG_NENHUMA_LINHA,
  type ContaParaAnalise,
  type ResultadoAnalise,
} from "@partilhado/utils/importacao/analisarExtrato";
import {
  existentesAApagar,
  previsaoDosPagamentos,
  suspeitasDe,
  vistasDasFaturas,
  type PagamentoPrevisto,
  type VistaDeFatura,
} from "@partilhado/utils/importacao/confirmacaoImportacao";
import { linhasDoPdf } from "@partilhado/utils/importacao/extrairExtratoPdf";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import { aplicarContaATodas } from "@partilhado/utils/importacao/importacao";
import { parseExtratoCsv } from "@partilhado/utils/importacao/importacaoParser";
import { estiloVidro } from "../componentes/base";
import AvisoDados from "../componentes/AvisoDados";
import Botao from "../componentes/Botao";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import EstadoVazio from "../componentes/EstadoVazio";
import Pagina from "../componentes/Pagina";
import {
  MSG_FICHEIRO_TVDE_INVALIDO,
  lerCarregamentosTvde,
  linhasDosCarregamentos,
  type LinhasTvde,
} from "../importacao/carregamentosTvde";
import {
  ErroLeituraFicheiro,
  lerFicheiroEscolhido,
  type FicheiroEscolhido,
} from "../importacao/lerFicheiro";
import { lerExtratoOfx } from "../importacao/lerOfx";
import { apagarCopia, useFicheiroRecebidoStore } from "../navegacao/ficheiroRecebido";
import {
  desmarcadosParaGuardar,
  pendentesDe,
  usePendentesImportacao,
} from "../importacao/pendentesImportacao";
import { marcarCarregamentos } from "../importacao/redesCarregamento";
import { ErroLeitorPdf } from "../pdf/erroLeitor";
import { useLeitorPdf, type ProgressoPdf } from "../pdf/useLeitorPdf";
import {
  MSG_ENVIO_INCERTO,
  MSG_ENVIO_NA_FILA,
  MSG_ENVIO_RECUSADO,
  MSG_ERRO_IMPORTAR,
  confirmarImportacaoNativa,
  faturasDaConta,
  importacaoJaEnviada,
  type EstadoEnvio,
} from "../registo/confirmarImportacao";
import {
  MSG_DESFAZER_COM_PAGAMENTOS,
  desfazerImportacaoNativa,
  importacaoNoTopoDaPilha,
} from "../registo/desfazerImportacao";
import { MSG_SEM_SINCRONIZAR, lerConta } from "../registo/registarFaturas";
import { MSG_SEM_SESSAO } from "../registo/registarLancamento";
import { useHistorico } from "../sessao/useHistorico";
import { altura, espaco, letra, raio, useTema, peso, icones } from "../tema";
import AcoesEmMassa from "./AcoesEmMassa";
import CabecalhoSecao from "./CabecalhoSecao";
import FiltrosDoExtrato from "./FiltrosDoExtrato";
import FolhaConfirmacaoImportacao, { type EscolhaDesmarcados } from "./FolhaConfirmacaoImportacao";
import FolhaDuplicatas from "./FolhaDuplicatas";
import FolhaLinhaImportacao from "./FolhaLinhaImportacao";
import ListaDoExtrato from "./ListaDoExtrato";
import { opcoesImportacao } from "./opcoesImportacao";
import RodapeImportacao from "./RodapeImportacao";
import {
  contarStatusNativo,
  MSG_DOMINIO_COM_ERRO,
  MSG_FALHA_PDF,
  mensagemDeErroPdf,
  pendenciasNativas,
  statusNativo,
} from "./textosImportacao";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

export { MSG_DOMINIO_COM_ERRO };
export const MSG_FALHA_CSV = "Não foi possível ler este ficheiro CSV.";
export const MSG_A_CARREGAR =
  "Os dados da conta ainda estão a carregar. Tente de novo daqui a pouco.";
export const MSG_TEXTO_GRANDE = `O texto é grande demais (máximo ${LIMITES_IMPORTACAO.bytesTexto / (1024 * 1024)} MB).`;

/** Quanto tempo a revisão fica visível, marcada «importado», antes de se limpar sozinha. */
const ATRASO_LIMPEZA_MS = 2 * 60 * 1000;

/** O tipo que o sistema diz ou a extensão (só para escolher a frase de erro; a leitura confere
 *  os primeiros bytes). */
/** Com a importação já pedida, recomeçar o rascunho não a desfaz. */
const AVISO_JA_ENVIADA = "\nSe a importação já foi enviada, limpar não a desfaz.";

const parecePdf = (a: { name: string; mimeType?: string }) =>
  a.mimeType === "application/pdf" || a.name.toLowerCase().endsWith(".pdf");

export default function EcraImportar({
  recuo = 0,
  ativo = true,
}: {
  recuo?: number;
  /** Falso quando o ecrã deixa de estar à frente (a aba fica montada): cancela a leitura. */
  ativo?: boolean;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const texto = useImportacaoStore((s) => s.texto);
  const setTexto = useImportacaoStore((s) => s.setTexto);
  const linhas = useImportacaoStore((s) => s.linhas);
  const setLinhas = useImportacaoStore((s) => s.setLinhas);
  const resetar = useImportacaoStore((s) => s.resetar);
  const setImportadoEm = useImportacaoStore((s) => s.setImportadoEm);
  const importadoEm = useImportacaoStore((s) => s.importadoEm);
  const totalImportado = useImportacaoStore((s) => s.totalImportado);
  const idsDaConfirmacao = useImportacaoStore((s) => s.idsDaConfirmacao);
  const apagarDaConfirmacao = useImportacaoStore((s) => s.apagarDaConfirmacao);
  const marcarImportado = useImportacaoStore((s) => s.marcarImportado);
  const indiceAoImportar = useImportacaoStore((s) => s.indiceAoImportar);
  const pilha = useHistoricoStore((s) => s.pilha);
  const despesas = useDespesasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const cargasVeiculo = useVeiculoStore((s) => s.dados.cargas);
  const pendentes = usePendentesImportacao((s) => pendentesDe(s, uid));
  const historico = useHistorico();
  const [lendo, setLendo] = useState(false);
  const ficheiroAEspera = useFicheiroRecebidoStore((s) => s.ficheiro !== null);
  const aReceber = useRef(false);
  const contaCarregada = [
    useCfgStore((s) => s.carregado),
    useReceitasStore((s) => s.carregado),
    useDespesasStore((s) => s.carregado),
    useParcelasStore((s) => s.carregado),
    useVeiculoStore((s) => s.carregado),
    useTransferenciasStore((s) => s.carregado),
    useDespesasFixasStore((s) => s.carregado),
  ].every(Boolean);
  /** A leitura do PDF em curso (`null`: nenhuma). Sem página: ainda a arrancar. */
  const [pdf, setPdf] = useState<Partial<ProgressoPdf> | null>(null);
  const leitor = useLeitorPdf();
  const temContas = cfg.contasCartoes.length > 0;
  const opcoes = useMemo(() => opcoesImportacao(cfg), [cfg]);
  // A revisão (tudo isto recomeça com um extrato novo).
  const [filtro, setFiltro] = useState<FiltroImportacao>("todas");
  const [contaEmMassa, setContaEmMassa] = useState("");
  /** O grupo de cada linha mexida, guardado até a folha da linha fechar (não saltam a meio da edição). */
  const [congelados, setCongelados] = useState<Map<number, StatusLinha>>(() => new Map());
  const [linhaAberta, setLinhaAberta] = useState<number | null>(null);
  const [folhaLinha, setFolhaLinha] = useState(false);
  /** As linhas que entram e se parecem com algo já registado (a folha de duplicatas). */
  const [suspeitas, setSuspeitas] = useState<LinhaAnalisada[]>([]);
  const [folhaDuplicatas, setFolhaDuplicatas] = useState(false);
  /** Ids das linhas cujo registo antigo a pessoa mandou apagar (sempre escolha dela, com confirmação). */
  const [marcadasParaApagar, setMarcadasParaApagar] = useState<Set<number>>(() => new Set());
  const [confirmacaoAberta, setConfirmacaoAberta] = useState(false);
  /** O que fazer aos desmarcados ao importar (por defeito guardam-se: nada se perde sem querer). */
  const [desmarcados, setDesmarcados] = useState<EscolhaDesmarcados>("guardar");
  /** A confirmação só abre quando a folha das duplicatas acaba de sair. */
  const abrirConfirmacaoDepois = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const emCurso = useRef(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  /** Em que estado está o envio da importação selada (ver `importacaoJaEnviada`). Lê-se já no
   *  primeiro render: com `null` à partida, a limpeza de uma importação antiga podia armar o
   *  temporizador antes de se saber que o envio ainda está na fila. */
  const [envioLido, setEnvio] = useState<EstadoEnvio>(() =>
    uid && idsDaConfirmacao ? importacaoJaEnviada(uid, idsDaConfirmacao) : null,
  );
  /** Os pagamentos de fatura como a folha de confirmação os mostra, e as faturas como estavam
   *  quando ela abriu (só em memória): a escrita confere-as antes de gravar. */
  const [previsoes, setPrevisoes] = useState<PagamentoPrevisto[]>([]);
  const vistas = useRef<VistaDeFatura[]>([]);
  const [alturaRodape, setAlturaRodape] = useState(0);
  const selado = idsDaConfirmacao !== null;
  // Um domínio com erro conta como carregado no sync, mas vem vazio ou velho: as duplicatas
  // passariam em claro. Avisa sem bloquear.
  const algumErro = [
    useCfgStore((s) => s.erro),
    useReceitasStore((s) => s.erro),
    useDespesasStore((s) => s.erro),
    useParcelasStore((s) => s.erro),
    useVeiculoStore((s) => s.erro),
    useTransferenciasStore((s) => s.erro),
    useDespesasFixasStore((s) => s.erro),
  ].some(Boolean);

  /** Só o tipo do erro (e o código do expo, se houver) vai para `erros_app`, mais a pasta de onde
   *  veio o ficheiro: a mensagem do sistema pode trazer o nome e o caminho (e o banco). */
  const falhar = (etapa: string, e: unknown, pasta?: string) => {
    if (!uid) return;
    const codigo =
      typeof e === "object" && e !== null && "code" in e && typeof e.code === "string"
        ? e.code
        : "";
    // A etapa que falhou, o tamanho e a razão já saneada (sem nome nem caminho), ver `lerFicheiro.ts`.
    const detalhe =
      e instanceof ErroLeituraFicheiro
        ? ` [${e.etapa}, ${e.tamanho} B: ${e.razao}${e.razaoAlternativa === undefined ? "" : `; fetch: ${e.razaoAlternativa}`}]`
        : "";
    void registrarErro(uid, {
      mensagem: `Importação (${etapa}${pasta ? `, ${pasta}` : ""}): ${e instanceof Error ? e.name : typeof e}${/^[A-Z0-9_]{3,40}$/.test(codigo) ? ` ${codigo}` : ""}${detalhe}`,
      url: localAtual(),
      timestamp: Date.now(),
    });
  };

  /** Um PDF lido sem linhas não é exceção e não deixava rasto: só números (páginas, itens de texto),
   *  nunca o texto, para se saber se o PDF veio vazio (imagem) ou o banco não foi reconhecido. */
  const registarPdfSemLinhas = (paginas: { length: number }[]) => {
    if (!uid) return;
    const itens = paginas.reduce((n, p) => n + p.length, 0);
    void registrarErro(uid, {
      mensagem: `Importação (pdf sem linhas): ${paginas.length} páginas, ${itens} itens de texto`,
      url: localAtual(),
      timestamp: Date.now(),
    });
  };

  /** Os 7 domínios da conta têm de estar carregados: sem os lançamentos tudo pareceria novo e as
   *  duplicatas passavam em claro. Avisa e diz que não se pode continuar. */
  function contaPronta(): boolean {
    const dominios = [
      useCfgStore.getState().carregado,
      useReceitasStore.getState().carregado,
      useDespesasStore.getState().carregado,
      useParcelasStore.getState().carregado,
      useVeiculoStore.getState().carregado,
      useTransferenciasStore.getState().carregado,
      useDespesasFixasStore.getState().carregado,
    ];
    if (dominios.some((c) => !c)) {
      mostrarToast(MSG_A_CARREGAR);
      return false;
    }
    return true;
  }

  /** A conta de agora (a dos espelhos já carregados), para a análise. */
  function contaParaAnalise(): ContaParaAnalise {
    const veiculo = useVeiculoStore.getState().dados;
    const conta = lerConta();
    return {
      cfg: useCfgStore.getState().cfg,
      receitas: useReceitasStore.getState().itens,
      despesas: useDespesasStore.getState().itens,
      parcelas: useParcelasStore.getState().itens,
      cargas: veiculo.cargas,
      despesasVeiculo: veiculo.despesas,
      transferencias: useTransferenciasStore.getState().itens,
      despesasFixas: useDespesasFixasStore.getState().itens,
      // Sem as faturas sincronizadas não se sugere o cartão de um pagamento (só sugestão).
      faturas: conta ? faturasDaConta(conta) : undefined,
    };
  }

  /** Analisa as linhas cruas (de um CSV ou de um PDF) contra a conta de agora e põe o resultado no
   *  rascunho. Um dado estranho não pode deixar uma exceção solta. */
  function analisarBrutas(brutas: LinhaExtrato[], etapa: string, mensagemDeFalha: string) {
    if (!contaPronta()) return;
    let r: ResultadoAnalise;
    try {
      r = analisarExtrato(brutas, contaParaAnalise());
    } catch (e) {
      falhar(etapa, e);
      mostrarToast(mensagemDeFalha);
      return;
    }
    if (!r.ok) {
      mostrarToast(r.erro);
      return;
    }
    // A nativa reconhece mais redes de carregamento do que a análise partilhada (ver o ficheiro).
    setLinhas(marcarCarregamentos(r.linhas, useVeiculoStore.getState().dados.cargas));
    recomecarRevisao();
  }

  /** Lê o texto como CSV e analisa-o. */
  function analisar(conteudo: string) {
    if (!contaPronta()) return;
    let brutas: LinhaExtrato[];
    try {
      brutas = parseExtratoCsv(conteudo);
    } catch (e) {
      falhar("ler", e);
      mostrarToast(MSG_FALHA_CSV);
      return;
    }
    analisarBrutas(brutas, "ler", MSG_FALHA_CSV);
  }

  /** Lê o texto como extrato OFX (a frase do porquê, se falhar, vai para o aviso) e analisa-o. */
  function analisarOfx(conteudo: string) {
    if (!contaPronta()) return;
    const lido = lerExtratoOfx(conteudo);
    if (!lido.ok) {
      mostrarToast(lido.erro);
      return;
    }
    analisarBrutas(lido.linhas, "ler", MSG_FALHA_CSV);
  }

  /** Os carregamentos da Meu TVDE: os já importados nem aparecem, e diz-se quantos (o id de cada
   *  um nunca se mostra). */
  function analisarTvde(conteudo: string) {
    if (!contaPronta()) return;
    const lidos = lerCarregamentosTvde(conteudo);
    if (!lidos.ok) {
      mostrarToast(lidos.erro);
      return;
    }
    let r: LinhasTvde;
    try {
      r = linhasDosCarregamentos(lidos.itens, contaParaAnalise());
    } catch (e) {
      falhar("tvde", e);
      mostrarToast(MSG_FICHEIRO_TVDE_INVALIDO);
      return;
    }
    if (!r.ok) {
      mostrarToast(r.erro);
      return;
    }
    const avisos = [
      r.jaImportados > 0 ? plural(r.jaImportados, "já importado antes", "já importados antes") : "",
      lidos.ignorados > 0 ? plural(lidos.ignorados, "ignorado", "ignorados") : "",
    ].filter(Boolean);
    if (r.linhas.length === 0) {
      mostrarToast(avisos.join(" · ") || MSG_NENHUMA_LINHA);
      return;
    }
    setLinhas(r.linhas);
    recomecarRevisao();
    if (avisos.length > 0) mostrarToast(avisos.join(" · "));
  }

  /** Lê o PDF na WebView e analisa as linhas que o banco dá (`linhasDoPdf` é a mesma da web). Só
   *  para o nome do erro vai para `erros_app`: nunca o texto do PDF nem o nome do ficheiro. */
  async function lerPdf(base64: string) {
    // Antes de gastar a leitura: sem a conta carregada a análise recusava-se de qualquer forma.
    if (!contaPronta()) return;
    setPdf({});
    try {
      const paginasLidas = await leitor.ler(base64, setPdf);
      const brutas = linhasDoPdf(paginasLidas);
      if (brutas.length === 0) registarPdfSemLinhas(paginasLidas);
      analisarBrutas(brutas, "pdf", MSG_FALHA_PDF);
    } catch (e) {
      // Cancelar (ou sair do ecrã) não é uma falha: não se avisa nem se regista.
      if (e instanceof ErroLeitorPdf && e.codigo === "cancelado") return;
      falhar("pdf", e);
      mostrarToast(e instanceof ErroLeitorPdf ? mensagemDeErroPdf(e.codigo) : MSG_FALHA_PDF);
    } finally {
      setPdf(null);
    }
  }

  /** Lê um ficheiro (o do seletor ou o recebido de fora) e enche a revisão. Os mesmos limites e a
   *  mesma deteção para os dois; `lerFicheiroEscolhido` apaga a cópia no fim. Nunca grava. */
  async function lerEscolhido(escolhido: FicheiroEscolhido, pasta: string = "seletor") {
    const ePdf = parecePdf(escolhido);
    try {
      const leitura = await lerFicheiroEscolhido(escolhido);
      if (leitura.tipo === "erro") mostrarToast(leitura.erro);
      else if (leitura.tipo === "pdf") await lerPdf(leitura.base64);
      else if (leitura.tipo === "json") analisarTvde(leitura.texto);
      else if (leitura.tipo === "ofx") analisarOfx(leitura.texto);
      else analisar(leitura.texto);
    } catch (e) {
      falhar("ficheiro", e, pasta);
      mostrarToast(ePdf ? MSG_FALHA_PDF : MSG_FALHA_CSV);
    }
  }

  async function escolherFicheiro() {
    if (lendo) return;
    // Antes do seletor: sem a conta carregada nada se analisa, e não se lê até 13 MB à toa.
    if (!contaPronta()) return;
    setLendo(true);
    try {
      const r = await getDocumentAsync({
        type: [
          "text/csv",
          "text/plain",
          "text/comma-separated-values",
          "application/pdf",
          "application/json",
          // OFX/QFX dos bancos. O sistema não os conhece pelo nome: o `octet-stream` deixa
          // escolhê-los (e outros, que a leitura recusa com a frase do tipo).
          "application/x-ofx",
          "application/vnd.intu.qfx",
          "application/octet-stream",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (r.canceled || r.assets.length === 0) return;
      await lerEscolhido(r.assets[0]);
    } catch (e) {
      falhar("ficheiro", e);
      mostrarToast(MSG_FALHA_CSV);
    } finally {
      setLendo(false);
    }
  }

  /** O ficheiro que chegou de fora (Partilhar › FinApp). Com um rascunho em curso pergunta antes
   *  de o substituir; Cancelar deixa o rascunho e apaga a cópia. */
  async function receberFicheiro() {
    if (aReceber.current) return;
    const recebido = useFicheiroRecebidoStore.getState().tomar(Date.now());
    if (!recebido) return;
    aReceber.current = true;
    try {
      if (useImportacaoStore.getState().linhas !== null) {
        const aviso = selado ? AVISO_JA_ENVIADA : "";
        if (
          !(await confirmarAcao(
            adaptarAoIdioma(`Substituir o rascunho da importação pelo ficheiro recebido?${aviso}`),
            { verbo: "Substituir" },
          ))
        ) {
          apagarCopia(recebido);
          return;
        }
        resetar();
        recomecarRevisao();
      }
      setLendo(true);
      await lerEscolhido(recebido, recebido.pasta);
    } finally {
      setLendo(false);
      aReceber.current = false;
    }
  }

  // Lê o ficheiro recebido só com a conta toda carregada (no arranque a frio chega antes dela) e
  // sem outra leitura ou envio em curso.
  useEffect(() => {
    if (ficheiroAEspera && contaCarregada && ativo && !lendo && !enviando) void receberFicheiro();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- receberFicheiro lê o estado de agora
  }, [ficheiroAEspera, contaCarregada, ativo, lendo, enviando]);

  function analisarTexto() {
    if (texto.length > LIMITES_IMPORTACAO.bytesTexto) {
      mostrarToast(MSG_TEXTO_GRANDE);
      return;
    }
    analisar(texto);
  }

  /** Tudo o que é só da revisão volta ao início (extrato novo ou rascunho limpo). */
  function recomecarRevisao() {
    setFiltro("todas");
    setContaEmMassa("");
    setCongelados(new Map());
    setLinhaAberta(null);
    setFolhaLinha(false);
    setSuspeitas([]);
    setFolhaDuplicatas(false);
    setMarcadasParaApagar(new Set());
    setConfirmacaoAberta(false);
    setDesmarcados("guardar");
    setErroEnvio(null);
    setPrevisoes([]);
    vistas.current = [];
  }

  // O rascunho foi limpo de fora (restaurar ou repor a conta, ver `registo/backup.ts`): a revisão
  // recomeça também, senão ficavam o filtro, os congelados e as folhas da conta antiga.
  const semLinhas = linhas === null;
  useEffect(() => {
    if (semLinhas) recomecarRevisao();
  }, [semLinhas]);

  async function limpar() {
    // Com a importação já pedida, limpar o rascunho não a desfaz.
    const aviso = selado ? AVISO_JA_ENVIADA : "";
    if (
      !(await confirmarAcao(
        adaptarAoIdioma(`Limpar o rascunho da importação e recomeçar?${aviso}`),
        {
          verbo: "Limpar",
        },
      ))
    )
      return;
    resetar();
    recomecarRevisao();
  }

  // Em que estado está o envio de um rascunho selado. A faixa acompanha a caixa de saída enquanto
  // está à vista: `aoMudarFila` avisa quando a fila muda e quando uma entrada vai para a quarentena;
  // as stores avisam quando os registos chegam.
  useEffect(() => {
    if (!uid || !idsDaConfirmacao) return undefined;
    const ler = () => setEnvio(importacaoJaEnviada(uid, idsDaConfirmacao));
    ler();
    return aoMudarFila(uid, ler);
  }, [uid, idsDaConfirmacao, despesas, receitas, transferencias, cargasVeiculo]);

  // Sem selo não há envio a acompanhar.
  const envio = idsDaConfirmacao ? envioLido : null;

  // A revisão que acabou de ser confirmada limpa-se sozinha passado um tempo (como na web): dá
  // tempo de ver quantos entraram. Conta-se a partir de `importadoEm`, que se guarda no aparelho.
  // Não se limpa enquanto o envio está «à espera» (na fila) ou «recusado»: o selo e as linhas são
  // o que permite reabrir e acompanhar a importação.
  const aguardaEnvio = envio === "espera" || envio === "recusada";
  useEffect(() => {
    if (importadoEm === null || aguardaEnvio) return undefined;
    const restante = Math.max(0, ATRASO_LIMPEZA_MS - (Date.now() - importadoEm));
    const id = setTimeout(() => {
      setLinhas(null);
      setTexto("");
      setImportadoEm(null);
    }, restante);
    return () => clearTimeout(id);
  }, [importadoEm, aguardaEnvio, setLinhas, setTexto, setImportadoEm]);

  // Um rascunho selado que se reabre (a app fechou depois de pedir a importação): se a importação
  // está na fila de saída ou já chegou, passa a «importado». Na quarentena NÃO: o servidor recusou
  // e o selo fica. Com pagamentos de fatura nada se reenvia: ou os ids já estão na conta ou a
  // pessoa confere em Cartões.
  useEffect(() => {
    const { idsDaConfirmacao: ids, importadoEm: em, linhas: ls } = useImportacaoStore.getState();
    if (!uid || !ids || em !== null || !ls) return;
    const estado = importacaoJaEnviada(uid, ids);
    if (estado === "espera" || estado === "chegou") {
      marcarImportado(
        ls.filter((l) => l.acao === "import").length,
        useHistoricoStore.getState().pilha.indice,
      );
    }
  }, [uid, marcarImportado]);

  // O servidor recusou depois de o ecrã já ter dito «importados» (a recusa chegou depois dos 2 s):
  // deixa de estar importado, o selo fica e nada se limpa sozinho.
  useEffect(() => {
    if (envio === "recusada" && importadoEm !== null) setImportadoEm(null);
  }, [envio, importadoEm, setImportadoEm]);

  // Sair do ecrã cancela a leitura do PDF (a aba continua montada por baixo).
  const cancelarLeitura = leitor.cancelar;
  useEffect(() => {
    if (!ativo) cancelarLeitura();
  }, [ativo, cancelarLeitura]);

  const moeda = cfg.currency;
  const contagem = linhas ? contarStatusNativo(linhas, temContas) : null;
  const statusDe = (l: LinhaAnalisada): StatusLinha =>
    congelados.get(l.id) ?? statusNativo(l, temContas);
  const totalImportar = linhas?.filter((l) => l.acao === "import").length ?? 0;
  // Linhas marcadas a que falta algo, ou que ainda não se importam (pagamento de fatura): travam.
  const porCompletar =
    linhas?.filter((l) => pendenciasNativas(l, temContas).some((p) => p.bloqueia)).length ?? 0;

  const atualizarLinha = useCallback(
    (id: number, mudancas: Partial<LinhaAnalisada>) => {
      setLinhas((atual) => atual?.map((l) => (l.id === id ? { ...l, ...mudancas } : l)) ?? null);
    },
    [setLinhas],
  );

  /** Guarda o grupo atual da linha: mexer nela não a faz saltar de grupo a meio da edição. */
  function congelar(id: number) {
    const l = linhas?.find((x) => x.id === id);
    if (!l) return;
    setCongelados((atual) => (atual.has(id) ? atual : new Map(atual).set(id, statusDe(l))));
  }

  function mudarLinha(id: number, mudancas: Partial<LinhaAnalisada>) {
    congelar(id);
    atualizarLinha(id, mudancas);
  }

  function abrirLinha(id: number) {
    const l = linhas?.find((x) => x.id === id);
    if (!l) return;
    // Abrir outra linha é o momento de reagrupar o que foi mexido antes.
    setCongelados(new Map([[id, statusDe(l)]]));
    setLinhaAberta(id);
    setFolhaLinha(true);
  }

  function fecharFolhaLinha() {
    setFolhaLinha(false);
    setCongelados(new Map());
  }

  /** Muda o filtro; um filtro novo é um bom momento para reagrupar. */
  function mudarFiltro(novo: FiltroImportacao) {
    setCongelados(new Map());
    setFiltro(novo);
  }

  function aceitarAutoClassificadas() {
    setCongelados(new Map());
    setLinhas(
      (atual) =>
        atual?.map((l) => (l.decisao === "auto_classificada" ? { ...l, acao: "import" } : l)) ??
        null,
    );
    mostrarToast("Auto-classificadas marcadas para importar");
  }

  function marcarTodas(acao: "import" | "skip") {
    setCongelados(new Map());
    setLinhas((atual) => atual?.map((l) => ({ ...l, acao })) ?? null);
  }

  function marcarContaParaTodas(conta: string) {
    setCongelados(new Map());
    setContaEmMassa(conta);
    setLinhas((atual) => (atual ? aplicarContaATodas(atual, conta) : null));
  }

  function marcarParaApagar(id: number, marcar: boolean) {
    setMarcadasParaApagar((atual) => {
      const novo = new Set(atual);
      if (marcar) novo.add(id);
      else novo.delete(id);
      return novo;
    });
  }

  /** Abre a folha de confirmação. Havendo pagamentos de fatura, guarda (só em memória) as faturas
   *  como estão agora: a escrita confere-as antes de gravar, e a folha mostra o que cada pagamento
   *  deixa por pagar. Sem as faturas sincronizadas não abre. */
  function abrirConfirmacao() {
    if (linhas && linhas.some((l) => l.acao === "import" && l.destino === "pagamento_fatura")) {
      const conta = lerConta();
      if (conta === null) {
        mostrarToast(MSG_SEM_SINCRONIZAR);
        return;
      }
      const faturas = faturasDaConta(conta);
      vistas.current = vistasDasFaturas(linhas, faturas);
      setPrevisoes(previsaoDosPagamentos(linhas, faturas));
    } else {
      vistas.current = [];
      setPrevisoes([]);
    }
    setErroEnvio(null);
    setConfirmacaoAberta(true);
  }

  /** O botão do rodapé («Importar N»). Havendo linhas que se parecem com algo já registado, passam
   *  primeiro pela folha de duplicatas e só depois pela confirmação. Com o rascunho selado as
   *  duplicatas já foram vistas: vai direto à confirmação. */
  function pedirImportacao() {
    if (!linhas || enviando) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    // Com o servidor a ter recusado, repetir daqui só juntava outra cópia à quarentena: tenta-se de
    // novo pela Caixa de saída. Com pagamentos nunca se reenvia um rascunho selado.
    if (envio === "recusada" || incerta) {
      mostrarToast(envio === "recusada" ? MSG_ENVIO_RECUSADO : MSG_ENVIO_INCERTO);
      return;
    }
    const aImportar = linhas.filter((l) => l.acao === "import");
    if (aImportar.length === 0) {
      mostrarToast("Nenhuma linha marcada para importar.");
      return;
    }
    if (porCompletar > 0) {
      mostrarToast(`${porCompletar} linha(s) por completar.`);
      return;
    }
    const duvidosas = suspeitasDe(aImportar);
    if (!selado && duvidosas.length > 0) {
      // Cada vez começa sem nada marcado para apagar: apagar é sempre uma escolha feita ali.
      setMarcadasParaApagar(new Set());
      setSuspeitas(duvidosas);
      setFolhaDuplicatas(true);
      return;
    }
    abrirConfirmacao();
  }

  /** «Importar mesmo assim»: fecha a folha das duplicatas e, quando ela acaba de sair, abre a
   *  confirmação (nunca duas folhas ao mesmo tempo). */
  function importarMesmoAssim() {
    abrirConfirmacaoDepois.current = true;
    setFolhaDuplicatas(false);
  }

  function aoFicarFechadaDuplicatas() {
    if (!abrirConfirmacaoDepois.current) return;
    abrirConfirmacaoDepois.current = false;
    abrirConfirmacao();
  }

  /** A importação saiu: os pendentes que este rascunho tratou (importados ou desmarcados) saem, e
   *  os desmarcados voltam a entrar se a escolha foi guardá-los. Num erro nada disto corre. */
  function tratarPendentes(uidConta: string, ls: LinhaAnalisada[]) {
    const p = usePendentesImportacao.getState();
    p.tirar(uidConta, ls);
    if (desmarcados === "guardar") p.guardar(uidConta, desmarcadosParaGuardar(ls));
  }

  /** «Rever agora»: os pendentes voltam a ser analisados contra a conta de agora. */
  function reverPendentes() {
    analisarBrutas(
      pendentes.map(({ data, descricao, valor }) => ({ data, descricao, valor })),
      "pendentes",
      MSG_FALHA_CSV,
    );
  }

  async function descartarPendentes() {
    if (!uid) return;
    const n = pendentes.length;
    const pergunta = `Descartar ${n === 1 ? "o movimento" : `os ${n} movimentos`} por rever?`;
    if (!(await confirmarAcao(adaptarAoIdioma(pergunta), { verbo: "Descartar", perigo: true })))
      return;
    usePendentesImportacao.getState().descartarTodos(uid);
  }

  /** O botão final da confirmação: grava. Um só pedido por toque. */
  async function confirmar() {
    if (!uid || !linhas || emCurso.current) return;
    emCurso.current = true;
    setEnviando(true);
    setErroEnvio(null);
    try {
      const r = await confirmarImportacaoNativa(
        uid,
        linhas,
        existentesAApagar(linhas, marcadasParaApagar),
        mostrarToast,
        vistas.current,
      );
      if (r.estado === "pedido" || r.estado === "guardado") {
        tratarPendentes(uid, linhas);
        setConfirmacaoAberta(false);
        setMarcadasParaApagar(new Set());
      } else if (r.estado === "semResposta") {
        // Sem resposta do servidor: o botão fica desligado até a escrita terminar.
        setErroEnvio(r.erro);
        if (await r.fim) {
          tratarPendentes(uid, linhas);
          setConfirmacaoAberta(false);
          setMarcadasParaApagar(new Set());
          setErroEnvio(null);
        } else {
          setErroEnvio(MSG_ERRO_IMPORTAR);
        }
      } else {
        setErroEnvio(r.erro);
      }
    } finally {
      emCurso.current = false;
      setEnviando(false);
    }
  }

  // Recusada pelo servidor: nunca se mostra como importada, nem limpa sozinha, nem se desfaz.
  const aMostrarSucesso = importadoEm !== null && envio !== "recusada";
  const comPagamentos = Boolean(
    linhas?.some((l) => l.acao === "import" && l.destino === "pagamento_fatura"),
  );
  // Reaberto selado com pagamentos e os ids fora da conta: não sabemos se chegou. Nunca se reenvia.
  const incerta = selado && comPagamentos && !aMostrarSucesso && !enviando;
  // Desfazer: as condições da web (a importação é o último passo da pilha) e o envio à espera ou
  // chegado. Com pagamentos explica-se onde se desfaz; na quarentena não há nada a desfazer.
  const podeDesfazer =
    aMostrarSucesso &&
    !comPagamentos &&
    (envio === "espera" || envio === "chegou") &&
    importacaoNoTopoDaPilha(importadoEm, indiceAoImportar, pilha);

  async function desfazerImportacao() {
    if (!uid) return;
    const r = await desfazerImportacaoNativa(uid, historico.desfazer, comPagamentos);
    // Desfeita: as linhas voltam a ser editáveis, com as marcações de antes.
    if (r.estado === "feito") recomecarRevisao();
  }

  const aRever = linhas !== null && linhas.length > 0 && !aMostrarSucesso;
  // O rodapé flutua por cima do conteúdo, acima da barra de abas.
  const baseRodape = Math.max(espaco.medio, recuo - espaco.margem + espaco.medio);

  return (
    <View style={{ flex: 1 }}>
      <Pagina
        titulo="Importar extrato"
        tituloVisivel
        style={{ paddingBottom: aRever ? recuo + alturaRodape + espaco.margem : recuo }}
      >
        {algumErro && <AvisoDados mensagem={MSG_DOMINIO_COM_ERRO} />}
        {linhas === null ? (
          <>
            <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                Ficheiro CSV, TXT, OFX ou PDF do banco, com data, descrição e valor, ou um ficheiro
                de carregamentos.
              </Texto>
              <Botao
                variante="primario"
                tamanho="grande"
                carregando={lendo && !pdf}
                desativado={pdf !== null}
                aoTocar={() => void escolherFicheiro()}
              >
                Escolher ficheiro
              </Botao>
            </View>

            {pendentes.length > 0 && pdf === null ? (
              <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
                <Texto
                  accessibilityRole="header"
                  style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
                >
                  Para rever depois
                </Texto>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  {`${plural(pendentes.length, "movimento", "movimentos")} de importações anteriores`}
                </Texto>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
                  <Botao
                    variante="secundario"
                    tamanho="normal"
                    desativado={lendo}
                    aoTocar={reverPendentes}
                  >
                    Rever agora
                  </Botao>
                  <Botao
                    variante="perigo"
                    tamanho="normal"
                    desativado={lendo}
                    aoTocar={() => void descartarPendentes()}
                  >
                    Descartar
                  </Botao>
                </View>
              </View>
            ) : null}

            {pdf !== null ? (
              <View
                accessibilityRole="progressbar"
                accessibilityValue={
                  pdf.total ? { min: 0, max: pdf.total, now: pdf.pagina ?? 0 } : undefined
                }
                style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.bloco }}>
                  <ActivityIndicator color={tema.destaque} />
                  <Texto
                    style={{ flex: 1, color: tema.texto, fontSize: letra.corpo }}
                    accessibilityLiveRegion="polite"
                  >
                    {pdf.pagina && pdf.total
                      ? `A ler o PDF · página ${pdf.pagina} de ${pdf.total}`
                      : "A ler o PDF…"}
                  </Texto>
                </View>
                <Botao variante="neutro" tamanho="normal" aoTocar={leitor.cancelar}>
                  Cancelar
                </Botao>
              </View>
            ) : (
              <View style={{ gap: espaco.bloco }}>
                <CabecalhoSecao titulo="Colar extrato" />
                <TextInput
                  accessibilityLabel={adaptarAoIdioma("Texto do extrato")}
                  value={texto}
                  onChangeText={setTexto}
                  multiline
                  editable={!lendo}
                  autoCorrect={false}
                  autoCapitalize="none"
                  placeholder={"Data;Descrição;Valor\n10/07/2026;Mercado Continente;-45,90"}
                  placeholderTextColor={tema.textoSuave}
                  textAlignVertical="top"
                  style={{
                    minHeight: altura.areaTexto,
                    maxHeight: altura.areaTextoMax,
                    borderWidth: 1,
                    borderRadius: raio.pequeno,
                    padding: espaco.bloco,
                    fontSize: letra.corpo,
                    backgroundColor: tema.superficie2,
                    color: tema.texto,
                    borderColor: tema.contorno,
                  }}
                />
                <Botao
                  variante="secundario"
                  tamanho="normal"
                  desativado={!texto.trim() || lendo}
                  aoTocar={analisarTexto}
                >
                  Analisar
                </Botao>
              </View>
            )}
          </>
        ) : linhas.length === 0 ? (
          <EstadoVazio Icone={FileText} mensagem={MSG_NENHUMA_LINHA} />
        ) : aMostrarSucesso ? (
          // Não é um toast: fica no lugar da lista até limpar sozinho.
          <View
            accessibilityRole="summary"
            style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
              <CircleCheck size={icones.grande} color={tema.verde} />
              <Texto
                accessibilityRole="header"
                style={{
                  flex: 1,
                  color: tema.texto,
                  fontSize: letra.cabecalho,
                  fontWeight: peso.medio,
                }}
              >
                {plural(
                  totalImportado ?? totalImportar,
                  "lançamento importado",
                  "lançamentos importados",
                )}
              </Texto>
            </View>
            {envio === "espera" ? (
              <Texto
                accessibilityLiveRegion="polite"
                style={{ color: tema.textoSuave, fontSize: letra.corpo }}
              >
                {MSG_ENVIO_NA_FILA}
              </Texto>
            ) : null}
            {comPagamentos ? (
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                {MSG_DESFAZER_COM_PAGAMENTOS}
              </Texto>
            ) : null}
            {podeDesfazer ? (
              <View style={{ alignItems: "flex-start" }}>
                <Botao
                  variante="secundario"
                  tamanho="normal"
                  desativado={historico.ocupado}
                  carregando={historico.ocupado}
                  aoTocar={() => void desfazerImportacao()}
                >
                  Desfazer importação
                </Botao>
              </View>
            ) : null}
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              A lista limpa-se sozinha daqui a uns minutos.
            </Texto>
            <View style={{ alignItems: "flex-start" }}>
              <Botao
                variante="fantasma"
                tamanho="pequeno"
                aoTocar={() => {
                  setLinhas(null);
                  setTexto("");
                  setImportadoEm(null);
                  recomecarRevisao();
                }}
              >
                Limpar agora
              </Botao>
            </View>
          </View>
        ) : (
          <>
            <CabecalhoSecao titulo={plural(linhas.length, "linha analisada", "linhas analisadas")}>
              <Botao variante="fantasma" tamanho="pequeno" aoTocar={() => void limpar()}>
                Limpar
              </Botao>
            </CabecalhoSecao>
            {envio === "recusada" ? (
              <Texto
                accessibilityRole="alert"
                style={{ color: tema.amarelo, fontSize: letra.corpo }}
              >
                {MSG_ENVIO_RECUSADO}
              </Texto>
            ) : incerta ? (
              <Texto
                accessibilityRole="alert"
                style={{ color: tema.amarelo, fontSize: letra.corpo }}
              >
                {MSG_ENVIO_INCERTO}
              </Texto>
            ) : selado ? (
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                Esta importação já foi pedida: as linhas só se leem. Toque em Importar para a enviar
                de novo; o resultado é o mesmo.
              </Texto>
            ) : null}
            <FiltrosDoExtrato
              contagem={contagem ?? { atencao: 0, duplicata: 0, novo: 0, pronto: 0 }}
              filtro={filtro}
              aoMudar={mudarFiltro}
            />
            {selado ? null : (
              <AcoesEmMassa
                cfg={cfg}
                contaEmMassa={contaEmMassa}
                aoAceitarAutoClassificadas={aceitarAutoClassificadas}
                aoMarcarTodas={marcarTodas}
                aoMarcarContaParaTodas={marcarContaParaTodas}
              />
            )}
            <ListaDoExtrato
              linhas={linhas}
              filtro={filtro}
              statusDe={statusDe}
              moeda={moeda}
              temContas={temContas}
              discreto={cfg.modoDiscreto}
              somenteLeitura={selado}
              aoMarcar={(id, marcar) => mudarLinha(id, { acao: marcar ? "import" : "skip" })}
              aoAbrir={abrirLinha}
            />
          </>
        )}
        {leitor.vista}
      </Pagina>
      {aRever && linhas ? (
        <>
          <RodapeImportacao
            totalImportar={totalImportar}
            deFora={linhas.length - totalImportar}
            porCompletar={porCompletar}
            enviando={enviando}
            bloqueada={envio === "recusada" || incerta}
            base={baseRodape}
            aoImportar={pedirImportacao}
            aoMedir={setAlturaRodape}
          />
          <FolhaLinhaImportacao
            aberta={folhaLinha}
            linha={linhas.find((l) => l.id === linhaAberta)}
            cfg={cfg}
            cargasVeiculo={cargasVeiculo}
            opcoes={opcoes}
            discreto={cfg.modoDiscreto}
            aoMudar={mudarLinha}
            aoFechar={fecharFolhaLinha}
          />
          <FolhaDuplicatas
            aberta={folhaDuplicatas}
            suspeitas={suspeitas}
            marcadasParaApagar={marcadasParaApagar}
            moeda={moeda}
            discreto={cfg.modoDiscreto}
            despesas={despesas}
            receitas={receitas}
            enviando={enviando}
            aoFechar={() => setFolhaDuplicatas(false)}
            aoFicarFechada={aoFicarFechadaDuplicatas}
            aoMarcarParaApagar={marcarParaApagar}
            aoImportarMesmoAssim={importarMesmoAssim}
          />
          <FolhaConfirmacaoImportacao
            aberta={confirmacaoAberta}
            linhas={linhas}
            existentesAApagar={
              selado ? (apagarDaConfirmacao ?? []) : existentesAApagar(linhas, marcadasParaApagar)
            }
            dominioComErro={algumErro}
            pagamentos={previsoes}
            cfg={cfg}
            discreto={cfg.modoDiscreto}
            enviando={enviando}
            erro={erroEnvio}
            desmarcados={desmarcados}
            aoEscolherDesmarcados={setDesmarcados}
            aoFechar={() => setConfirmacaoAberta(false)}
            aoImportar={() => void confirmar()}
          />
        </>
      ) : null}
    </View>
  );
}
