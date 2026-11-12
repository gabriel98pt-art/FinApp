// Importar extrato (P6a, SÓ LEITURA): escolher um ficheiro CSV ou TXT, ou colar o texto, analisá-lo
// e ver as linhas com a sugestão e o estado. Nada se grava na conta: editar linhas, tratar
// duplicatas e confirmar são da P6c, e o PDF da P6b. O rascunho (texto e linhas analisadas) é o
// `useImportacaoStore`, o mesmo da web: sobrevive a sair do ecrã e esvazia-se ao trocar de conta.
// Nunca se regista o conteúdo do extrato (nem o nome do ficheiro): só o tipo do erro.
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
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
import { alvo, altura, espaco, letra, peso, raio, useTema } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import { detalheDaLinha, ROTULO_ESTADO, sugestaoDaLinha } from "./textosImportacao";

export const MSG_PDF_EM_BREVE = "A leitura de PDF chega numa próxima versão.";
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

export default function EcraImportar({ recuo = 0 }: { recuo?: number }) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const texto = useImportacaoStore((s) => s.texto);
  const setTexto = useImportacaoStore((s) => s.setTexto);
  const linhas = useImportacaoStore((s) => s.linhas);
  const setLinhas = useImportacaoStore((s) => s.setLinhas);
  const resetar = useImportacaoStore((s) => s.resetar);
  const [lendo, setLendo] = useState(false);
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

  /** Lê o texto como CSV e analisa-o contra a conta de agora (a dos espelhos já carregados). */
  function analisar(conteudo: string) {
    const dominios = [
      useCfgStore.getState().carregado,
      useReceitasStore.getState().carregado,
      useDespesasStore.getState().carregado,
      useParcelasStore.getState().carregado,
      useVeiculoStore.getState().carregado,
      useTransferenciasStore.getState().carregado,
      useDespesasFixasStore.getState().carregado,
    ];
    // Sem os lançamentos da conta tudo pareceria novo e as duplicatas passavam em claro.
    if (dominios.some((c) => !c)) {
      mostrarToast(MSG_A_CARREGAR);
      return;
    }
    // Ler e analisar juntos: um dado estranho não pode deixar uma exceção solta num botão.
    let r: ResultadoAnalise;
    try {
      const brutas: LinhaExtrato[] = parseExtratoCsv(conteudo);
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
      falhar("ler", e);
      mostrarToast(MSG_FALHA_CSV);
      return;
    }
    if (!r.ok) {
      mostrarToast(r.erro);
      return;
    }
    setLinhas(r.linhas);
    setPaginas(1);
  }

  async function escolherFicheiro() {
    if (lendo) return;
    setLendo(true);
    try {
      const r = await getDocumentAsync({
        type: ["text/csv", "text/plain", "text/comma-separated-values", "application/pdf"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (r.canceled || r.assets.length === 0) return;
      const leitura = await lerFicheiroEscolhido(r.assets[0]);
      if (leitura.tipo === "erro") mostrarToast(leitura.erro);
      else if (leitura.tipo === "pdf") mostrarToast(MSG_PDF_EM_BREVE);
      else analisar(leitura.texto);
    } catch (e) {
      falhar("ficheiro", e);
      mostrarToast(MSG_FALHA_CSV);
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
              Ficheiro CSV ou TXT do banco, com colunas de data, descrição e valor.
            </Text>
            <Botao
              variante="primario"
              tamanho="grande"
              carregando={lendo}
              aoTocar={() => void escolherFicheiro()}
            >
              Escolher ficheiro
            </Botao>
          </View>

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
    </Pagina>
  );
}
