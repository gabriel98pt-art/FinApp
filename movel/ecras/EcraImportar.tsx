// Importar extrato (P6a e P6b, SÓ LEITURA): escolher um ficheiro CSV, TXT ou PDF, ou colar o texto,
// analisá-lo e ver as linhas com a sugestão e o estado. Nada se grava na conta: editar linhas,
// tratar duplicatas e confirmar são da P6c. O PDF lê-se numa WebView escondida (`pdf/`) e passa
// por `linhasDoPdf`, a mesma função da web. O rascunho (texto e linhas analisadas) é o
// `useImportacaoStore`, o mesmo da web: sobrevive a sair do ecrã e esvazia-se ao trocar de conta.
// Nunca se regista o conteúdo do extrato (nem o nome do ficheiro): só o tipo do erro.
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import { FileText } from "lucide-react-native";
import { getDocumentAsync } from "expo-document-picker";
import {
  plural,
  SEGMENTOS,
  contarStatus,
  statusDaLinha,
} from "@partilhado/pages/importar/agrupamento";
import { registrarErro } from "@partilhado/services/erroService";
import { localAtual } from "@partilhado/services/localAtual";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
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
import type { Currency, LinhaAnalisada, LinhaExtrato } from "@partilhado/types";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import {
  analisarExtrato,
  MSG_NENHUMA_LINHA,
  type ResultadoAnalise,
} from "@partilhado/utils/importacao/analisarExtrato";
import { linhasDoPdf } from "@partilhado/utils/importacao/extrairExtratoPdf";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import { parseExtratoCsv } from "@partilhado/utils/importacao/importacaoParser";
import { estiloVidro, numeros } from "../componentes/base";
import AvisoDados from "../componentes/AvisoDados";
import Botao from "../componentes/Botao";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import EstadoVazio from "../componentes/EstadoVazio";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import { ITENS_POR_PAGINA, itensVisiveis } from "../componentes/ListaLancamentos";
import Pagina from "../componentes/Pagina";
import { lerFicheiroEscolhido } from "../importacao/lerFicheiro";
import { ErroLeitorPdf } from "../pdf/erroLeitor";
import { useLeitorPdf, type ProgressoPdf } from "../pdf/useLeitorPdf";
import { alvo, altura, espaco, letra, peso, raio, useTema } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import {
  detalheDaLinha,
  MSG_FALHA_PDF,
  mensagemDeErroPdf,
  ROTULO_ESTADO,
  sugestaoDaLinha,
} from "./textosImportacao";

export const MSG_FALHA_CSV = "Não foi possível ler este ficheiro CSV.";
export const MSG_A_CARREGAR =
  "Os dados da conta ainda estão a carregar. Tente de novo daqui a pouco.";
export const MSG_DOMINIO_COM_ERRO =
  "Alguns dados da conta não carregaram. As duplicatas podem estar incompletas.";
export const MSG_TEXTO_GRANDE = `O texto é grande demais (máximo ${LIMITES_IMPORTACAO.bytesTexto / (1024 * 1024)} MB).`;

const dataCurta = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

