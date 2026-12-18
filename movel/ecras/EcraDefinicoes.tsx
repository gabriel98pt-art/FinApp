// Definições. P3: a porta da Caixa de saída (a quarentena tem de se ver FORA do modo de
// desenvolvimento) e, na variante development, as ferramentas de prova. P9a a P9h: Geral, Registo,
// Veículo, Aparência (Tema, Cores, Cor do botão, Número em destaque) e Dados.
// Remodelação de 01/12/2026 (lote A1, ver `docs/planos/remodelacao-definicoes-temas-copiloto.md`):
// a moeda sobe para a 1.ª linha de Geral, o Veículo é um interruptor aqui (as opções só aparecem
// ligado) e o ritmo é o comum (`espaco.secao` entre blocos). O lote A2 levou a conta (e o «Apagar a
// conta») para o seu ecrã, `EcraConta`.
import { useState } from "react";
import { Platform, View } from "react-native";
import Constants from "expo-constants";
import { ChevronRight } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { rotuloTipoVeiculo } from "@partilhado/constants/veiculoPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { MOEDAS } from "@partilhado/utils/dados/montarDefinicoes";
import { OPCOES_IDIOMA, useIdioma, type PreferenciaIdioma } from "../idioma/idioma";
import Avatar from "../componentes/Avatar";
import { estiloVidro } from "../componentes/base";
import Toque from "../componentes/Toque";
import LinhaDefinicao from "../componentes/LinhaDefinicao";
import LinhaInterruptor from "../componentes/LinhaInterruptor";
import Pagina from "../componentes/Pagina";
import Seletor from "../componentes/Seletor";
import { irPara } from "../navegacao/irPara";
import {
  alternarModoDiscreto,
  alternarModuloVeiculo,
  mudarMoeda,
} from "../registo/registarDefinicoes";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { espaco, icones, letra, peso, useNomeTema, useTema } from "../tema";
import { OPCOES_TEMA_CORES, type NomeTema } from "../temaEscolhido";
import { armazem } from "@partilhado/services/plataformaOutbox";
import { lerARever } from "../atalho/filaAtalho";
import FolhaAppleWallet from "./definicoes/FolhaAppleWallet";
import FolhaBackup from "./definicoes/FolhaBackup";
import FolhaCorBotao from "./definicoes/FolhaCorBotao";
import FolhaCategorias from "./definicoes/FolhaCategorias";
import FolhaContasCartoes from "./definicoes/FolhaContasCartoes";
import EcraSobreposto from "../componentes/EcraSobreposto";
import ServicosDePrestacoes from "./ServicosDePrestacoes";
import FolhaCoresApp from "./definicoes/FolhaCoresApp";
import FolhaKpiDestaque from "./definicoes/FolhaKpiDestaque";
import FolhaNotificacoes from "./definicoes/FolhaNotificacoes";
import FolhaTema from "./definicoes/FolhaTema";
import FolhaVeiculo from "./definicoes/FolhaVeiculo";
import SecaoDefinicoes from "./definicoes/SecaoDefinicoes";
import { useAlteracao } from "./definicoes/useAlteracao";
import Texto from "../componentes/Texto";
import { abrirPrivacidade, abrirSuporte } from "../conta/ligacoes";

/** A frase de estado da caixa de saída, no resumo da linha das Definições. */
export function resumoDaCaixa(pendentes: number, recusados: number): string {
  if (pendentes === 0 && recusados === 0) return "Tudo enviado";
  const partes = [];
  if (pendentes > 0) partes.push(pendentes === 1 ? "1 por enviar" : `${pendentes} por enviar`);
  if (recusados > 0) partes.push(recusados === 1 ? "1 recusado" : `${recusados} recusados`);
  return partes.join(" · ");
}

/** «1.0.0 (2)»: a versão e o número da compilação de cada sistema, como estão no `app.config.ts`.
 *  Sem versão devolve "" (a linha não aparece). */
