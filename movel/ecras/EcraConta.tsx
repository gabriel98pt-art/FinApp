// «Minha conta» (lote A2 da remodelação de 01/12/2026, ver `docs/planos/remodelacao-definicoes-temas-copiloto.md`):
// o ecrã da conta, aberto do cartão da conta nas Definições (antes era uma folha). De cima a baixo:
// a foto (toca-se no avatar ou no «Alterar foto»; sem foto abre logo a galeria, com foto um menu
// com «Escolher outra foto» e «Apagar foto»), o cartão com Nome, E-mail, Método de entrada e
// Senha, «Sair» e, sozinho no fim, «Apagar conta» (vermelho só aqui). O e-mail abre a folha
// «E-mail» (lote A3) só para quem tem senha; com Apple ou Google é só de leitura. As folhas (Nome,
// E-mail, Senha, Apagar conta, menu da foto) abrem daqui,
// num só nível por cima do ecrã; «Sair» é só o alerta de confirmação. Quem entrou pela Apple ou
// pelo Google não tem senha para mudar: a nota diz onde se gere o e-mail.
// A foto (escolher e apagar) faz um pedido de cada vez (mexem na mesma `cfg/foto`).
import { useState } from "react";
import { View } from "react-native";
import { ImagePlus, Trash2 } from "lucide-react-native";
import { mensagemDeErroAuth, sair } from "@partilhado/services/authService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import Avatar from "../componentes/Avatar";
import Botao from "../componentes/Botao";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import LinhaDefinicao from "../componentes/LinhaDefinicao";
import MenuAcoesItem from "../componentes/MenuAcoesItem";
import Pagina from "../componentes/Pagina";
import Toque from "../componentes/Toque";
import { usePedidoUnico } from "../componentes/usePedidoUnico";
import { confirmacaoDaConta, metodosDeEntrada, sairDoGoogle } from "../conta/entrarSocial";
import { adaptarAoIdioma } from "../idioma/idioma";
import { apagarFotoComAviso, escolherEGuardarFoto } from "../registo/acoesConta";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { espaco } from "../tema";
import FolhaApagarConta from "./conta/FolhaApagarConta";
import FolhaEmail from "./conta/FolhaEmail";
import FolhaNome from "./conta/FolhaNome";
import FolhaSenha from "./conta/FolhaSenha";
import SecaoDefinicoes from "./definicoes/SecaoDefinicoes";

/** O lado do avatar do ecrã (o das Definições e do cabeçalho é mais pequeno). */
const TAMANHO_AVATAR = 88;

const PRIVADO_APPLE = /@privaterelay\.appleid\.com$/i;

/** A pergunta de «Sair». Com pacotes por enviar avisa que ficam guardados no telemóvel. */
export function perguntaDeSair(pendentes: number): string {
  if (pendentes === 0) return "Sair da conta?";
  const registos = pendentes === 1 ? "1 registo por enviar" : `${pendentes} registos por enviar`;
  return `Sair da conta?\nHá ${registos}. Ficam guardados no telemóvel e seguem quando voltar a entrar nesta conta.`;
}

/** A nota por baixo do cartão de quem não tem senha (o e-mail e a senha são do fornecedor), pelo
 *  método de entrada. */
const NOTAS_SOCIAL: Record<string, string> = {
  Apple: "Entrou com a Apple. O e-mail e a senha são geridos na sua conta Apple.",
  Google: "Entrou com o Google. O e-mail e a senha são geridos na sua conta Google.",
  "Apple e Google":
    "Entrou com a Apple e o Google. O e-mail e a senha são geridos nas suas contas Apple e Google.",
};

