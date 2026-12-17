// Mudar o e-mail (lote A3), aberta do ecrã «Minha conta» só para quem entrou com senha. Pede o
// e-mail novo e a senha atual (o Firebase exige login recente) e envia uma ligação ao e-mail novo;
// o e-mail só muda quando a pessoa a abrir (ver `conta/mudarEmail.ts`). Um só primário («Enviar
// ligação», grande). Os campos recomeçam vazios em cada abertura e a senha nunca vai para o toast
// nem para `erros_app`. Um pedido de cada vez: o botão fica desligado enquanto o Firebase responde.
import { useState } from "react";
import { Keyboard, Pressable } from "react-native";
import { mostrarToast } from "@partilhado/stores/toastStore";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoTexto from "../../componentes/CampoTexto";
import Texto from "../../componentes/Texto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { usePedidoUnico } from "../../componentes/usePedidoUnico";
import { mudarEmail } from "../../conta/mudarEmail";
import { espaco, letra, useTema } from "../../tema";

export const NOTA_EMAIL =
  "O e-mail só muda quando abrir a ligação que enviamos para o endereço novo. Depois, entre de novo com ele.";

export default function FolhaEmail({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const [novo, setNovo] = useState("");
  const [senha, setSenha] = useState("");
  const { emCurso, correr } = usePedidoUnico();

  // Cada abertura recomeça com os campos vazios ("ajustar estado durante o render").
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setNovo("");
      setSenha("");
    }
  }

  async function enviar() {
    const r = await correr(() => mudarEmail(senha, novo));
    if (!r) return;
    if (r.ok) {
      // Limpar antes do aviso: a senha não fica à vista de quem estiver ao lado. O aviso não repete o
      // e-mail novo (ficaria à vista de quem estiver ao lado).
      setSenha("");
      setNovo("");
      aoFechar();
      mostrarToast(
        "Ligação enviada para o endereço novo. Abra-a para confirmar a mudança. Veja também o spam.",
      );
    } else {
      mostrarToast(r.erro);
    }
  }

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="E-mail"
      temAlteracoes={novo !== "" || senha !== ""}
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
      >
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{NOTA_EMAIL}</Texto>
        <CampoTexto
          rotulo="E-mail novo"
          value={novo}
          onChangeText={setNovo}
          editable={!emCurso}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <CampoTexto
          rotulo="Senha atual"
          value={senha}
          onChangeText={setSenha}
          editable={!emCurso}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
        <Botao
          variante="primario"
          tamanho="grande"
          desativado={emCurso}
          aoTocar={() => void enviar()}
        >
          {emCurso ? "A enviar…" : "Enviar ligação"}
        </Botao>
      </Pressable>
    </PainelFlutuante>
  );
}
