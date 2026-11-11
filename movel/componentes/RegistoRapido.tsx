import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";
import { CloudUpload } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, IsoDate } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { registarLancamento } from "../registo/registarLancamento";
import { alvo, espaco, letra, raio, useTema } from "../tema";
import Botao from "./Botao";
import BottomSheet from "./BottomSheet";
import CampoValorDestaque from "./CampoValorDestaque";
import Seletor from "./Seletor";
import SeletorCategoria from "./SeletorCategoria";
import SeletorData from "./SeletorData";

/** Exportado para o teste. */
export const MSG_SEM_SESSAO = "A sessão terminou. Entre de novo para registar.";

export type TipoRegisto = "despesa" | "receita";

const TITULOS: Record<TipoRegisto, string> = {
  despesa: "Nova despesa",
  receita: "Nova receita",
};

/** Folha do registo rápido (porte do caso simples de `src/layout/RegistroRapido.tsx`): despesa ou
 *  receita com valor, descrição, data, categoria (ou fonte) e conta. Reembolso, compra parcelada,
 *  veículo e edição são de fases seguintes. Grava UM registo por `registarLancamento`.
 *
 *  - Erro de validação ou de gravação dentro do limite: a folha fica aberta com os dados e diz
 *    porquê (`mensagemDeErroDados`).
 *  - Sem rede: passados 2 s (`gravarComLimite`) o registo já está guardado no telemóvel; a folha
 *    deixa de estar presa e mostra isso, com «Concluir».
 *  O formulário recomeça de novo cada vez que a folha abre. */
export default function RegistoRapido({
  aberta,
  tipo,
  aoFechar,
}: {
  aberta: boolean;
  tipo: TipoRegisto;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState<Cents | null>(null);
  const [data, setData] = useState<IsoDate>(hojeIso());
  const [etiqueta, setEtiqueta] = useState("");
  const [conta, setConta] = useState("");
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
      setDescricao("");
      setValor(null);
      setData(hojeIso());
      setEtiqueta("");
      setConta("");
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  const ehReceita = tipo === "receita";
  const opcoes = ehReceita ? cfg.fontesReceita : cfg.categoriasDespesa;
  const sujo = descricao !== "" || valor !== null;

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
    const resultado = await registarLancamento(
      uid,
      { tipo, descricao, valor, data, etiqueta, conta, opcoes, contasCartoes: cfg.contasCartoes },
      avisar,
    );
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
      titulo={TITULOS[tipo]}
      // `conteudo` e não `grande`: no simulador a ScrollView da folha grande desenhava o conteúdo por
      // cima do título e fora das margens (defeito do `BottomSheet` por investigar, ver
      // `docs/movel.md`). O formulário cabe sem rolar.
      tamanho="conteudo"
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
        // Sem ScrollView não há «tocar fora fecha o teclado»: o teclado numérico não tem tecla de
        // concluir, por isso um toque no espaço livre da folha fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
        >
          <CampoValorDestaque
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
              style={{
                minHeight: alvo,
                borderWidth: 1,
                borderRadius: raio.pequeno,
                paddingHorizontal: espaco.bloco,
                fontSize: letra.titulo,
                backgroundColor: tema.superficie2,
                color: tema.texto,
                borderColor: tema.contorno,
              }}
            />
          </View>
          <SeletorData valor={data} aoMudar={setData} />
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
          {cfg.contasCartoes.length > 0 ? (
            <Seletor
              rotulo="Cartão"
              valor={conta}
              opcoes={cfg.contasCartoes}
              aoMudar={setConta}
              rotuloOpcao={(c) => nomeAtualDoMetodo(cfg, c)}
            />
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
            Registar
          </Botao>
        </Pressable>
      )}
    </BottomSheet>
  );
}