function LinhaDoExtrato({
  l,
  moeda,
  temContas,
  primeira,
  discreto,
}: {
  l: LinhaAnalisada;
  moeda: Currency;
  temContas: boolean;
  primeira: boolean;
  discreto: boolean;
}) {
  const tema = useTema();
  const estado = statusDaLinha(l, temContas);
  const detalhe = detalheDaLinha(l, temContas);
  const sugestao = sugestaoDaLinha(l);
  // Modo discreto: o valor não se vê nem se lê (decisão a favor da privacidade no iPhone; a web
  // não mascara esta lista).
  const valor = discreto ? VALOR_DISCRETO : formatMoney(l.valor, moeda);
  const entrada = l.valor > 0;
  return (
    <View
      accessible
      accessibilityLabel={`${l.descricao}, ${dataCurta(l.data)}, ${discreto ? "valor oculto" : valor}, ${sugestao}, ${ROTULO_ESTADO[estado]}${detalhe ? `, ${detalhe}` : ""}`}
      style={{
        minHeight: alvo + 10,
        paddingVertical: espaco.medio,
        gap: 2,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.bloco }}>
        <Text
          numberOfLines={2}
          style={{ flex: 1, color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}
        >
          {l.descricao || "Sem descrição"}
        </Text>
        <Text
          style={{
            color: entrada ? tema.verde : tema.texto,
            fontSize: letra.titulo,
            fontWeight: peso.medio,
            ...numeros,
          }}
        >
          {entrada ? "+" : ""}
          {valor}
        </Text>
      </View>
      <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
        {`${dataCurta(l.data)} · ${sugestao}`}
      </Text>
      <Text
        style={{
          color: estado === "atencao" ? tema.amarelo : tema.textoSuave,
          fontSize: letra.rotulo,
        }}
      >
        {detalhe ? `${ROTULO_ESTADO[estado]} · ${detalhe}` : ROTULO_ESTADO[estado]}
      </Text>
    </View>
  );
}

/** O tipo que o sistema diz ou a extensão (só para escolher a frase de erro; a leitura confere
 *  os primeiros bytes). */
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
  const [lendo, setLendo] = useState(false);
  /** A leitura do PDF em curso (`null`: nenhuma). Sem página: ainda a arrancar. */
  const [pdf, setPdf] = useState<Partial<ProgressoPdf> | null>(null);
  const leitor = useLeitorPdf();
  const [paginas, setPaginas] = useState(1);
  const temContas = cfg.contasCartoes.length > 0;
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

  /** Só o tipo do erro vai para `erros_app`: a mensagem do sistema pode trazer o nome do ficheiro. */
  const falhar = (etapa: string, e: unknown) => {
    if (!uid) return;
    void registrarErro(uid, {
      mensagem: `Importação (${etapa}): ${e instanceof Error ? e.name : typeof e}`,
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

  /** Analisa as linhas cruas (de um CSV ou de um PDF) contra a conta de agora (a dos espelhos já
   *  carregados) e põe o resultado no rascunho. Um dado estranho não pode deixar uma exceção solta. */
  function analisarBrutas(brutas: LinhaExtrato[], etapa: string, mensagemDeFalha: string) {
    if (!contaPronta()) return;
    let r: ResultadoAnalise;
    try {
      const veiculo = useVeiculoStore.getState().dados;
      r = analisarExtrato(brutas, {
        cfg: useCfgStore.getState().cfg,
        receitas: useReceitasStore.getState().itens,
        despesas: useDespesasStore.getState().itens,
        parcelas: useParcelasStore.getState().itens,
        cargas: veiculo.cargas,
        despesasVeiculo: veiculo.despesas,
        transferencias: useTransferenciasStore.getState().itens,
        despesasFixas: useDespesasFixasStore.getState().itens,
      });
    } catch (e) {
      falhar(etapa, e);
      mostrarToast(mensagemDeFalha);
      return;
    }
    if (!r.ok) {
      mostrarToast(r.erro);
      return;
    }
    setLinhas(r.linhas);
    setPaginas(1);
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

  /** Lê o PDF na WebView e analisa as linhas que o banco dá (`linhasDoPdf` é a mesma da web). Só
   *  para o nome do erro vai para `erros_app`: nunca o texto do PDF nem o nome do ficheiro. */
  async function lerPdf(base64: string) {
    // Antes de gastar a leitura: sem a conta carregada a análise recusava-se de qualquer forma.
    if (!contaPronta()) return;
    setPdf({});
    try {
      const paginasLidas = await leitor.ler(base64, setPdf);
      analisarBrutas(linhasDoPdf(paginasLidas), "pdf", MSG_FALHA_PDF);
    } catch (e) {
      // Cancelar (ou sair do ecrã) não é uma falha: não se avisa nem se regista.
      if (e instanceof ErroLeitorPdf && e.codigo === "cancelado") return;
      falhar("pdf", e);
      mostrarToast(e instanceof ErroLeitorPdf ? mensagemDeErroPdf(e.codigo) : MSG_FALHA_PDF);
    } finally {
      setPdf(null);
    }
  }

  async function escolherFicheiro() {
    if (lendo) return;
    // Antes do seletor: sem a conta carregada nada se analisa, e não se lê até 13 MB à toa.
    if (!contaPronta()) return;
    setLendo(true);
    let ePdf = false;
    try {
      const r = await getDocumentAsync({
        type: ["text/csv", "text/plain", "text/comma-separated-values", "application/pdf"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (r.canceled || r.assets.length === 0) return;
      const escolhido = r.assets[0];
      ePdf = parecePdf(escolhido);
      const leitura = await lerFicheiroEscolhido(escolhido);
      if (leitura.tipo === "erro") mostrarToast(leitura.erro);
      else if (leitura.tipo === "pdf") await lerPdf(leitura.base64);
      else analisar(leitura.texto);
    } catch (e) {
      falhar("ficheiro", e);
      mostrarToast(ePdf ? MSG_FALHA_PDF : MSG_FALHA_CSV);
    } finally {
      setLendo(false);
    }
  }

  function analisarTexto() {
    if (texto.length > LIMITES_IMPORTACAO.bytesTexto) {
      mostrarToast(MSG_TEXTO_GRANDE);
      return;
    }
    analisar(texto);
  }

  async function limpar() {
    if (!(await confirmarAcao("Limpar o rascunho da importação e recomeçar?", { verbo: "Limpar" })))
      return;
    resetar();
    setPaginas(1);
  }

  // Sair do ecrã cancela a leitura do PDF (a aba continua montada por baixo).
  const cancelarLeitura = leitor.cancelar;
  useEffect(() => {
    if (!ativo) cancelarLeitura();
  }, [ativo, cancelarLeitura]);

  const contagem = linhas ? contarStatus(linhas, temContas) : null;
  const visiveis = linhas ? itensVisiveis(linhas, paginas) : [];
  const moeda = cfg.currency;

  return (
    <Pagina titulo="Importar extrato" style={{ paddingBottom: recuo }}>
      {algumErro && <AvisoDados mensagem={MSG_DOMINIO_COM_ERRO} />}
      {linhas === null ? (
        <>
          <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
            <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              Ficheiro CSV, TXT ou PDF do banco, com data, descrição e valor.
            </Text>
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
                <Text
                  style={{ flex: 1, color: tema.texto, fontSize: letra.corpo }}
                  accessibilityLiveRegion="polite"
                >
                  {pdf.pagina && pdf.total
                    ? `A ler o PDF · página ${pdf.pagina} de ${pdf.total}`
                    : "A ler o PDF…"}
                </Text>
              </View>
              <Botao variante="neutro" tamanho="normal" aoTocar={leitor.cancelar}>
                Cancelar
              </Botao>
            </View>
          ) : (
            <View style={{ gap: espaco.bloco }}>
              <CabecalhoSecao titulo="Colar extrato" />
              <TextInput
                accessibilityLabel="Texto do extrato"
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
      ) : (
        <>
          <CabecalhoSecao titulo={plural(linhas.length, "linha analisada", "linhas analisadas")}>
            <Botao variante="fantasma" tamanho="pequeno" aoTocar={() => void limpar()}>
              Limpar
            </Botao>
          </CabecalhoSecao>
          <View
            accessibilityRole="summary"
            style={{ flexDirection: "row", flexWrap: "wrap", columnGap: espaco.bloco, rowGap: 4 }}
          >
            {SEGMENTOS.map((g) => (
              <Text
                key={g.id}
                style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}
              >
                {`${contagem?.[g.id] ?? 0} ${g.rotulo(contagem?.[g.id] ?? 0)}`}
              </Text>
            ))}
          </View>
          <View
            style={[estiloVidro(tema), { paddingHorizontal: espaco.lista, paddingVertical: 2 }]}
          >
            {visiveis.map((l, i) => (
              <LinhaDoExtrato
                key={l.id}
                l={l}
                moeda={moeda}
                temContas={temContas}
                primeira={i === 0}
                discreto={cfg.modoDiscreto}
              />
            ))}
          </View>
          {linhas.length > visiveis.length && (
            <Botao
              variante="neutro"
              tamanho="normal"
              aoTocar={() => setPaginas((p) => p + 1)}
              accessibilityLabel={`Ver mais, mais ${Math.min(ITENS_POR_PAGINA, linhas.length - visiveis.length)} linhas`}
            >
              Ver mais
            </Botao>
          )}
        </>
      )}
      {leitor.vista}
    </Pagina>
  );
}
