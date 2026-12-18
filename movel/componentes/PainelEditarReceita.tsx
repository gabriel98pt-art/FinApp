// Cartão flutuante único para editar ou apagar uma receita num só sítio, sem abrir menu
// intermédio nem a folha grande do registo rápido. Fonte/Categoria, Conta/Cartão e Calendário
// trocam como passos internos dentro deste MESMO cartão (com transição lateral e seta de voltar).
// Inclui uma pílula discreta «Virar despesa» (quando lançada do lado errado) e um botão pequeno só
// com o ícone da lixeira (afastado do botão principal e sempre com confirmação).
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { ArrowLeftRight, Trash2 } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { bloqueioDeAcao } from "@partilhado/utils/lancamentos/montarRegisto";
import { adaptarAoIdioma, fraseComDado } from "../idioma/idioma";
import {
  apagarLancamento,
  atualizarLancamento,
  MSG_SEM_SESSAO,
  trocarLadoLancamento,
} from "../registo/registarLancamento";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import { espaco, fonte, icones, letra, peso, raio, useTema } from "../tema";
import Botao from "./Botao";
import CampoValorDestaque from "./CampoValorDestaque";
import CategoriaBolha from "./CategoriaBolha";
import { confirmarAcao } from "./ConfirmarAcao";
import { LinhaCampo, ListaOpcoesPasso } from "./PainelEditarDespesa";
import PainelFlutuante from "./PainelFlutuante";
import { haMudancas } from "./registoMudancas";
import { GrelhaCategorias } from "./SeletorCategoria";
import SeletorData, { CalendarioGrelha } from "./SeletorData";
import Texto from "./Texto";
import { useAlturaDoCampo } from "./useLetraGrande";
import { vibrarSucesso } from "./vibrar";

export const MSG_RECEITA_JA_NAO_EXISTE = "Este lançamento já não existe.";

type Passo = "principal" | "etiqueta" | "conta" | "data";

export default function PainelEditarReceita({
  aberta,
  receitaId,
  aoFechar,
}: {
  aberta: boolean;
  receitaId: Id | null;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const receitas = useReceitasStore((s) => s.itens);

  const [idAtual, setIdAtual] = useState<Id | null>(receitaId);
  const [passo, setPasso] = useState<Passo>("principal");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState<Cents | null>(null);
  const [data, setData] = useState<IsoDate>(hojeIso());
  const [etiqueta, setEtiqueta] = useState("");
  const [fonteOriginal, setFonteOriginal] = useState("");
  const [conta, setConta] = useState("");
  const [virouDespesa, setVirouDespesa] = useState(false);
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
      setIdAtual(receitaId);
      setPasso("principal");
      const doRegisto = receitaId === null ? undefined : receitas.find((r) => r.id === receitaId);
      const campos = doRegisto
        ? {
            descricao: doRegisto.descricao,
            valor: doRegisto.valor as Cents | null,
            data: doRegisto.data,
            etiqueta: doRegisto.fonte,
            conta: doRegisto.conta ?? "",
            reembolso: false,
            reembolsoDe: "",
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
      setFonteOriginal(campos.etiqueta);
      setConta(campos.conta);
      setVirouDespesa(false);
      setErro(null);
      setSalvando(false);
    }
  }

  const editando = idAtual === null ? undefined : receitas.find((r) => r.id === idAtual);
  const opcoesEtiqueta = virouDespesa ? cfg.categoriasDespesa : cfg.fontesReceita;
  const sujo =
    haMudancas(inicial, {
      descricao,
      valor,
      data,
      etiqueta,
      conta,
      reembolso: false,
      reembolsoDe: "",
    }) || virouDespesa;

  const assinatura = JSON.stringify([descricao, valor, data, etiqueta, conta, virouDespesa]);
  const [assinaturaDoErro, setAssinaturaDoErro] = useState("");
  if (erro !== null && assinatura !== assinaturaDoErro) setErro(null);

  async function guardar() {
    if (emCurso.current) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    const atual =
      idAtual === null
        ? undefined
        : useReceitasStore.getState().itens.find((r) => r.id === idAtual);
    if (!atual) {
      Keyboard.dismiss();
      setErro(MSG_RECEITA_JA_NAO_EXISTE);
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
      tipo: virouDespesa ? ("despesa" as const) : ("receita" as const),
      descricao,
      valor,
      data,
      etiqueta,
      conta,
      opcoes: opcoesEtiqueta,
      contasCartoes: cfg.contasCartoes,
    };
    const r = virouDespesa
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
    const atual = useReceitasStore.getState().itens.find((r) => r.id === idAtual);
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
    const r = await apagarLancamento(uid, "receita", atual.id);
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

  const titulosPasso: Record<Passo, string> = {
    principal: virouDespesa ? "Virar despesa" : "Editar receita",
    etiqueta: virouDespesa ? "Categoria" : "Fonte",
    conta: virouDespesa ? "Cartão" : "Conta",
    data: "Escolher data",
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
      rotulo={virouDespesa ? "Categoria" : "Fonte"}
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
        rotulo={virouDespesa ? "Cartão" : "Conta"}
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
            virouDespesa
              ? "Nenhuma categoria ainda. Crie em Definições."
              : "Nenhuma fonte ainda. Crie em Definições."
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
      ) : (
        <Pressable accessible={false} onPress={Keyboard.dismiss} style={{ gap: espaco.bloco }}>
          <View style={{ gap: espaco.medio }}>
            <CampoValorDestaque
              valor={valor}
              aoMudar={setValor}
              tom={virouDespesa ? undefined : "receita"}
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

          {/* Pílula discreta à esquerda (caso tenha sido lançada no lado errado) e lixeira pequena
              isolada à direita, sempre com confirmação antes de apagar. */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: espaco.medio,
            }}
          >
            <Botao
              tamanho="pequeno"
              variante={virouDespesa ? "secundario" : "neutro"}
              selecionado={virouDespesa}
              desativado={salvando}
              aoTocar={() => {
                const novo = !virouDespesa;
                setVirouDespesa(novo);
                if (novo) {
                  setEtiqueta(
                    cfg.categoriasDespesa.includes(etiqueta)
                      ? etiqueta
                      : (cfg.categoriasDespesa[0] ?? ""),
                  );
                } else {
                  setEtiqueta(fonteOriginal);
                }
              }}
            >
              <ArrowLeftRight
                size={icones.pequeno}
                color={virouDespesa ? tema.destaqueTexto : tema.texto}
              />
              <Texto
                style={{
                  color: virouDespesa ? tema.destaqueTexto : tema.texto,
                  fontSize: letra.corpo,
                  fontWeight: peso.medio,
                }}
              >
                Virar despesa
              </Texto>
            </Botao>
            {editando && (
              <Botao
                variante="perigo"
                tamanho="pequeno"
                soIcone
                accessibilityLabel={adaptarAoIdioma("Apagar receita")}
                desativado={salvando}
                aoTocar={() => void pedirApagar()}
              >
                <Trash2 size={icones.pequeno} color={tema.vermelho} />
              </Botao>
            )}
          </View>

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
