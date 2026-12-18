// Cartão flutuante único para editar ou apagar uma despesa corrente num só sítio, sem abrir a
// folha grande do registo rápido. Categoria/Fonte, Cartão/Conta, Calendário e Despesa de origem
// abrem como passos internos dentro deste MESMO cartão (com transição lateral e seta de voltar).
// Inclui pílulas discretas para «Reembolso» e «Virar receita» (quando lançada do lado errado) e um
// botão pequeno só com o ícone da lixeira (afastado do botão principal e sempre com confirmação).
import { useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { Check, ChevronRight, Trash2 } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { bloqueioDeAcao } from "@partilhado/utils/lancamentos/montarRegisto";
import { candidatasDeReembolso } from "@partilhado/utils/lancamentos/reembolsos";
import { adaptarAoIdioma, fraseComDado, useIdioma } from "../idioma/idioma";
import {
  apagarLancamento,
  atualizarLancamento,
  MSG_SEM_SESSAO,
  trocarLadoLancamento,
} from "../registo/registarLancamento";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import { alvo, espaco, fonte, icones, letra, peso, raio, useTema } from "../tema";
import Botao from "./Botao";
import CampoValorDestaque from "./CampoValorDestaque";
import CategoriaBolha from "./CategoriaBolha";
import { confirmarAcao } from "./ConfirmarAcao";
import PainelFlutuante from "./PainelFlutuante";
import { haMudancas } from "./registoMudancas";
import { GrelhaCategorias } from "./SeletorCategoria";
import SeletorData, { CalendarioGrelha } from "./SeletorData";
import Texto from "./Texto";
import Toque from "./Toque";
import { useAlturaDoCampo, useLetraGrande } from "./useLetraGrande";
import { vibrarSucesso } from "./vibrar";

export const MSG_DESPESA_JA_NAO_EXISTE = "Este lançamento já não existe.";

type Passo = "principal" | "etiqueta" | "conta" | "data" | "reembolsoDe";

export function LinhaCampo({
  rotulo,
  valor,
  rotuloVazio = "Escolher…",
  icone,
  desativado,
  aoTocar,
}: {
  rotulo: string;
  valor: string;
  rotuloVazio?: string;
  icone?: React.ReactNode;
  desativado?: boolean;
  aoTocar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const { adaptar } = useIdioma();
  return (
    <Toque
      resposta="fundo"
      accessibilityRole="button"
      accessibilityLabel={
        valor ? `${adaptar(rotulo)}, ${valor}` : adaptar(`${rotulo}, ${rotuloVazio}`)
      }
      accessibilityState={{ disabled: desativado }}
      disabled={desativado}
      onPress={aoTocar}
      style={{
        minHeight: alvo,
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "flex-start" : "center",
        justifyContent: "space-between",
        gap: espaco.medio,
        paddingVertical: espaco.medio,
        paddingHorizontal: espaco.pequeno,
        borderRadius: raio.pequeno,
        opacity: desativado ? 0.5 : 1,
      }}
    >
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }} accessible={false}>
        {rotulo}
      </Texto>
      <View
        style={{
          flexShrink: 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: espaco.medio,
        }}
      >
        {valor ? (
          <>
            {icone}
            <Texto
              literal
              numberOfLines={1}
              style={{
                flexShrink: 1,
                color: tema.texto,
                fontSize: letra.titulo,
                fontWeight: peso.medio,
              }}
            >
              {valor}
            </Texto>
          </>
        ) : (
          <Texto
            style={{
              color: tema.textoSuave,
              fontSize: letra.titulo,
              fontWeight: peso.medio,
            }}
          >
            {rotuloVazio}
          </Texto>
        )}
        <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
      </View>
    </Toque>
  );
}

