// O perfil no canto do cabeçalho (porte de `layout/BotaoPerfil.tsx`): a foto ou as iniciais e a
// folha «Minha conta» (`ecras/conta/FolhaConta.tsx`, P9g: foto, nome, e-mail, senha e «Sair»). Este
// ficheiro só tem o botão, a folha, a folha da senha e o «Sair». «Sair» e «Trocar senha» fecham a
// «Minha conta» e só abrem a pergunta ou a folha da senha quando ela sai de vez. Antes de sair avisa
// se há registos por enviar: ficam guardados e seguem quando voltar a entrar nesta conta.
import { useRef, useState } from "react";
import { Pressable } from "react-native";
import { mensagemDeErroAuth, sair } from "@partilhado/services/authService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import FolhaConta from "../ecras/conta/FolhaConta";
import FolhaSenha from "../ecras/conta/FolhaSenha";
import { alvo } from "../tema";
import Avatar from "./Avatar";
import { confirmarAcao } from "./ConfirmarAcao";

/** A pergunta de «Sair». Com pacotes por enviar avisa que ficam guardados no telemóvel. */
export function perguntaDeSair(pendentes: number): string {
  if (pendentes === 0) return "Sair da conta?";
  const registos = pendentes === 1 ? "1 registo por enviar" : `${pendentes} registos por enviar`;
  return `Sair da conta?\nHá ${registos}. Ficam guardados no telemóvel e seguem quando voltar a entrar nesta conta.`;
}

export default function BotaoPerfil() {
  const email = useAuthStore((s) => s.sessao?.email);
  const nome = useCfgStore((s) => s.cfg.nome);
  const foto = useCfgStore((s) => s.cfg.foto);
  const { pendentes } = useCaixaDeSaida();
  const [aberta, setAberta] = useState(false);
  const [senhaAberta, setSenhaAberta] = useState(false);
  // O alerta e a folha da senha só abrem depois de a «Minha conta» sair (apresentar durante a saída
  // falha no iOS).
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

      <FolhaConta
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        aoSair={() => {
          pendente.current = () => void aoSair();
          setAberta(false);
        }}
        aoTrocarSenha={() => {
          pendente.current = () => setSenhaAberta(true);
          setAberta(false);
        }}
        aoFicarFechada={() => {
          const seguir = pendente.current;
          pendente.current = null;
          seguir?.();
        }}
      />
      <FolhaSenha aberta={senhaAberta} aoFechar={() => setSenhaAberta(false)} />
    </>
  );
}
