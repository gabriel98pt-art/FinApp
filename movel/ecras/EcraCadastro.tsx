// O cadastro do perfil (01/12/2026): 4 passos, uma vez, depois da entrada (a rota é
// `app/(conta)/cadastro.tsx` e quem manda para cá é `app/(conta)/_layout.tsx`). Os passos são
// estado em memória: fechar a app a meio recomeça no passo 1 e nada fica gravado. Quem decide e
// grava é `registo/cadastroPerfil.ts`; aqui só se mostra e se pede.
//
// Conta nova (marca `false`): tudo desligado, sem Saltar a não ser no passo 3, e os passos 2 e 4
// pedem pelo menos uma. Conta antiga (sem marca): o que já tem aparece ligado e bloqueado, só se
// acrescenta, e pode saltar do passo 2 em diante.
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, ScrollView, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { router } from "expo-router";
import { Check, ChevronLeft } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { Currency } from "@partilhado/types";
import { MOEDAS, montarDiaFatura } from "@partilhado/utils/dados/montarDefinicoes";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { validarNomeNovo } from "@partilhado/utils/dados/renomear";
import Botao from "../componentes/Botao";
import CampoTexto from "../componentes/CampoTexto";
import LinhaInterruptor from "../componentes/LinhaInterruptor";
import Texto from "../componentes/Texto";
import Toque from "../componentes/Toque";
import { estiloVidro, OPACIDADE_DESATIVADO, useReduzirMovimento } from "../componentes/base";
import { ESCALA_MAXIMA_CROMO } from "../componentes/useLetraGrande";
import { vibrarSucesso } from "../componentes/vibrar";
import { fraseComDado, useIdioma } from "../idioma/idioma";
import {
  concluirCadastro,
  estadoDoCadastro,
  patchDasContas,
  SUGESTOES_CATEGORIAS,
  SUGESTOES_FONTES,
  type EscolhasCadastro,
} from "../registo/cadastroPerfil";
import { altura, alvo, duracao, espaco, icones, letra, peso, raio, useTema } from "../tema";
import { LARGURA_MAXIMA } from "./EcraLogin";

const PASSOS = 4;

// Conta antiga: o que já existe aparece fixo e as sugestões são extras.
const APOIO_CONTA_ANTIGA: Record<number, string> = {
  2: "O que já tem na conta aparece marcado e fixo. Ligue as sugestões que quiser juntar.",
  3: "As contas que já tem aparecem esmaecidas. Pode juntar mais.",
  4: "O que já tem na conta aparece marcado e fixo. Ligue as sugestões que quiser juntar.",
};

const TEXTOS: Record<number, { titulo: string; apoio: string }> = {
  1: { titulo: "Qual é a sua moeda?", apoio: "Pode mudar depois em Definições." },
  2: { titulo: "O que costuma pagar?", apoio: "Escolha o que usa. Pode mudar depois." },
  3: { titulo: "Onde está o seu dinheiro?", apoio: "Uma conta chega para começar." },
  4: { titulo: "De onde vem o seu dinheiro?", apoio: "Escolha o que usa. Pode mudar depois." },
};

/** Uma pílula: ligada é secundária com o visto; a que já existe na conta fica ligada e bloqueada. */
function Pilula({
  nome,
  ligada,
  bloqueada,
  desativado,
  aoTocar,
}: {
  nome: string;
  ligada: boolean;
  bloqueada: boolean;
  desativado: boolean;
  aoTocar: () => void;
}) {
  const tema = useTema();
  return (
    <Botao
      tamanho="pequeno"
      variante={ligada ? "secundario" : "neutro"}
      selecionado={ligada}
      desativado={bloqueada || desativado}
      accessibilityLabel={bloqueada ? fraseComDado("{}, já existe", nome) : nome}
      rotuloLiteral
      aoTocar={aoTocar}
    >
      {ligada ? <Check size={icones.pequeno} color={tema.destaqueTexto} /> : null}
      <Texto
        literal
        style={{
          color: ligada ? tema.destaqueTexto : tema.texto,
          fontSize: letra.corpo,
          fontWeight: peso.medio,
        }}
      >
        {nome}
      </Texto>
    </Botao>
  );
}

