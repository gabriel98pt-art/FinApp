// O perfil no canto do cabeçalho (porte de `layout/BotaoPerfil.tsx` e da parte de leitura de
// `pages/conta/FolhaConta.tsx`): a foto ou as iniciais e uma folha «Minha conta» com o nome, o
// e-mail e «Sair». Mudar foto, nome ou senha e apagar a conta ficam para uma sub-fase seguinte da
// P9 (a P9a só trouxe as definições gerais: módulos, modo discreto, tema, moeda e início da semana).
// Antes de sair avisa se há registos por enviar: ficam guardados e seguem quando voltar a entrar
// nesta conta.
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { mensagemDeErroAuth, sair } from "@partilhado/services/authService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { alvo, espaco, letra, useTema } from "../tema";
import Avatar from "./Avatar";
import Botao from "./Botao";
import BottomSheet from "./BottomSheet";
import { confirmarAcao } from "./ConfirmarAcao";

/** A pergunta de «Sair». Com pacotes por enviar avisa que ficam guardados no telemóvel. */
export function perguntaDeSair(pendentes: number): string {
  if (pendentes === 0) return "Sair da conta?";
  const registos = pendentes === 1 ? "1 registo por enviar" : `${pendentes} registos por enviar`;
  return `Sair da conta?\nHá ${registos}. Ficam guardados no telemóvel e seguem quando voltar a entrar nesta conta.`;
}

export default function BotaoPerfil() {
  const tema = useTema();
  const email = useAuthStore((s) => s.sessao?.email);
  const nome = useCfgStore((s) => s.cfg.nome);
  const foto = useCfgStore((s) => s.cfg.foto);
  const { pendentes } = useCaixaDeSaida();
  const [aberta, setAberta] = useState(false);
  // O alerta de confirmação só abre depois de a folha sair (apresentar durante a saída falha no iOS).
  const pendente = useRef<(() => void) | null>(null);

  async function aoSair() {
    if (!(await confirmarAcao(perguntaDeSair(pendentes), { verbo: "Sair", perigo: false }))) return;
    try {
      await sair();
    } catch (e) {
      mostrarToast(mensagemDeErroAuth(e));
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={nome ? `Perfil de ${nome}` : "Perfil"}
        onPress={() => setAberta(true)}
        style={{ width: alvo, height: alvo, justifyContent: "center" }}
      >
        <Avatar foto={foto} nome={nome} email={email} tamanho={32} />
      </Pressable>

      <BottomSheet
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Minha conta"
        aoFicarFechada={() => {
          const seguir = pendente.current;
          pendente.current = null;
          seguir?.();
        }}
      >
        <View style={{ alignItems: "center", gap: espaco.medio, paddingBottom: espaco.margem }}>
          <Avatar foto={foto} nome={nome} email={email} tamanho={64} />
          {nome ? (
            <Text style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: "600" }}>
              {nome}
            </Text>
          ) : null}
          {email ? (
            <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{email}</Text>
          ) : null}
          <Botao
            variante="neutro"
            aoTocar={() => {
              pendente.current = () => void aoSair();
              setAberta(false);
            }}
          >
            Sair
          </Botao>
        </View>
      </BottomSheet>
    </>
  );
}
