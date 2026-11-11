import { useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";
import { CloudUpload } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import {
  ATALHOS_PARCELAS,
  debitoDiretoSugerido,
  OUTROS_NUMEROS_DE_PARCELAS,
} from "@partilhado/utils/cartoes-e-parcelas/montarParcelada";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { candidatasDeReembolso } from "@partilhado/utils/lancamentos/reembolsos";
import {
  atualizarLancamento,
  MSG_SEM_SESSAO,
  registarLancamento,
  registarParcelada,
  trocarLadoLancamento,
  type ResultadoRegisto,
} from "../registo/registarLancamento";
import { alvo, espaco, letra, raio, useTema } from "../tema";
import Botao from "./Botao";
import BottomSheet from "./BottomSheet";
import CampoValorDestaque from "./CampoValorDestaque";
import Segmentado from "./Segmentado";
import Seletor from "./Seletor";
import SeletorCategoria from "./SeletorCategoria";
import SeletorData from "./SeletorData";

/** Exportado para o teste. */
export { MSG_SEM_SESSAO };
export const MSG_JA_NAO_EXISTE = "Este lançamento já não existe.";

export type TipoRegisto = "despesa" | "receita";

const LADOS = [
  { valor: "despesa", rotulo: "Despesa" },
  { valor: "receita", rotulo: "Receita" },
] as const;
const NATUREZAS = [
  { valor: "gasto", rotulo: "Gasto" },
  { valor: "reembolso", rotulo: "Reembolso" },
] as const;

const PAGAMENTOS = [
  { valor: "vista", rotulo: "À vista" },
  { valor: "parcelada", rotulo: "Parcelada" },
] as const;
const MODOS_VALOR = [
  { valor: "total", rotulo: "Sei o valor total" },
  { valor: "parcela", rotulo: "Sei o valor da parcela" },
] as const;
const DEBITO = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "nao", rotulo: "Não" },
] as const;
const BOTOES_PARCELAS = ATALHOS_PARCELAS.map((n) => ({ valor: String(n), rotulo: `${n}x` }));
const rotuloParcelas = (n: string) => `${n}x`;

const TITULOS: Record<TipoRegisto, string> = {
  despesa: "Nova despesa",
  receita: "Nova receita",
};

/** Folha do registo rápido (porte do caso simples de `src/layout/RegistroRapido.tsx`): despesa ou
 *  receita com valor, descrição, data, categoria (ou fonte) e conta. Reembolso e compra parcelada
 *  (P4d e P4e) vêm abaixo; o veículo é de uma fase seguinte. Grava UM registo por `registarLancamento`.
 *
 *  Com `editandoId` é a edição desse registo (P4b): os campos arrancam com o que está guardado, o
 *  botão diz «Guardar alterações» e grava o registo inteiro no mesmo caminho
 *  (`atualizarLancamento`; os campos que o formulário não mostra mantêm-se). O registo é lido da
 *  conta no momento de gravar: se entretanto desapareceu, diz-se e não se cria outro. O lado
 *  (receita/despesa) troca-se aqui, num só pacote (`trocarLadoLancamento`, P4d). Apagar é das
 *  linhas das listas (`acoesLancamento`).
 *
 *  Reembolso (P4d, só despesa): «Gasto» ou «Reembolso» e, no reembolso, a despesa de origem
 *  (opcional, dos 30 dias anteriores à data). Grava o valor negativo com `origem: "reemb"`.
 *
 *  Compra parcelada (P4e, só despesa nova e fora do reembolso): «À vista» ou «Parcelada». Ao
 *  escolher «Parcelada» o mesmo campo de valor passa a pedir o total (ou o valor da parcela) e
 *  abre-se o bloco das prestações aqui mesmo, na folha (a web usa uma segunda folha por cima desta;
 *  aqui seria uma terceira, com o calendário e o seletor, e a folha já rola). Grava UMA parcela
 *  (`registarParcelada`), não despesas.
 *
 *  - Erro de validação ou de gravação dentro do limite: a folha fica aberta com os dados e diz
 *    porquê (`mensagemDeErroDados`).
 *  - Sem rede: passados 2 s (`gravarComLimite`) o registo já está guardado no telemóvel; a folha
 *    deixa de estar presa e mostra isso, com «Concluir».
 *  O formulário recomeça de novo cada vez que a folha abre. */