export function ListaOpcoesPasso({
  valor,
  opcoes,
  rotuloOpcao,
  rotuloVazio,
  aviso,
  aoEscolher,
}: {
  valor: string;
  opcoes: string[];
  rotuloOpcao?: (v: string) => string;
  rotuloVazio?: string;
  aviso?: string;
  aoEscolher: (v: string) => void;
}) {
  const tema = useTema();
  const { adaptar } = useIdioma();

  function linha(v: string, nome: string, literal: boolean) {
    const ativa = v === valor;
    return (
      <Toque
        key={v || "__vazio"}
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel={literal ? nome : adaptar(nome)}
        accessibilityState={{ selected: ativa }}
        onPress={() => aoEscolher(v)}
        style={{
          minHeight: alvo,
          flexDirection: "row",
          alignItems: "center",
          gap: espaco.bloco,
          paddingHorizontal: espaco.bloco,
          paddingVertical: espaco.medio,
          borderRadius: raio.pequeno,
          backgroundColor: ativa ? tema.superficie2 : "transparent",
        }}
      >
        <Texto
          literal={literal}
          style={{
            flex: 1,
            color: ativa ? tema.destaqueTexto : tema.texto,
            fontSize: letra.titulo,
            fontWeight: ativa ? peso.medio : peso.normal,
          }}
        >
          {nome}
        </Texto>
        {ativa && <Check size={icones.pequeno} color={tema.destaqueTexto} />}
      </Toque>
    );
  }

  return (
    <View style={{ gap: espaco.fino, paddingBottom: espaco.medio }}>
      {rotuloVazio !== undefined && linha("", rotuloVazio, false)}
      {opcoes.map((o) => linha(o, rotuloOpcao ? rotuloOpcao(o) : o, true))}
      {opcoes.length === 0 && aviso ? (
        <Texto
          style={{
            color: tema.textoSuave,
            fontSize: letra.corpo,
            paddingHorizontal: espaco.bloco,
            paddingBottom: espaco.bloco,
          }}
        >
          {aviso}
        </Texto>
      ) : null}
    </View>
  );
}