/** Passos 2 e 4: as pílulas (as que existem, bloqueadas, e as sugestões e as novas) e o campo para
 *  acrescentar uma. A nova entra ligada; o Enter acrescenta e deixa o teclado aberto. */
function PassoLista({
  existentes,
  opcoes,
  ligadas,
  aoMudar,
  rotuloCampo,
  marcador,
  desativado,
  aoErro,
}: {
  existentes: string[];
  opcoes: string[];
  ligadas: string[];
  aoMudar: (opcoes: string[], ligadas: string[]) => void;
  rotuloCampo: string;
  marcador: string;
  desativado: boolean;
  aoErro: (erro: string) => void;
}) {
  const [texto, setTexto] = useState("");
  const livres = opcoes.filter((o) => !existentes.includes(o));

  function alternar(nome: string) {
    aoMudar(
      opcoes,
      ligadas.includes(nome) ? ligadas.filter((l) => l !== nome) : [...ligadas, nome],
    );
  }

  function adicionar() {
    const limpo = texto.trim();
    if (!limpo) return;
    // Uma sugestão que já está à vista: liga-a em vez de recusar o nome repetido.
    if (livres.includes(limpo)) {
      if (!ligadas.includes(limpo)) aoMudar(opcoes, [...ligadas, limpo]);
      setTexto("");
      aoErro("");
      return;
    }
    try {
      validarNomeNovo([...existentes, ...livres], "", limpo);
    } catch (e) {
      aoErro(mensagemDeErroDados(e, "Nome inválido."));
      return;
    }
    aoMudar([...opcoes, limpo], [...ligadas, limpo]);
    setTexto("");
    aoErro("");
  }

  return (
    <View style={{ gap: espaco.margem }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.bloco }}>
        {existentes.map((nome) => (
          <Pilula
            key={nome}
            nome={nome}
            ligada
            bloqueada
            desativado={desativado}
            aoTocar={() => {}}
          />
        ))}
        {livres.map((nome) => (
          <Pilula
            key={nome}
            nome={nome}
            ligada={ligadas.includes(nome)}
            bloqueada={false}
            desativado={desativado}
            aoTocar={() => alternar(nome)}
          />
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: espaco.medio }}>
        <CampoTexto
          rotulo={rotuloCampo}
          rotuloOculto
          placeholder={marcador}
          value={texto}
          onChangeText={setTexto}
          editable={!desativado}
          submitBehavior="submit"
          onSubmitEditing={adicionar}
        />
        <Botao variante="neutro" tamanho="pequeno" desativado={desativado} aoTocar={adicionar}>
          Adicionar
        </Botao>
      </View>
    </View>
  );
}

