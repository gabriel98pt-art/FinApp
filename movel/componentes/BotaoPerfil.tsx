// O perfil no canto do cabeçalho (porte de `layout/BotaoPerfil.tsx`): a foto ou as iniciais, que
// abrem as Definições (como na Meu TVDE); lá, o cartão da conta no topo abre a folha «Minha conta»
// (`ecras/conta/FolhaConta.tsx`, P9g: foto, nome, e-mail, senha, «Sair» e, desde a P9i, «Apagar a
// conta»). Este ficheiro tem o botão e, em `FolhasDaConta`, a folha, as folhas da senha e de apagar
// a conta e o «Sair». As folhas vivem no layout da conta e não no botão: nas Definições o
// cabeçalho mostra «Voltar» e o botão não está montado. «Sair», «Trocar senha» e «Apagar a conta» fecham a «Minha conta» e só abrem a
// pergunta ou a folha quando ela sai de vez (`pendente` + `aoFicarFechada`). Antes de sair avisa
// se há registos por enviar: ficam guardados e seguem quando voltar a entrar nesta conta.
import { adaptarAoIdioma } from "../idioma/idioma";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { mensagemDeErroAuth, sair } from "@partilhado/services/authService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { sairDoGoogle } from "../conta/entrarSocial";
import FolhaApagarConta from "../ecras/conta/FolhaApagarConta";
import FolhaConta from "../ecras/conta/FolhaConta";
import FolhaSenha from "../ecras/conta/FolhaSenha";
import { alvo } from "../tema";
import Avatar from "./Avatar";
import { confirmarAcao } from "./ConfirmarAcao";
import { irPara } from "../navegacao/irPara";
import Toque from "./Toque";

/** A pergunta de «Sair». Com pacotes por enviar avisa que ficam guardados no telemóvel. */
export function perguntaDeSair(pendentes: number): string {
  if (pendentes === 0) return "Sair da conta?";
  const registos = pendentes === 1 ? "1 registo por enviar" : `${pendentes} registos por enviar`;
  return `Sair da conta?\nHá ${registos}. Ficam guardados no telemóvel e seguem quando voltar a entrar nesta conta.`;
}

/** A «Minha conta» e «Apagar a conta» abrem das Definições: o pedido passa por aqui
 *  para haver uma só folha de cada (a de `FolhasDaConta`, que trata de «Sair», da senha e de apagar). */
const useFolhasDaConta = create<{ aberta: boolean; apagarAberta: boolean }>(() => ({
  aberta: false,
  apagarAberta: false,
}));
export const abrirMinhaConta = () => useFolhasDaConta.setState({ aberta: true });
export const abrirApagarConta = () => useFolhasDaConta.setState({ apagarAberta: true });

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

/** As folhas da conta, montadas uma só vez no layout de `(conta)` (fora dos cabeçalhos). */
export function FolhasDaConta() {
  const { pendentes } = useCaixaDeSaida();
  const aberta = useFolhasDaConta((s) => s.aberta);
  const setAberta = (v: boolean) => useFolhasDaConta.setState({ aberta: v });
  const [senhaAberta, setSenhaAberta] = useState(false);
  const apagarAberta = useFolhasDaConta((s) => s.apagarAberta);
  const setApagarAberta = (v: boolean) => useFolhasDaConta.setState({ apagarAberta: v });
  // Ao sair da conta o layout desmonta: um pedido de abrir não fica à espera da próxima sessão.
  useEffect(() => () => useFolhasDaConta.setState({ aberta: false, apagarAberta: false }), []);
  // O alerta e as folhas da senha e de apagar a conta só abrem depois de a «Minha conta» sair
  // (apresentar durante a saída falha no iOS).
  const pendente = useRef<(() => void) | null>(null);

  async function aoSair() {
    if (
      !(await confirmarAcao(adaptarAoIdioma(perguntaDeSair(pendentes)), {
        verbo: "Sair",
        perigo: false,
      }))
    )
      return;
    try {
      // Antes do `sair`: precisa da sessão para saber se a conta tem o Google. Nunca lança.
      await sairDoGoogle();
      await sair();
    } catch (e) {
      mostrarToast(mensagemDeErroAuth(e));
    }
  }

  return (
    <>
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
        aoApagarConta={() => {
          pendente.current = () => setApagarAberta(true);
          setAberta(false);
        }}
        aoFicarFechada={() => {
          const seguir = pendente.current;
          pendente.current = null;
          seguir?.();
        }}
      />
      <FolhaSenha aberta={senhaAberta} aoFechar={() => setSenhaAberta(false)} />
      <FolhaApagarConta aberta={apagarAberta} aoFechar={() => setApagarAberta(false)} />
    </>
  );
}
