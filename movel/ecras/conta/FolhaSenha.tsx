// Trocar a senha (P9g), porte de `pages/definicoes/FolhaSenha.tsx`. Pede a senha atual porque o
// Firebase exige login recente e porque é ela que impede que uma sessão deixada aberta num telemóvel
// emprestado vire uma conta perdida. A senha nunca sai daqui para a caixa de saída, para o
// `erros_app` nem para o toast (ver `registo/registarConta.ts`). Abre-se do ecrã «Minha conta»
// (lote A2). Os campos recomeçam vazios em cada abertura: uma senha não fica à espera num campo.
// Um só pedido por toque: o botão fica desligado enquanto o Firebase responde. Um só primário
// («Alterar senha», grande) e, por baixo, o fantasma «Esqueci-me da senha»: envia ao e-mail da
// conta a ligação para escolher uma senha nova.
import { useState } from "react";
import { Keyboard, Pressable } from "react-native";
import {
  enviarRecuperacaoSenha,
  mensagemDeErroAuth,
  SENHA_MINIMA,
} from "@partilhado/services/authService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoTexto from "../../componentes/CampoTexto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { trocarSenha } from "../../registo/registarConta";
import { espaco, letra, useTema } from "../../tema";
import { usePedidoUnico } from "../../componentes/usePedidoUnico";
import Texto from "../../componentes/Texto";

export const MSG_RECUPERACAO_ENVIADA = "Enviámos uma ligação para o seu e-mail.";
const MSG_SEM_EMAIL = "Sem e-mail na sessão. Saia e entre de novo.";

export default function FolhaSenha({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const { emCurso, correr } = usePedidoUnico();
  const recuperacao = usePedidoUnico();
  const email = useAuthStore((s) => s.sessao?.email);
  const ocupada = emCurso || recuperacao.emCurso;

  // Cada abertura recomeça com os campos vazios ("ajustar estado durante o render").
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setAtual("");
      setNova("");
    }
  }

  async function alterar() {
    const r = await correr(() => trocarSenha(atual, nova));
    if (!r) return;
    if (r.ok) {
      // Limpar antes do aviso: a senha nova não fica à vista de quem estiver ao lado.
      setAtual("");
      setNova("");
      mostrarToast("Senha alterada");
    } else {
      mostrarToast(r.erro);
    }
  }

  async function esqueci() {
    if (!email) {
      mostrarToast(MSG_SEM_EMAIL);
      return;
    }
    await recuperacao.correr(async () => {
      try {
        await enviarRecuperacaoSenha(email);
        mostrarToast(MSG_RECUPERACAO_ENVIADA);
      } catch (e) {
        mostrarToast(mensagemDeErroAuth(e));
      }
    });
  }

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Trocar senha"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
      >
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
          Mínimo de {SENHA_MINIMA} caracteres. Pedimos a senha atual para confirmar que é mesmo
          você.
        </Texto>
        <CampoTexto
          rotulo="Senha atual"
          value={atual}
          onChangeText={setAtual}
          editable={!ocupada}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
        <CampoTexto
          rotulo="Senha nova"
          value={nova}
          onChangeText={setNova}
          editable={!ocupada}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Botao
          variante="primario"
          tamanho="grande"
          desativado={ocupada}
          aoTocar={() => void alterar()}
        >
          {emCurso ? "A alterar…" : "Alterar senha"}
        </Botao>
        <Botao variante="fantasma" desativado={ocupada} aoTocar={() => void esqueci()}>
          {recuperacao.emCurso ? "A enviar…" : "Esqueci-me da senha"}
        </Botao>
      </Pressable>
    </PainelFlutuante>
  );
}
