// A folha de uma transferência entre contas (P5e), a mesma para criar e editar: porte da caixa
// «Nova/Editar transferência» de `pages/Cartoes.tsx`, com os campos pela ordem da web (valor, data,
// De e Para, descrição) e os mesmos textos. Um só botão primário; na edição, «Apagar transferência»
// (perigo). Apagar não pergunta por cima da folha: pede ao ecrã (`aoPedirApagar`), que fecha esta
// folha e só depois de ela sair faz a pergunta (um alerta por cima de uma folha aberta falha no iOS;
// se a pessoa cancelar, a folha não volta). Fechar com alterações pergunta «Descartar alterações?»
// (é o `BottomSheet`). Um só pedido por toque; sem rede, passados 2 s a folha diz que ficou guardado
// no telemóvel. Quem decide e grava é `registo/registarTransferencias.ts`.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { CloudUpload, Trash2 } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useTransferenciasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import { contasParaTransferir } from "../registo/agruparContas";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import {
  descricaoParaEditar,
  MAX_DESCRICAO_TRANSFERENCIA,
} from "@partilhado/utils/lancamentos/montarTransferencia";
import Botao from "../componentes/Botao";
import PainelFlutuante from "../componentes/PainelFlutuante";
import CampoValorDestaque from "../componentes/CampoValorDestaque";
import Seletor from "../componentes/Seletor";
import SeletorData from "../componentes/SeletorData";
import { MSG_SEM_SESSAO } from "../registo/registarLancamento";
import { editarTransferencia, registarTransferencia } from "../registo/registarTransferencias";
import { espaco, letra, raio, useTema, peso, icones } from "../tema";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

interface Campos {
  valor: Cents | null;
  data: IsoDate;
  de: string;
  para: string;
  descricao: string;
}

const camposVazios = (): Campos => ({
  valor: null,
  data: hojeIso(),
  de: "",
  para: "",
  descricao: "",
});