export function versaoDaApp(
  config: typeof Constants.expoConfig,
  sistema: typeof Platform.OS,
): string {
  if (!config?.version) return "";
  const compilacao = sistema === "android" ? config.android?.versionCode : config.ios?.buildNumber;
  return compilacao ? `${config.version} (${compilacao})` : config.version;
}

/** «Anel laranja · Escuro»: o nome do tema e o seu modo (cada tema é claro ou escuro). */
function valorDoTema(nome: NomeTema): string | undefined {
  const o = OPCOES_TEMA_CORES.find((x) => x.valor === nome);
  return o ? `${o.rotulo} · ${o.modo === "claro" ? "Claro" : "Escuro"}` : undefined;
}

/** «N ativas» (a web diz «1 ativas»; aqui concorda-se, e como o último item não se apaga pode haver 1). */
const ativas = (n: number) => `${n} ${n === 1 ? "ativa" : "ativas"}`;

export default function EcraDefinicoes({ recuo = 0 }: { recuo?: number }) {
  const tema = useTema();
  const { pendentes, quarentena } = useCaixaDeSaida();
  const cfg = useCfgStore((s) => s.cfg);
  const email = useAuthStore((s) => s.sessao?.email);
  const uid = useAuthStore((s) => s.sessao?.uid);
  // O tema é só do aparelho: não grava nada na conta. As cores do aplicativo só valem nos dois Terracota.
  const temaCores = useNomeTema();
  // O idioma é só do aparelho (MMKV): nada vai para a conta.
  const { preferencia: idioma, definir: definirIdioma } = useIdioma();
  const [veiculoAberto, setVeiculoAberto] = useState(false);
  const [temaAberto, setTemaAberto] = useState(false);
  const [coresAberto, setCoresAberto] = useState(false);
  const [corBotaoAberto, setCorBotaoAberto] = useState(false);
  const [destaqueAberto, setDestaqueAberto] = useState(false);
  const [notificacoesAberto, setNotificacoesAberto] = useState(false);
  const [categoriasAberto, setCategoriasAberto] = useState(false);
  const [contasAberto, setContasAberto] = useState(false);
  const [servicosAberto, setServicosAberto] = useState(false);
  const [walletAberto, setWalletAberto] = useState(false);
  const [fontesAberto, setFontesAberto] = useState(false);
  const itensARever = (() => {
    const store = armazem();
    return uid && store ? lerARever(store, uid).length : 0;
  })();
  const [backupAberto, setBackupAberto] = useState(false);
  // Um pedido de cada vez por controlo.
  const discreto = useAlteracao();
  const moeda = useAlteracao();
  const veiculo = useAlteracao();
  const emDesenvolvimento = Constants.expoConfig?.extra?.variante === "development";
  const versao = versaoDaApp(Constants.expoConfig, Platform.OS);
  return (
    <Pagina titulo="Definições" style={{ paddingBottom: recuo }}>
      {/* Ritmo comum: `espaco.secao` entre blocos (o gap da Pagina é o de uma lista, mais curto). */}
      <View style={{ gap: espaco.secao }}>
        {/* O cartão da conta (como o topo da Meu TVDE): leva ao ecrã «Minha conta». Um só elemento
          acessível; cresce em altura com a letra grande (o avatar não). */}
        <Toque
          resposta="encolher"
          accessibilityRole="button"
          accessibilityLabel={[cfg.nome ? `Minha conta, ${cfg.nome}` : "Minha conta", email]
            .filter(Boolean)
            .join(", ")}
          onPress={() => irPara("conta")}
          style={[
            estiloVidro(tema),
            {
              flexDirection: "row",
              alignItems: "center",
              gap: espaco.bloco,
              padding: espaco.margem,
            },
          ]}
        >
          <Avatar foto={cfg.foto} nome={cfg.nome} email={email} tamanho={56} />
          <View style={{ flex: 1, gap: espaco.fino }}>
            <Texto
              literal={!!cfg.nome}
              numberOfLines={1}
              style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
            >
              {cfg.nome || "Minha conta"}
            </Texto>
            {email ? (
              <Texto
                literal
                numberOfLines={1}
                style={{ color: tema.textoSuave, fontSize: letra.corpo }}
              >
                {email}
              </Texto>
            ) : null}
          </View>
          <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
        </Toque>

        <SecaoDefinicoes titulo="Geral">
          <LinhaDefinicao
            titulo="Moeda da conta"
            controlo={
              <Seletor
                variante="inline"
                rotulo="Moeda da conta"
                valor={cfg.currency}
                opcoes={MOEDAS.map((m) => m.valor)}
                rotuloOpcao={(v) => MOEDAS.find((m) => m.valor === v)?.rotulo ?? v}
                aoMudar={(v) => void moeda.alterar((uid) => mudarMoeda(uid, v))}
                desativado={moeda.emCurso}
              />
            }
          />
          <LinhaDefinicao
            titulo="Idioma"
            controlo={
              <Seletor
                variante="inline"
                rotulo="Idioma"
                valor={idioma}
                opcoes={OPCOES_IDIOMA.map((o) => o.valor)}
                rotuloOpcao={(v) => OPCOES_IDIOMA.find((o) => o.valor === v)?.rotulo ?? v}
                aoMudar={(v) => definirIdioma(v as PreferenciaIdioma)}
              />
            }
          />
          <LinhaInterruptor
            titulo="Modo discreto"
            ligado={cfg.modoDiscreto}
            desativado={discreto.emCurso}
            aoAlternar={() => void discreto.alterar((uid) => alternarModoDiscreto(uid))}
          />
          <LinhaDefinicao titulo="Notificações" aoTocar={() => setNotificacoesAberto(true)} />
        </SecaoDefinicoes>

        <SecaoDefinicoes titulo="Registo">
          <LinhaDefinicao
            titulo="Categorias de despesa"
            valor={ativas(cfg.categoriasDespesa.length)}
            aoTocar={() => setCategoriasAberto(true)}
          />
          <LinhaDefinicao
            titulo="Fontes de receita"
            valor={ativas(cfg.fontesReceita.length)}
            aoTocar={() => setFontesAberto(true)}
          />
          <LinhaDefinicao
            titulo="Contas e cartões"
            valor={ativas(cfg.contasCartoes.length)}
            aoTocar={() => setContasAberto(true)}
          />
          <LinhaDefinicao
            titulo="Serviços de prestações"
            valor={ativas(cfg.intermediadoresParcelamento.length)}
            aoTocar={() => setServicosAberto(true)}
          />
          {/* Só iOS: automação «Transação» do Apple Wallet via AppIntent em Atalhos. */}
          {Platform.OS === "ios" && (
            <LinhaDefinicao
              titulo="Apple Wallet"
              valor={itensARever > 0 ? `${itensARever} por rever` : undefined}
              aoTocar={() => setWalletAberto(true)}
            />
          )}
        </SecaoDefinicoes>

        <SecaoDefinicoes
          titulo="Veículo"
          rodape="Desligado, o Veículo sai da navegação e do registo rápido. Nada é apagado."
        >
          <LinhaInterruptor
            titulo="Veículo"
            ligado={cfg.showVeiculo}
            desativado={veiculo.emCurso}
            aoAlternar={() => void veiculo.alterar((uid) => alternarModuloVeiculo(uid))}
          />
          {cfg.showVeiculo ? (
            <>
              <LinhaDefinicao
                titulo="Abrir Veículo"
                descricao={
                  cfg.tipoVeiculo === "eletrico"
                    ? "Carregamentos, manutenção e custos"
                    : "Abastecimentos, manutenção e custos"
                }
                aoTocar={() => irPara("veiculo")}
              />
              <LinhaDefinicao
                titulo="Opções do veículo"
                valor={rotuloTipoVeiculo(cfg.tipoVeiculo)}
                aoTocar={() => setVeiculoAberto(true)}
              />
            </>
          ) : null}
        </SecaoDefinicoes>

        <SecaoDefinicoes titulo="Aparência">
          <LinhaDefinicao
            titulo="Tema"
            valor={valorDoTema(temaCores)}
            aoTocar={() => setTemaAberto(true)}
          />
          {(temaCores === "terracota" || temaCores === "terracota-escura") && (
            <LinhaDefinicao titulo="Cores do aplicativo" aoTocar={() => setCoresAberto(true)} />
          )}
          <LinhaDefinicao titulo="Cor do botão flutuante" aoTocar={() => setCorBotaoAberto(true)} />
          <LinhaDefinicao titulo="Número em destaque" aoTocar={() => setDestaqueAberto(true)} />
        </SecaoDefinicoes>

        <SecaoDefinicoes titulo="Dados">
          <LinhaDefinicao titulo="Backup" aoTocar={() => setBackupAberto(true)} />
          <LinhaDefinicao
            titulo="Caixa de saída"
            descricao={resumoDaCaixa(pendentes, quarentena.length)}
            aoTocar={() => irPara("caixa")}
          />
        </SecaoDefinicoes>

        <SecaoDefinicoes titulo="Sobre">
          <LinhaDefinicao
            titulo="Ajuda e suporte"
            descricao="Resposta em 2 dias úteis"
            aoTocar={abrirSuporte}
          />
          <LinhaDefinicao titulo="Política de privacidade" aoTocar={abrirPrivacidade} />
          {versao ? <LinhaDefinicao titulo="Versão" valor={versao} /> : null}
        </SecaoDefinicoes>

        {emDesenvolvimento && (
          <SecaoDefinicoes titulo="Desenvolvimento">
            <LinhaDefinicao titulo="Ecrã de prova" aoTocar={() => irPara("prova")} />
            <LinhaDefinicao titulo="Vitrine dos componentes" aoTocar={() => irPara("vitrine")} />
          </SecaoDefinicoes>
        )}
      </View>

      <FolhaCategorias
        aberta={categoriasAberto}
        aoFechar={() => setCategoriasAberto(false)}
        titulo="Categorias de despesa"
        lista="categoriasDespesa"
      />
      <FolhaContasCartoes aberta={contasAberto} aoFechar={() => setContasAberto(false)} />
      <EcraSobreposto
        tituloFixo
        aberta={servicosAberto}
        aoFechar={() => setServicosAberto(false)}
        titulo="Serviços de prestações"
      >
        <ServicosDePrestacoes />
      </EcraSobreposto>
      {Platform.OS === "ios" && (
        <FolhaAppleWallet aberta={walletAberto} aoFechar={() => setWalletAberto(false)} />
      )}
      <FolhaCategorias
        aberta={fontesAberto}
        aoFechar={() => setFontesAberto(false)}
        titulo="Fontes de receita"
        lista="fontesReceita"
      />
      <FolhaBackup aberta={backupAberto} aoFechar={() => setBackupAberto(false)} />
      <FolhaVeiculo aberta={veiculoAberto} aoFechar={() => setVeiculoAberto(false)} />
      <FolhaTema aberta={temaAberto} aoFechar={() => setTemaAberto(false)} />
      <FolhaCoresApp aberta={coresAberto} aoFechar={() => setCoresAberto(false)} />
      <FolhaCorBotao aberta={corBotaoAberto} aoFechar={() => setCorBotaoAberto(false)} />
      <FolhaKpiDestaque aberta={destaqueAberto} aoFechar={() => setDestaqueAberto(false)} />
      <FolhaNotificacoes
        aberta={notificacoesAberto}
        aoFechar={() => setNotificacoesAberto(false)}
      />
    </Pagina>
  );
}