export default function PainelEditarDespesa({
  aberta,
  despesaId,
  aoFechar,
}: {
  aberta: boolean;
  despesaId: Id | null;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const despesas = useDespesasStore((s) => s.itens);

  const [idAtual, setIdAtual] = useState<Id | null>(despesaId);
  const [passo, setPasso] = useState<Passo>("principal");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState<Cents | null>(null);
  const [data, setData] = useState<IsoDate>(hojeIso());
  const [etiqueta, setEtiqueta] = useState("");
  const [categoriaOriginal, setCategoriaOriginal] = useState("");
  const [conta, setConta] = useState("");
  const [reembolso, setReembolso] = useState(false);
  const [reembolsoDe, setReembolsoDe] = useState("");
  const [virouReceita, setVirouReceita] = useState(false);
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
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);

  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setGeracao((g) => g + 1);
      setIdAtual(despesaId);
      setPasso("principal");
      const doRegisto = despesaId === null ? undefined : despesas.find((d) => d.id === despesaId);
      const eraReembolso = doRegisto?.origem === "reemb";
      const campos = doRegisto
        ? {
            descricao: doRegisto.descricao,
            valor: (eraReembolso ? Math.abs(doRegisto.valor) : doRegisto.valor) as Cents | null,
            data: doRegisto.data,
            etiqueta: doRegisto.categoria,
            conta: doRegisto.contaCartao ?? "",
            reembolso: eraReembolso,
            reembolsoDe: doRegisto.reembolsoDeId ?? "",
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
      setCategoriaOriginal(campos.etiqueta);
      setConta(campos.conta);
      setReembolso(campos.reembolso);
      setReembolsoDe(campos.reembolsoDe);
      setVirouReceita(false);
      setErro(null);
      setSalvando(false);
    }
  }

  const editando = idAtual === null ? undefined : despesas.find((d) => d.id === idAtual);
  const reembolsoAtivo = !virouReceita && reembolso;
  const opcoesEtiqueta = virouReceita ? cfg.fontesReceita : cfg.categoriasDespesa;
  const sujo =
    haMudancas(inicial, {
      descricao,
      valor,
      data,
      etiqueta,
      conta,
      reembolso: reembolsoAtivo,
      reembolsoDe: reembolsoAtivo ? reembolsoDe : "",
    }) || virouReceita;

  const assinatura = JSON.stringify([
    descricao,
    valor,
    data,
    etiqueta,
    conta,
    reembolsoAtivo,
    reembolsoDe,
    virouReceita,
  ]);
  const [assinaturaDoErro, setAssinaturaDoErro] = useState("");
  if (erro !== null && assinatura !== assinaturaDoErro) setErro(null);

  const candidatas = useMemo(
    () =>
      reembolsoAtivo
        ? candidatasDeReembolso(despesas, data, etiqueta).filter((d) => d.id !== idAtual)
        : [],
    [reembolsoAtivo, despesas, data, etiqueta, idAtual],
  );

  const rotuloOrigem = (id: string) => {
    const d = despesas.find((x) => x.id === id);
    if (!d) return "Despesa que já não existe";
    return `${d.descricao} · ${formatMoney(d.valor, cfg.currency)} · ${d.data.slice(8, 10)}/${d.data.slice(5, 7)}`;
  };

  async function guardar() {
    if (emCurso.current) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    const atual =
      idAtual === null
        ? undefined
        : useDespesasStore.getState().itens.find((d) => d.id === idAtual);
    if (!atual) {
      Keyboard.dismiss();
      setErro(MSG_DESPESA_JA_NAO_EXISTE);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    setErro(null);
    const avisar = (mensagem: string) => {
      mostrarToast(mensagem);
      if (geracaoAtual.current === minha) aoFechar();
    };
    const entrada = {
      tipo: virouReceita ? ("receita" as const) : ("despesa" as const),
      descricao,
      valor,
      data,
      etiqueta,
      conta,
      opcoes: opcoesEtiqueta,
      contasCartoes: cfg.contasCartoes,
      reembolso: reembolsoAtivo,
      reembolsoDeId: reembolsoAtivo ? reembolsoDe : undefined,
    };
    const r = virouReceita
      ? await trocarLadoLancamento(uid, atual, entrada, useDespesasStore.getState().itens, avisar)
      : await atualizarLancamento(uid, atual, entrada, avisar);
    if (geracaoAtual.current !== minha) return;
    if (r.estado === "invalido" || r.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setAssinaturaDoErro(assinatura);
      Keyboard.dismiss();
      setErro(r.erro);
    } else {
      vibrarSucesso();
      if (r.estado === "guardado") {
        mostrarToast(MSG_PENDENTE);
        aoFechar();
      }
    }
  }

  async function pedirApagar() {
    if (emCurso.current || idAtual === null) return;
    const atual = useDespesasStore.getState().itens.find((d) => d.id === idAtual);
    if (!atual) {
      aoFechar();
      return;
    }
    const bloqueio = bloqueioDeAcao(atual, "apagar");
    if (bloqueio) {
      mostrarToast(bloqueio);
      return;
    }
    Keyboard.dismiss();
    if (!(await confirmarAcao(fraseComDado("Apagar {}?", atual.descricao)))) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    const r = await apagarLancamento(uid, "despesa", atual.id);
    if (geracaoAtual.current !== minha) return;
    if (r.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      mostrarToast(r.erro);
      return;
    }
    if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
    aoFechar();
  }

  const tituloPrincipal = virouReceita
    ? "Virar receita"
    : reembolsoAtivo
      ? "Editar reembolso"
      : "Editar lançamento";
  const titulosPasso: Record<Passo, string> = {
    principal: tituloPrincipal,
    etiqueta: virouReceita ? "Fonte" : "Categoria",
    conta: virouReceita ? "Conta" : "Cartão",
    data: "Escolher data",
    reembolsoDe: "Despesa de origem",
  };

  const estiloCampo = {
    ...alturaDoCampo,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: espaco.bloco,
    fontFamily: fonte.regular,
    fontSize: letra.titulo,
    backgroundColor: tema.superficie2,
    color: tema.texto,
    borderColor: tema.contorno,
  } as const;

  const linhaEtiqueta = (
    <LinhaCampo
      rotulo={virouReceita ? "Fonte" : "Categoria"}
      valor={etiqueta}
      icone={etiqueta ? <CategoriaBolha categoria={etiqueta} tamanho={24} /> : undefined}
      desativado={salvando}
      aoTocar={() => {
        Keyboard.dismiss();
        setPasso("etiqueta");
      }}
    />
  );
  const linhaConta =
    cfg.contasCartoes.length > 0 ? (
      <LinhaCampo
        rotulo={virouReceita ? "Conta" : "Cartão"}
        valor={conta ? rotuloContaComTipo(cfg, conta) : ""}
        desativado={salvando}
        aoTocar={() => {
          Keyboard.dismiss();
          setPasso("conta");
        }}
      />
    ) : null;

  return (
    <PainelFlutuante
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={titulosPasso[passo]}
      tituloFixo
      aoVoltar={passo !== "principal" ? () => setPasso("principal") : undefined}
      rotuloVoltar="Voltar"
      temAlteracoes={aberta && sujo && !salvando}
    >
      {passo === "etiqueta" ? (
        <GrelhaCategorias
          valor={etiqueta}
          opcoes={opcoesEtiqueta}
          aviso={
            virouReceita
              ? "Nenhuma fonte ainda. Crie em Definições."
              : "Nenhuma categoria ainda. Crie em Definições."
          }
          aoEscolher={(nova) => {
            setEtiqueta(nova);
            setPasso("principal");
          }}
        />
      ) : passo === "conta" ? (
        <ListaOpcoesPasso
          valor={conta}
          opcoes={cfg.contasCartoes}
          rotuloOpcao={(c) => rotuloContaComTipo(cfg, c)}
          aoEscolher={(nova) => {
            setConta(nova);
            setPasso("principal");
          }}
        />
      ) : passo === "data" ? (
        <CalendarioGrelha
          key={data}
          valor={data}
          aoEscolher={(nova) => {
            setData(nova);
            setPasso("principal");
          }}
        />
      ) : passo === "reembolsoDe" ? (
        <ListaOpcoesPasso
          valor={reembolsoDe}
          opcoes={candidatas.map((d) => d.id)}
          rotuloOpcao={rotuloOrigem}
          rotuloVazio="Sem despesa de origem"
          aviso="Nenhuma despesa nos últimos 30 dias para associar."
          aoEscolher={(nova) => {
            setReembolsoDe(nova);
            setPasso("principal");
          }}
        />
      ) : (
        <Pressable accessible={false} onPress={Keyboard.dismiss} style={{ gap: espaco.bloco }}>
          <View style={{ gap: espaco.medio }}>
            <CampoValorDestaque
              valor={valor}
              aoMudar={setValor}
              tom={virouReceita ? "receita" : undefined}
              disabled={salvando}
            />
            <View style={{ gap: espaco.rotulo }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Descrição</Texto>
              <TextInput
                accessibilityLabel={adaptarAoIdioma("Descrição")}
                value={descricao}
                onChangeText={setDescricao}
                editable={!salvando}
                maxLength={120}
                returnKeyType="done"
                placeholderTextColor={tema.textoSuave}
                style={estiloCampo}
              />
            </View>
          </View>

          <View
            style={{
              borderWidth: 1,
              borderColor: tema.contorno,
              borderRadius: raio.cartao,
              paddingHorizontal: espaco.medio,
            }}
          >
            <View style={{ paddingVertical: espaco.medio }}>
              <SeletorData
                valor={data}
                ocultarRotulo
                aoMudar={setData}
                aoPedirCalendario={() => {
                  Keyboard.dismiss();
                  setPasso("data");
                }}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              {linhaEtiqueta}
            </View>
            {linhaConta && (
              <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
                {linhaConta}
              </View>
            )}
          </View>

          {/* Pílulas discretas à esquerda (casos de lançamento enganado ou estorno) e lixeira pequena
              isolada à direita, sempre com confirmação antes de apagar. */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: espaco.medio,
            }}
          >
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                gap: espaco.medio,
              }}
            >
              <Botao
                tamanho="pequeno"
                variante={reembolsoAtivo ? "secundario" : "neutro"}
                selecionado={reembolsoAtivo}
                desativado={salvando || virouReceita}
                aoTocar={() => {
                  const novo = !reembolso;
                  setReembolso(novo);
                  if (novo) setConta("");
                  else setReembolsoDe("");
                }}
              >
                Reembolso
              </Botao>
              <Botao
                tamanho="pequeno"
                variante={virouReceita ? "secundario" : "neutro"}
                selecionado={virouReceita}
                desativado={salvando}
                aoTocar={() => {
                  const novo = !virouReceita;
                  setVirouReceita(novo);
                  if (novo) {
                    setReembolso(false);
                    setReembolsoDe("");
                    setEtiqueta("");
                  } else {
                    setEtiqueta(categoriaOriginal);
                  }
                }}
              >
                Virar receita
              </Botao>
            </View>
            {editando && (
              <Botao
                variante="perigo"
                tamanho="pequeno"
                soIcone
                accessibilityLabel="Apagar"
                desativado={salvando}
                aoTocar={() => void pedirApagar()}
              >
                <Trash2 size={icones.pequeno} color={tema.vermelho} />
              </Botao>
            )}
          </View>

          {reembolsoAtivo && (
            <View
              style={{
                borderWidth: 1,
                borderColor: tema.contorno,
                borderRadius: raio.cartao,
                paddingHorizontal: espaco.medio,
              }}
            >
              <LinhaCampo
                rotulo="Origem"
                valor={reembolsoDe ? rotuloOrigem(reembolsoDe) : ""}
                rotuloVazio="Opcional"
                desativado={salvando}
                aoTocar={() => {
                  Keyboard.dismiss();
                  setPasso("reembolsoDe");
                }}
              />
            </View>
          )}

          {erro !== null && (
            <Texto
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
            >
              {erro}
            </Texto>
          )}

          <Botao
            variante="primario"
            tamanho="grande"
            carregando={salvando}
            desativado={!sujo}
            aoTocar={() => void guardar()}
          >
            Guardar alterações
          </Botao>
        </Pressable>
      )}
    </PainelFlutuante>
  );
}
