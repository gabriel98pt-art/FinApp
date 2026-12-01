// O perfil no canto do cabeçalho (porte de `layout/BotaoPerfil.tsx`): a foto ou as iniciais, que
// abrem as Definições (como na Meu TVDE); lá, o cartão da conta no topo leva ao ecrã «Minha conta»
// (`ecras/EcraConta.tsx`, lote A2).
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { adaptarAoIdioma } from "../idioma/idioma";
import { irPara } from "../navegacao/irPara";
import { alvo } from "../tema";
import Avatar from "./Avatar";
import Toque from "./Toque";

export default function BotaoPerfil() {
  const email = useAuthStore((s) => s.sessao?.email);
  const nome = useCfgStore((s) => s.cfg.nome);
  const foto = useCfgStore((s) => s.cfg.foto);
  // O rótulo diz o que o botão faz, não de quem é a foto (o `Avatar` é decorativo).
  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={adaptarAoIdioma("Definições e conta")}
      accessibilityHint={adaptarAoIdioma("Abre as definições e a sua conta")}
      onPress={() => irPara("definicoes")}
      style={{ width: alvo, height: alvo, justifyContent: "center" }}
    >
      <Avatar foto={foto} nome={nome} email={email} tamanho={32} />
    </Toque>
  );
}