export default function EcraCadastro() {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const reduzir = useReduzirMovimento();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  // Decidido uma só vez, ao abrir: o layout só manda para cá com a conta lida e a marca conhecida,
  // e as pílulas não podem mudar de forma debaixo do dedo se a conta mudar entretanto.
  const [contaNova] = useState(() => estadoDoCadastro(useCfgStore.getState().cfg) === "novo");

  const [passo, setPasso] = useState(1);
  const [moeda, setMoeda] = useState<Currency | null>(null);
  const [categorias, setCategorias] = useState({
    opcoes: SUGESTOES_CATEGORIAS,
    ligadas: [] as string[],
  });
  const [fontes, setFontes] = useState({ opcoes: SUGESTOES_FONTES, ligadas: [] as string[] });
  const [conta, setConta] = useState("");
  const [comCartao, setComCartao] = useState(false);
  const [cartao, setCartao] = useState("");
  const [diaFecho, setDiaFecho] = useState("");
  const [erro, setErro] = useState("");
  const [gravando, setGravando] = useState(false);
  const titulo = useRef<ComponentRef<typeof Text>>(null);

  // Ao mudar de passo o leitor de ecrã vai para o título novo.
  useEffect(() => {
    if (titulo.current) AccessibilityInfo.sendAccessibilityEvent(titulo.current, "focus");
  }, [passo]);

  const existentesCategorias = contaNova ? [] : cfg.categoriasDespesa;
  const existentesFontes = contaNova ? [] : cfg.fontesReceita;
  const moedaEscolhida = moeda ?? (contaNova ? "EUR" : cfg.currency);
  const lista = passo === 2 ? categorias : fontes;
  const existentesDaLista = passo === 2 ? existentesCategorias : existentesFontes;
  const ligadasNoPasso = lista.ligadas.filter((l) => !existentesDaLista.includes(l));

  function escolhas(mudar: Partial<EscolhasCadastro> = {}): EscolhasCadastro {
    return {
      moeda: moedaEscolhida,
      categorias: categorias.ligadas,
      fontes: fontes.ligadas,
      conta,
      cartao: comCartao ? { nome: cartao, diaFecho } : null,
      ...mudar,
    };
  }

  function irParaPasso(n: number) {
    setErro("");
    setPasso(n);
  }

  async function concluir(final: EscolhasCadastro) {
    if (!uid || gravando) return;
    setErro("");
    setGravando(true);
    try {
      const r = await concluirCadastro(uid, final, contaNova);
      if (r.estado === "pedido" || r.estado === "guardado") {
        vibrarSucesso();
        router.replace("/");
      } else setErro(r.erro);
    } finally {
      setGravando(false);
    }
  }

  function continuar() {
    if (passo === 3) {
      const dia = comCartao ? montarDiaFatura(diaFecho) : null;
      if (dia && !dia.ok) return setErro(dia.erro);
      try {
        patchDasContas(cfg, escolhas());
      } catch (e) {
        return setErro(mensagemDeErroDados(e, "Nome inválido."));
      }
    }
    if (passo === PASSOS) return void concluir(escolhas());
    irParaPasso(passo + 1);
  }

  /** Saltar não acrescenta nada deste passo; o que a conta já tem fica. */
  function saltar() {
    if (passo === 2) setCategorias((c) => ({ ...c, ligadas: [] }));
    if (passo === 3) {
      setConta("");
      setComCartao(false);
    }
    if (passo === PASSOS) {
      setFontes((f) => ({ ...f, ligadas: [] }));
      return void concluir(escolhas({ fontes: [] }));
    }
    irParaPasso(passo + 1);
  }

  const podeSaltar = passo > 1 && (!contaNova || passo === 3);
  const podeContinuar =
    passo === 3
      ? !(comCartao && !cartao.trim())
      : passo === 1 || !contaNova || ligadasNoPasso.length > 0;

  const separador = (i: number) =>
    i === 0 ? null : { borderTopWidth: 1, borderTopColor: tema.separador };

  let conteudo;
  if (passo === 1) {
    conteudo = (
      <View
        accessibilityRole="radiogroup"
        style={[estiloVidro(tema), { paddingHorizontal: espaco.margem }]}
      >
        {MOEDAS.map((m, i) => {
          const ativa = m.valor === moedaEscolhida;
          return (
            <Toque
              key={m.valor}
              resposta="fundo"
              accessibilityRole="radio"
              accessibilityLabel={adaptar(m.rotulo)}
              accessibilityState={{ checked: ativa, disabled: gravando }}
              disabled={gravando}
              onPress={() => setMoeda(m.valor)}
              style={[
                {
                  minHeight: altura.linhaLista,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                },
                separador(i),
              ]}
            >
              <Texto style={{ color: tema.texto, fontSize: letra.titulo }}>{m.rotulo}</Texto>
              {ativa ? <Check size={icones.medio} color={tema.destaqueTexto} /> : null}
            </Toque>
          );
        })}
      </View>
    );
  } else if (passo === 3) {
    conteudo = (
      <View style={{ gap: espaco.margem }}>
        {!contaNova && cfg.instituicoes.length > 0 ? (
          <View style={[estiloVidro(tema), { paddingHorizontal: espaco.margem }]}>
            {cfg.instituicoes.map((inst, i) => (
              <View
                key={inst.id}
                accessible
                accessibilityLabel={fraseComDado("{}, já existe", inst.nome)}
                accessibilityState={{ disabled: true }}
                style={[
                  {
                    minHeight: altura.linhaLista,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    opacity: OPACIDADE_DESATIVADO,
                  },
                  separador(i),
                ]}
              >
                <Texto literal style={{ color: tema.texto, fontSize: letra.titulo }}>
                  {inst.nome}
                </Texto>
                <Check size={icones.medio} color={tema.destaqueTexto} />
              </View>
            ))}
          </View>
        ) : null}
        <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
          <CampoTexto
            rotulo="Nome da conta"
            placeholder="Conta à ordem"
            value={conta}
            onChangeText={setConta}
            editable={!gravando}
          />
          <LinhaInterruptor
            titulo="Tenho cartão de crédito"
            ligado={comCartao}
            aoAlternar={() => setComCartao((v) => !v)}
            desativado={gravando}
          />
          {comCartao ? (
            <>
              <CampoTexto
                rotulo="Nome do cartão"
                placeholder="Visa"
                value={cartao}
                onChangeText={setCartao}
                editable={!gravando}
              />
              <CampoTexto
                rotulo="Dia em que a fatura fecha"
                keyboardType="number-pad"
                maxLength={2}
                value={diaFecho}
                onChangeText={setDiaFecho}
                editable={!gravando}
              />
              <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                Vazio fica o último dia do mês.
              </Texto>
            </>
          ) : null}
        </View>
      </View>
    );
  } else {
    const fontesNoPasso = passo === 4;
    conteudo = (
      <PassoLista
        existentes={existentesDaLista}
        opcoes={lista.opcoes}
        ligadas={lista.ligadas}
        aoMudar={(opcoes, ligadas) =>
          (fontesNoPasso ? setFontes : setCategorias)({ opcoes, ligadas })
        }
        rotuloCampo={fontesNoPasso ? "Nova fonte" : "Nova categoria"}
        marcador={fontesNoPasso ? "Nova fonte…" : "Nova categoria…"}
        desativado={gravando}
        aoErro={setErro}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, padding: espaco.secao }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View
        style={{
          flexGrow: 1,
          width: "100%",
          maxWidth: LARGURA_MAXIMA,
          alignSelf: "center",
          gap: espaco.margem,
        }}
      >
        <View
          style={{
            minHeight: alvo,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {passo > 1 ? (
            <Botao
              variante="fantasma"
              soIcone
              accessibilityLabel="Passo anterior"
              desativado={gravando}
              aoTocar={() => irParaPasso(passo - 1)}
            >
              <ChevronLeft size={icones.grande} color={tema.destaqueTexto} />
            </Botao>
          ) : (
            <View />
          )}
          <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
            {`Passo ${passo} de ${PASSOS}`}
          </Texto>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityLabel={adaptar("Progresso do cadastro")}
          accessibilityValue={{ min: 1, max: PASSOS, now: passo }}
          style={{ flexDirection: "row", gap: espaco.pequeno }}
        >
          {Array.from({ length: PASSOS }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: altura.barraFina,
                borderRadius: raio.capsula,
                backgroundColor: i < passo ? tema.acentoGrafico : tema.superficie3,
              }}
            />
          ))}
        </View>

        {/* Um desvanecer curto a cada passo; nada com movimento reduzido. */}
        <Animated.View
          key={passo}
          entering={reduzir ? undefined : FadeIn.duration(duracao.saida)}
          style={{ flexGrow: 1, gap: espaco.margem }}
        >
          <Text
            ref={titulo}
            accessibilityRole="header"
            maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
            style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
          >
            {adaptar(TEXTOS[passo].titulo)}
          </Text>
          <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            {adaptar(
              contaNova ? TEXTOS[passo].apoio : (APOIO_CONTA_ANTIGA[passo] ?? TEXTOS[passo].apoio),
            )}
          </Texto>
          {conteudo}
          {erro ? (
            <Texto
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo }}
            >
              {erro}
            </Texto>
          ) : null}
        </Animated.View>

        <View style={{ gap: espaco.medio }}>
          <Botao
            variante="primario"
            tamanho="grande"
            carregando={gravando}
            desativado={!podeContinuar}
            aoTocar={continuar}
          >
            {passo === PASSOS ? "Concluir" : "Continuar"}
          </Botao>
          {podeSaltar ? (
            <Botao
              variante="fantasma"
              tamanho="pequeno"
              desativado={gravando}
              aoTocar={saltar}
              style={{ alignSelf: "center" }}
            >
              Saltar
            </Botao>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}
