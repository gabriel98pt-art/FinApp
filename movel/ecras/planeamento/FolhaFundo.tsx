// A folha de registar um fundo (P7d): porte do «Novo fundo» de `pages/Planejamento.tsx`, com os
// campos pela ordem e os textos da web. «Quanto quer juntar?» (o campo grande), «Nome» e «Prazo
// (opcional)». O prazo começa em «Sem prazo»; um toque mostra o seletor de data com hoje e «Tirar
// prazo» volta ao início. Um só primário, «Criar fundo». Quem valida e grava é
// `registo/registarFundos.ts`.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../../componentes/Botao";
import BottomSheet from "../../componentes/BottomSheet";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import SeletorData from "../../componentes/SeletorData";
import { criarFundoNativo } from "../../registo/registarFundos";
import { MSG_SEM_SESSAO } from "../../registo/registarLancamento";
import { alvo as alvoToque, espaco, letra, raio, useTema } from "../../tema";
import AvisoGuardado from "./AvisoGuardado";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

export default function FolhaFundo({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);

  const [alvo, setAlvo] = useState<Cents | null>(null);
  const [nome, setNome] = useState("");
  // Vazio é «Sem prazo»; senão, «AAAA-MM-DD».
  const [prazo, setPrazo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração: um aviso que chega depois de a folha fechar (e talvez reabrir) não
  // pode fechar nem pintar a seguinte.
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);
  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  // Cada abertura recomeça em branco ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setGeracao((g) => g + 1);
      setAlvo(null);
      setNome("");
      setPrazo("");
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  const sujo = alvo !== null || nome !== "" || prazo !== "";

  async function criar() {
    // Um segundo toque enquanto o primeiro corre não pode gravar duas vezes.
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
    const resultado = await criarFundoNativo(uid, { nome, alvo, prazo }, avisar);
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

  return (
    <BottomSheet
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Novo fundo"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
    >
      {guardadoNoTelemovel ? (
        <AvisoGuardado aoConcluir={aoFechar} />
      ) : (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
        >
          <CampoValorDestaque
            rotulo="Quanto quer juntar?"
            valor={alvo}
            aoMudar={setAlvo}
            disabled={salvando}
          />
          <View style={{ gap: espaco.rotulo }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Nome</Texto>
            <TextInput
              accessibilityLabel={adaptarAoIdioma("Nome")}
              value={nome}
              onChangeText={setNome}
              editable={!salvando}
              maxLength={120}
              returnKeyType="done"
              placeholderTextColor={tema.textoSuave}
              style={{
                minHeight: alvoToque,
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
          {prazo === "" ? (
            <View style={{ gap: espaco.rotulo }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                Prazo (opcional)
              </Texto>
              <Botao
                variante="neutro"
                desativado={salvando}
                accessibilityLabel={adaptarAoIdioma("Prazo (opcional), sem prazo")}
                aoTocar={() => setPrazo(hojeIso())}
              >
                Sem prazo
              </Botao>
            </View>
          ) : (
            <View style={{ gap: espaco.medio }}>
              <SeletorData valor={prazo} aoMudar={setPrazo} rotulo="Prazo (opcional)" />
              <Botao variante="fantasma" desativado={salvando} aoTocar={() => setPrazo("")}>
                Tirar prazo
              </Botao>
            </View>
          )}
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
            aoTocar={() => void criar()}
          >
            Criar fundo
          </Botao>
        </Pressable>
      )}
    </BottomSheet>
  );
}