export default function FolhaTransferencia({
  aberta,
  editandoId,
  aoFechar,
  aoPedirApagar,
}: {
  aberta: boolean;
  /** A transferência a editar; `null` cria uma nova. Fixa-se ao abrir. */
  editandoId: Id | null;
  aoFechar: () => void;
  /** «Apagar transferência»: o ecrã faz a pergunta e apaga depois de esta folha sair. */
  aoPedirApagar: (id: Id) => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const estiloCampo = {
    ...alturaDoCampo,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: espaco.bloco,
    fontSize: letra.titulo,
    backgroundColor: tema.superficie2,
    color: tema.texto,
    borderColor: tema.contorno,
  } as const;

  const [campos, setCampos] = useState<Campos>(camposVazios);
  const [inicial, setInicial] = useState<Campos>(camposVazios);
  // O que a folha é (criar ou editar este id) fixa-se ao abrir: o título não pode saltar na saída.
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração: um aviso que chega depois de a folha fechar (e talvez reabrir) não
  // pode fechar nem pintar a seguinte.
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);
  const apagarDepois = useRef<Id | null>(null);
  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  // Recomeça ao abrir ("ajustar estado durante o render", como a folha do registo).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const t = editandoId === null ? undefined : transferencias.find((x) => x.id === editandoId);
      const doRegisto: Campos = t
        ? {
            valor: t.valor,
            data: t.data,
            de: t.de,
            para: t.para,
            // Uma antiga com descrição e nota mostra as duas juntas; guardar migra o registo.
            descricao: descricaoParaEditar(t),
          }
        : camposVazios();
      setGeracao((g) => g + 1);
      setEditandoAtual(editandoId);
      setCampos(doRegisto);
      setInicial(doRegisto);
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  const sujo =
    campos.valor !== inicial.valor ||
    campos.data !== inicial.data ||
    campos.de !== inicial.de ||
    campos.para !== inicial.para ||
    campos.descricao !== inicial.descricao;
  const mudar = (parte: Partial<Campos>) => setCampos((c) => ({ ...c, ...parte }));
  const nomeDe = (id: string) => rotuloContaComTipo(cfg, id);
  // De e Para só oferecem contas; o que a transferência já tinha (um cartão, numa antiga) fica.
  const opcoesContas = contasParaTransferir(cfg, [inicial.de, inicial.para]);

  async function guardar() {
    // Um segundo toque enquanto o primeiro corre não pode criar outra transferência.
    if (emCurso.current) return;
    if (!uid) {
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
    const resultado =
      editandoAtual === null
        ? await registarTransferencia(uid, campos, avisar)
        : await editarTransferencia(
            uid,
            editandoAtual,
            { ...campos, descricaoDeAbertura: inicial.descricao },
            avisar,
          );
    if (geracaoAtual.current !== minha) return;
    // Pedido ou guardado: a folha fecha ou muda de ecrã, por isso fica «a gravar» até reabrir e um
    // toque a mais não repete. Só uma recusa deixa corrigir e repetir.
    if (resultado.estado === "invalido" || resultado.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(resultado.erro);
    } else if (resultado.estado === "guardado") {
      setGuardadoNoTelemovel(true);
    }
  }

  function pedirApagar() {
    if (editandoAtual === null || salvando) return;
    apagarDepois.current = editandoAtual;
    aoFechar();
  }

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={editandoAtual === null ? "Nova transferência" : "Editar transferência"}
      tamanho="grande"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
      aoFicarFechada={() => {
        const id = apagarDepois.current;
        apagarDepois.current = null;
        if (id !== null) aoPedirApagar(id);
      }}
    >
      {guardadoNoTelemovel ? (
        <View style={{ gap: espaco.margem, paddingVertical: espaco.secao, alignItems: "center" }}>
          <CloudUpload size={icones.grande} color={tema.destaqueTexto} />
          <Texto
            accessibilityRole="alert"
            style={{
              color: tema.texto,
              fontSize: letra.titulo,
              fontWeight: peso.medio,
              textAlign: "center",
            }}
          >
            {MSG_PENDENTE}
          </Texto>
          <View style={{ alignSelf: "stretch" }}>
            <Botao variante="primario" tamanho="grande" aoTocar={aoFechar}>
              Concluir
            </Botao>
          </View>
        </View>
      ) : (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
        <Pressable accessible={false} onPress={Keyboard.dismiss} style={{ gap: espaco.bloco }}>
          <CampoValorDestaque
            valor={campos.valor}
            aoMudar={(valor) => mudar({ valor })}
            disabled={salvando}
          />
          <View
            style={{
              borderWidth: 1,
              borderColor: tema.contorno,
              borderRadius: raio.cartao,
              paddingHorizontal: espaco.medio,
            }}
          >
            <View style={{ paddingVertical: espaco.medio }}>
              <SeletorData ocultarRotulo valor={campos.data} aoMudar={(data) => mudar({ data })} />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="De"
                valor={campos.de}
                opcoes={opcoesContas}
                rotuloOpcao={nomeDe}
                aoMudar={(de) => mudar({ de })}
                desativado={salvando}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="Para"
                valor={campos.para}
                opcoes={opcoesContas}
                rotuloOpcao={nomeDe}
                aoMudar={(para) => mudar({ para })}
                desativado={salvando}
              />
            </View>
          </View>
          <View style={{ gap: espaco.rotulo }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              Descrição (opcional)
            </Texto>
            <TextInput
              accessibilityLabel={adaptarAoIdioma("Descrição (opcional)")}
              value={campos.descricao}
              onChangeText={(descricao) => mudar({ descricao })}
              editable={!salvando}
              maxLength={MAX_DESCRICAO_TRANSFERENCIA}
              returnKeyType="done"
              placeholderTextColor={tema.textoSuave}
              style={estiloCampo}
            />
          </View>
          {erro !== null ? (
            <Texto
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
            >
              {erro}
            </Texto>
          ) : null}
          <Botao
            variante="primario"
            tamanho="grande"
            carregando={salvando}
            aoTocar={() => void guardar()}
          >
            {editandoAtual === null ? "Registar transferência" : "Guardar alterações"}
          </Botao>
          {editandoAtual !== null ? (
            <Botao
              variante="perigo"
              tamanho="pequeno"
              soIcone
              accessibilityLabel={adaptarAoIdioma("Apagar transferência")}
              desativado={salvando}
              aoTocar={pedirApagar}
              style={{ alignSelf: "center", marginTop: espaco.fino }}
            >
              <Trash2 size={icones.pequeno} color={tema.vermelho} />
            </Botao>
          ) : null}
        </Pressable>
      )}
    </PainelFlutuante>
  );
}