export default function RegistoRapido({
  aberta,
  tipo,
  editandoId = null,
  aoFechar,
}: {
  aberta: boolean;
  tipo: TipoRegisto;
  /** O registo a editar; sem ele a folha cria um novo. */
  editandoId?: Id | null;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const estiloCampo = {
    minHeight: alvo,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: espaco.bloco,
    fontSize: letra.titulo,
    backgroundColor: tema.superficie2,
    color: tema.texto,
    borderColor: tema.contorno,
  } as const;
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const despesas = useDespesasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  // O que a folha é, fixado ao abrir: fechar muda as props (o menu volta ao «+», o `uiStore` limpa
  // o id) e o título não pode saltar durante a animação de saída.
  const [tipoAtual, setTipoAtual] = useState<TipoRegisto>(tipo);
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(editandoId);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState<Cents | null>(null);
  const [data, setData] = useState<IsoDate>(hojeIso());
  const [etiqueta, setEtiqueta] = useState("");
  const [conta, setConta] = useState("");
  const [reembolso, setReembolso] = useState(false);
  const [reembolsoDe, setReembolsoDe] = useState("");
  // Compra parcelada (P4e); recomeça em «À vista» de cada vez que a folha abre.
  const [parcelada, setParcelada] = useState(false);
  const [numParcelas, setNumParcelas] = useState(3);
  const [modoValor, setModoValor] = useState<"total" | "parcela">("total");
  const [diaVencimento, setDiaVencimento] = useState("");
  // Débito direto: o cartão sugere (crédito liga) até a pessoa escolher; `null` = ainda não mexeu.
  const [debitoEscolhido, setDebitoEscolhido] = useState<boolean | null>(null);
  const [intermediador, setIntermediador] = useState("");
  // O lado escolhido à mão numa edição, quando difere do que o registo é. Fica à parte de
  // `tipoAtual` porque é este que diz em que coleção o registo existe.
  const [ladoTrocado, setLadoTrocado] = useState<TipoRegisto | null>(null);
  // Como estava ao abrir, para saber se há alterações por perder.
  const [inicial, setInicial] = useState({
    descricao: "",
    valor: null as Cents | null,
    data: hojeIso(),
    etiqueta: "",
    conta: "",
    reembolso: false,
    reembolsoDe: "",
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração: um aviso que chega depois de a folha fechar (e talvez reabrir)
  // não pode fechar nem pintar a seguinte. As refs espelham o estado para os avisos tardios, que
  // leem o valor de agora e não o do render em que nasceram.
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);
  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  // Recomeça ao abrir ("ajustar estado durante o render", sem effect; como a folha da web).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setGeracao((g) => g + 1);
      setTipoAtual(tipo);
      setEditandoAtual(editandoId);
      const doRegisto =
        editandoId === null
          ? undefined
          : (tipo === "receita" ? receitas : despesas).find((i) => i.id === editandoId);
      // Um reembolso está guardado negativo; o campo mostra-o positivo, como o pediu ao criá-lo.
      const eraReembolso = doRegisto?.origem === "reemb";
      const campos = doRegisto
        ? {
            descricao: doRegisto.descricao,
            valor: (eraReembolso ? Math.abs(doRegisto.valor) : doRegisto.valor) as Cents | null,
            data: doRegisto.data,
            etiqueta: "fonte" in doRegisto ? doRegisto.fonte : doRegisto.categoria,
            conta: ("fonte" in doRegisto ? doRegisto.conta : doRegisto.contaCartao) ?? "",
            reembolso: eraReembolso,
            reembolsoDe: ("reembolsoDeId" in doRegisto && doRegisto.reembolsoDeId) || "",
          }
        : {
            descricao: "",
            valor: null,
            data: hojeIso(),
            etiqueta: "",
            conta: "",
            reembolso: false,
            reembolsoDe: "",
          };
      setInicial(campos);
      setDescricao(campos.descricao);
      setValor(campos.valor);
      setData(campos.data);
      setEtiqueta(campos.etiqueta);
      setConta(campos.conta);
      setReembolso(campos.reembolso);
      setReembolsoDe(campos.reembolsoDe);
      setLadoTrocado(null);
      setParcelada(false);
      setNumParcelas(3);
      setModoValor("total");
      setDiaVencimento("");
      setDebitoEscolhido(null);
      setIntermediador("");
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  // O lado que o formulário mostra e vai gravar; o `tipoAtual` é o do registo guardado.
  const lado = ladoTrocado ?? tipoAtual;
  const ehReceita = lado === "receita";
  const opcoes = ehReceita ? cfg.fontesReceita : cfg.categoriasDespesa;
  const editando =
    editandoAtual === null
      ? undefined
      : (tipoAtual === "receita" ? receitas : despesas).find((i) => i.id === editandoAtual);
  const emEdicao = editandoAtual !== null;
  const sujo =
    descricao !== inicial.descricao ||
    valor !== inicial.valor ||
    data !== inicial.data ||
    etiqueta !== inicial.etiqueta ||
    conta !== inicial.conta ||
    reembolso !== inicial.reembolso ||
    reembolsoDe !== inicial.reembolsoDe ||
    parcelada ||
    lado !== tipoAtual;
  const reembolsoAtivo = lado === "despesa" && reembolso;
  // Um reembolso não se parcela (dinheiro que volta), e uma edição não cria parcelas.
  const podeParcelar = !emEdicao && lado === "despesa" && !reembolso;
  const parceladaAtiva = podeParcelar && parcelada;
  const debitoDireto = debitoEscolhido ?? debitoDiretoSugerido(conta, cfg.tipoCartao);
  // As despesas que podem ter gerado este reembolso. Na edição o próprio registo fica de fora (a
  // web deixa-o aparecer como candidato a reembolsar-se a si mesmo).
  const candidatas = useMemo(
    () =>
      reembolsoAtivo
        ? candidatasDeReembolso(despesas, data, etiqueta).filter((d) => d.id !== editandoAtual)
        : [],
    [reembolsoAtivo, despesas, data, etiqueta, editandoAtual],
  );

  async function registar() {
    // Um segundo toque enquanto o primeiro corre não pode criar outro registo.
    if (emCurso.current) return;
    if (!uid) {
      // Sem sessão não há conta onde gravar nem onde registar o erro (`erros_app` é da conta):
      // diz-se à pessoa, para o toque nunca parecer ignorado.
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    setErro(null);
    const avisar = (mensagem: string) => {
      if (geracaoAtual.current === minha && mensagem === MSG_PENDENTE) {
        setGuardadoNoTelemovel(true);
        return;
      }
      mostrarToast(mensagem);
      if (geracaoAtual.current === minha) aoFechar();
    };
    const entrada = {
      tipo: lado,
      descricao,
      valor,
      data,
      etiqueta,
      conta,
      opcoes,
      contasCartoes: cfg.contasCartoes,
      reembolso: reembolsoAtivo,
      reembolsoDeId: reembolsoAtivo ? reembolsoDe : undefined,
    };
    let resultado: ResultadoRegisto;
    if (parceladaAtiva) {
      resultado = await registarParcelada(
        uid,
        {
          descricao,
          valor,
          data,
          etiqueta,
          conta,
          opcoes,
          contasCartoes: cfg.contasCartoes,
          numParcelas,
          modo: modoValor,
          diaVencimento,
          debitoDireto,
          intermediador,
        },
        avisar,
      );
    } else if (!emEdicao) resultado = await registarLancamento(uid, entrada, avisar);
    // Apagado entretanto (por exemplo noutro aparelho): gravar criaria o registo outra vez.
    else if (!editando) resultado = { estado: "invalido", erro: MSG_JA_NAO_EXISTE };
    else if (lado !== tipoAtual) {
      resultado = await trocarLadoLancamento(uid, editando, entrada, despesas, avisar);
    } else resultado = await atualizarLancamento(uid, editando, entrada, avisar);
    if (geracaoAtual.current !== minha) return;
    // Pedido ou guardado: a folha fecha ou muda de ecrã, por isso fica «a gravar» até reabrir e um
    // toque a mais não cria outro registo. Só uma recusa deixa corrigir e repetir.
    if (resultado.estado === "invalido" || resultado.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(resultado.erro);
    } else if (resultado.estado === "guardado") {
      setGuardadoNoTelemovel(true);
    }
  }

  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={emEdicao ? "Editar lançamento" : TITULOS[tipoAtual]}
      // `grande`: com a troca de lado, o «Gasto ou Reembolso» e a despesa de origem o formulário já
      // não cabe em altura de conteúdo; a folha grande rola e o teclado não esconde campos.
      tamanho="grande"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
    >
      {guardadoNoTelemovel ? (
        <View style={{ gap: espaco.margem, paddingVertical: espaco.secao, alignItems: "center" }}>
          <CloudUpload size={32} color={tema.destaqueTexto} />
          <Text
            accessibilityRole="alert"
            style={{
              color: tema.texto,
              fontSize: letra.titulo,
              fontWeight: "600",
              textAlign: "center",
            }}
          >
            {MSG_PENDENTE}
          </Text>
          <View style={{ alignSelf: "stretch" }}>
            <Botao variante="primario" tamanho="grande" aoTocar={aoFechar}>
              Concluir
            </Botao>
          </View>
        </View>
      ) : (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre do formulário
        // fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
        >
          {/* Classificar mal receita ou despesa é o engano mais comum: na edição dá para trocar. */}
          {emEdicao && editando ? (
            <Segmentado
              rotulo="Receita ou despesa"
              opcoes={LADOS}
              valor={lado}
              aoMudar={(novo) => {
                if (novo === lado) return;
                setLadoTrocado(novo === tipoAtual ? null : novo);
                // Fonte de receita e categoria de despesa são listas diferentes: a escolha
                // antiga não se traduz.
                setEtiqueta("");
              }}
            />
          ) : null}
          <CampoValorDestaque
            rotulo={
              parceladaAtiva
                ? modoValor === "parcela"
                  ? "Valor da parcela"
                  : "Valor total"
                : undefined
            }
            valor={valor}
            aoMudar={setValor}
            tom={ehReceita ? "receita" : undefined}
            disabled={salvando}
          />
          <View style={{ gap: espaco.rotulo }}>
            <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Descrição</Text>
            <TextInput
              accessibilityLabel="Descrição"
              value={descricao}
              onChangeText={setDescricao}
              editable={!salvando}
              maxLength={120}
              returnKeyType="done"
              placeholderTextColor={tema.textoSuave}
              style={estiloCampo}
            />
          </View>
          {/* Despesa ou dinheiro que voltou: só do lado da despesa. */}
          {lado === "despesa" ? (
            <Segmentado
              rotulo="Natureza"
              estilo="pilulas"
              opcoes={NATUREZAS}
              valor={reembolso ? "reembolso" : "gasto"}
              aoMudar={(v) => {
                setReembolso(v === "reembolso");
                // Um reembolso não herda o cartão que pagou a conta original: o dinheiro costuma
                // voltar para a conta ou em numerário (como na web).
                if (v === "reembolso") {
                  setConta("");
                  setParcelada(false);
                } else setReembolsoDe("");
              }}
            />
          ) : null}
          <SeletorData
            valor={data}
            aoMudar={setData}
            rotulo={parceladaAtiva ? "Data 1º pagamento" : undefined}
          />
          <SeletorCategoria
            rotulo={ehReceita ? "Fonte" : "Categoria"}
            valor={etiqueta}
            opcoes={opcoes}
            aoMudar={setEtiqueta}
            aviso={
              ehReceita
                ? "Nenhuma fonte ainda — crie em Definições."
                : "Nenhuma categoria ainda — crie em Definições."
            }
          />
          {reembolsoAtivo ? (
            <Seletor
              rotulo="Reembolso de qual despesa? (opcional)"
              valor={reembolsoDe}
              opcoes={candidatas.map((d) => d.id)}
              aoMudar={setReembolsoDe}
              rotuloOpcao={(id) => {
                const d = despesas.find((x) => x.id === id);
                if (!d) return "Despesa que já não existe";
                return `${d.descricao} · ${formatMoney(d.valor, cfg.currency)} · ${d.data.slice(8, 10)}/${d.data.slice(5, 7)}`;
              }}
              rotuloVazio="Sem despesa de origem"
              aviso="Nenhuma despesa nos últimos 30 dias para associar."
            />
          ) : null}
          {cfg.contasCartoes.length > 0 ? (
            <Seletor
              rotulo="Cartão"
              valor={conta}
              opcoes={cfg.contasCartoes}
              aoMudar={setConta}
              rotuloOpcao={(c) => nomeAtualDoMetodo(cfg, c)}
            />
          ) : null}
          {podeParcelar ? (
            <Segmentado
              rotulo="Pagamento"
              estilo="pilulas"
              opcoes={PAGAMENTOS}
              valor={parcelada ? "parcelada" : "vista"}
              aoMudar={(v) => setParcelada(v === "parcelada")}
            />
          ) : null}
          {parceladaAtiva ? (
            <View style={{ gap: espaco.margem }}>
              <View style={{ gap: espaco.rotulo }}>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  Como sabe o valor
                </Text>
                <Segmentado
                  rotulo="Como sabe o valor"
                  estilo="pilulas"
                  opcoes={MODOS_VALOR}
                  valor={modoValor}
                  aoMudar={setModoValor}
                />
              </View>
              <View style={{ gap: espaco.rotulo }}>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  Nº de parcelas
                </Text>
                <Segmentado
                  rotulo="Nº de parcelas"
                  estilo="pilulas"
                  opcoes={BOTOES_PARCELAS}
                  valor={ATALHOS_PARCELAS.includes(numParcelas) ? String(numParcelas) : ""}
                  aoMudar={(n) => setNumParcelas(Number(n))}
                />
              </View>
              {/* Vazio enquanto um botão estiver aceso: um só número manda (como na web). */}
              <Seletor
                rotulo="Outro número de parcelas"
                valor={ATALHOS_PARCELAS.includes(numParcelas) ? "" : String(numParcelas)}
                opcoes={OUTROS_NUMEROS_DE_PARCELAS.map(String)}
                aoMudar={(n) => setNumParcelas(Number(n))}
                rotuloOpcao={rotuloParcelas}
              />
              <View style={{ gap: espaco.rotulo }}>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  Dia do vencimento (opcional)
                </Text>
                <TextInput
                  accessibilityLabel="Dia do vencimento (opcional)"
                  value={diaVencimento}
                  onChangeText={setDiaVencimento}
                  editable={!salvando}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="1-31"
                  placeholderTextColor={tema.textoSuave}
                  style={estiloCampo}
                />
              </View>
              <View style={{ gap: espaco.rotulo }}>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  Débito direto — entra na fatura do cartão
                </Text>
                <Segmentado
                  rotulo="Débito direto"
                  estilo="pilulas"
                  opcoes={DEBITO}
                  valor={debitoDireto ? "sim" : "nao"}
                  aoMudar={(v) => setDebitoEscolhido(v === "sim")}
                />
              </View>
              <Seletor
                rotulo="Intermediador (opcional)"
                valor={intermediador}
                opcoes={cfg.intermediadoresParcelamento}
                aoMudar={setIntermediador}
                rotuloVazio="Sem intermediador"
                aviso="Nenhum intermediador guardado."
              />
            </View>
          ) : null}
          {erro !== null ? (
            <Text
              accessibilityRole="alert"
              style={{
                color: tema.vermelho,
                fontSize: letra.corpo,
                textAlign: "center",
              }}
            >
              {erro}
            </Text>
          ) : null}
          <Botao
            variante="primario"
            tamanho="grande"
            carregando={salvando}
            aoTocar={() => void registar()}
          >
            {emEdicao ? "Guardar alterações" : "Registar"}
          </Botao>
        </Pressable>
      )}
    </BottomSheet>
  );
}