export default function EcraConta({ recuo = 0 }: { recuo?: number }) {
  const { pendentes } = useCaixaDeSaida();
  const email = useAuthStore((s) => s.sessao?.email);
  const nome = useCfgStore((s) => s.cfg.nome);
  const foto = useCfgStore((s) => s.cfg.foto);
  const [nomeAberto, setNomeAberto] = useState(false);
  const [emailAberto, setEmailAberto] = useState(false);
  const [senhaAberta, setSenhaAberta] = useState(false);
  const [apagarAberta, setApagarAberta] = useState(false);
  const [menuFotoAberto, setMenuFotoAberto] = useState(false);
  // Escolher e apagar mexem na mesma `cfg/foto`: uma trava só, para a foto nova não anular o apagar.
  const fotoEmCurso = usePedidoUnico();
  const confirmacao = confirmacaoDaConta();
  const metodo = metodosDeEntrada();
  const emailPrivado = !!email && PRIVADO_APPLE.test(email);

  /** Sem foto abre logo a galeria; com foto, o menu. */
  function tocarNaFoto() {
    if (foto) setMenuFotoAberto(true);
    else void fotoEmCurso.correr(escolherEGuardarFoto);
  }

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
    <Pagina titulo="Minha conta" style={{ paddingBottom: recuo }}>
      {/* Ritmo comum: `espaco.secao` entre blocos. */}
      <View style={{ gap: espaco.secao }}>
        <View style={{ alignItems: "center", gap: espaco.medio }}>
          {/* O nome acessível é o do botão por baixo: o avatar é só um segundo alvo para o dedo. */}
          <Toque
            resposta="encolher"
            accessible={false}
            disabled={fotoEmCurso.emCurso}
            onPress={tocarNaFoto}
          >
            <Avatar foto={foto} nome={nome} email={email} tamanho={TAMANHO_AVATAR} />
          </Toque>
          <Botao
            variante="fantasma"
            tamanho="pequeno"
            desativado={fotoEmCurso.emCurso}
            aoTocar={tocarNaFoto}
          >
            {fotoEmCurso.emCurso ? "A processar…" : foto ? "Alterar foto" : "Adicionar foto"}
          </Botao>
        </View>

        <SecaoDefinicoes rodape={confirmacao === "senha" ? undefined : NOTAS_SOCIAL[metodo]}>
          <LinhaDefinicao
            titulo="Nome"
            valor={nome || "Sem nome"}
            valorLiteral={!!nome}
            aoTocar={() => setNomeAberto(true)}
          />
          <LinhaDefinicao
            titulo="E-mail"
            valor={emailPrivado ? "E-mail privado da Apple" : (email ?? "Sem e-mail")}
            valorLiteral={!!email && !emailPrivado}
            // Só quem tem senha muda o e-mail aqui; Apple e Google gerem-no na sua conta.
            aoTocar={confirmacao === "senha" ? () => setEmailAberto(true) : undefined}
          />
          <LinhaDefinicao titulo="Método de entrada" valor={metodo} />
          {confirmacao === "senha" ? (
            // Os pontos são só desenho: o nome acessível é só «Senha».
            <LinhaDefinicao
              titulo="Senha"
              valor="••••••••"
              nomeAcessivel="Senha"
              aoTocar={() => setSenhaAberta(true)}
            />
          ) : null}
        </SecaoDefinicoes>

        <SecaoDefinicoes>
          {/* Só abre um alerta: sem seta de navegação. */}
          <LinhaDefinicao titulo="Sair" semSeta aoTocar={() => void aoSair()} />
        </SecaoDefinicoes>

        <SecaoDefinicoes>
          <LinhaDefinicao
            titulo="Apagar conta"
            tom="perigo"
            aoTocar={() => setApagarAberta(true)}
          />
        </SecaoDefinicoes>
      </View>

      <FolhaNome aberta={nomeAberto} aoFechar={() => setNomeAberto(false)} />
      <FolhaEmail aberta={emailAberto} aoFechar={() => setEmailAberto(false)} />
      <FolhaSenha aberta={senhaAberta} aoFechar={() => setSenhaAberta(false)} />
      <FolhaApagarConta aberta={apagarAberta} aoFechar={() => setApagarAberta(false)} />
      <MenuAcoesItem
        aberta={menuFotoAberto}
        aoFechar={() => setMenuFotoAberto(false)}
        titulo="Foto de perfil"
        acoes={[
          {
            rotulo: "Escolher outra foto",
            Icone: ImagePlus,
            aoTocar: () => void fotoEmCurso.correr(escolherEGuardarFoto),
          },
          {
            rotulo: "Apagar foto",
            Icone: Trash2,
            tom: "perigo",
            aoTocar: () => void fotoEmCurso.correr(apagarFotoComAviso),
          },
        ]}
      />
    </Pagina>
  );
}
